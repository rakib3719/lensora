import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ProfilePage from '@/app/dashboard/profile/page';
import { setAccessToken, clearAccessToken } from '@/lib/auth-token';
import { authService } from '@/services/auth.service';
import type { AuthUser } from '@/types/auth';

const mockReplace = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace, push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

vi.mock('@/hooks/use-profile', () => ({
  useUpdateMyProfile: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useUploadAvatar: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useDeleteAvatar: () => ({ isPending: false, mutateAsync: vi.fn() }),
}));

const renderWithQuery = (ui: React.ReactElement) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  const view = render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
  return { ...view, queryClient };
};

const emailOnlyUser: AuthUser = {
  id: '11111111-1111-4111-8111-111111111111',
  fullName: 'Farhan Creator',
  email: 'farhan@lensora.test',
  avatarUrl: null,
  phone: null,
  role: 'CREATOR',
  status: 'ACTIVE',
  hasPassword: true,
  providers: ['EMAIL'],
  isEmailVerified: true,
  emailVerifiedAt: '2026-12-22T10:00:00.000Z',
  createdAt: '2026-12-22T10:00:00.000Z',
  updatedAt: '2026-12-22T10:00:00.000Z',
  ownerProfile: null,
};

const googleOnlyUser: AuthUser = {
  ...emailOnlyUser,
  id: '22222222-2222-4222-8222-222222222222',
  fullName: 'Nadia Google',
  email: 'nadia.google@gmail.com',
  hasPassword: false,
  providers: ['GOOGLE'],
};

const dualProviderUser: AuthUser = {
  ...googleOnlyUser,
  hasPassword: true,
  providers: ['GOOGLE', 'EMAIL'],
};

describe('Dashboard Profile Security & Connected Accounts', () => {
  beforeEach(() => {
    setAccessToken('test-token');
    window.history.replaceState({}, '', '/dashboard/profile?tab=security');
  });

  afterEach(() => {
    clearAccessToken();
    vi.restoreAllMocks();
    window.history.replaceState({}, '', '/dashboard/profile');
  });

  it('does not render any password form while profile data is loading', () => {
    vi.spyOn(authService, 'getCurrentUser').mockReturnValue(new Promise(() => {}));

    renderWithQuery(<ProfilePage />);

    expect(screen.getByText(/loading your profile/i)).toBeTruthy();
    expect(screen.queryByLabelText(/current password/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /set password|change password/i })).toBeNull();
  });

  it('renders Change Password with Current Password for email/password users (Case A)', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockResolvedValueOnce(emailOnlyUser);

    renderWithQuery(<ProfilePage />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /connected accounts/i })).toBeTruthy();
    });

    expect(screen.getByText('Not connected')).toBeTruthy();
    expect(screen.getByText('Configured')).toBeTruthy();
    const pwdSection = screen.getByRole('region', { name: /password & security/i });
    expect(within(pwdSection).getByLabelText(/^current password$/i)).toBeTruthy();
    expect(within(pwdSection).getByRole('button', { name: /^change password$/i })).toBeTruthy();
    expect(screen.queryByText(/currently signing in with google/i)).toBeNull();

    // Mismatched confirm password shows inline error
    fireEvent.change(within(pwdSection).getByLabelText(/^current password$/i), {
      target: { value: 'OldPass123' },
    });
    fireEvent.change(within(pwdSection).getByLabelText(/^new password$/i), {
      target: { value: 'NewPass123' },
    });
    fireEvent.change(within(pwdSection).getByLabelText(/^confirm new password$/i), {
      target: { value: 'Different123' },
    });
    fireEvent.click(within(pwdSection).getByRole('button', { name: /^change password$/i }));

    await waitFor(() => {
      expect(screen.getByText('Passwords do not match.')).toBeTruthy();
    });
  });

  it('renders Set Password without Current Password for Google-only users, enforces fresh verification, and immediately updates Connected Accounts (Case B -> C)', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(googleOnlyUser);
    const verifySpy = vi
      .spyOn(authService, 'verifyPasswordIdentity')
      .mockResolvedValueOnce({ method: 'EMAIL_REQUEST', sent: true, expiresInSeconds: 600 })
      .mockResolvedValueOnce({
        method: 'EMAIL_VERIFY',
        verified: true,
        verificationToken: 'signed-grant-token-1234567890',
        expiresAt: '2026-12-23T12:00:00.000Z',
      });
    const setPwdSpy = vi.spyOn(authService, 'setPassword').mockResolvedValueOnce({
      accessToken: 'rotated-access-token',
      expiresIn: '15m',
      user: dualProviderUser,
    });

    renderWithQuery(<ProfilePage />);

    await waitFor(() => {
      expect(
        screen.getByText(
          /you're currently signing in with google\. set a password to enable email and password login as well\./i
        )
      ).toBeTruthy();
    });

    // Connected Accounts initial state: Google Connected, Email & Password Not configured
    expect(screen.getByText('Connected')).toBeTruthy();
    expect(screen.getByText('Not configured')).toBeTruthy();
    expect(screen.queryByLabelText(/current password/i)).toBeNull();

    // Fresh verification required before Set Password fields appear
    expect(screen.queryByLabelText(/^new password$/i)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /send email verification code/i }));
    await waitFor(() => {
      expect(verifySpy).toHaveBeenCalledWith({ method: 'EMAIL_REQUEST' });
      expect(screen.getByLabelText(/6-digit verification code/i)).toBeTruthy();
    });

    fireEvent.change(screen.getByLabelText(/6-digit verification code/i), {
      target: { value: '654321' },
    });
    fireEvent.click(screen.getByRole('button', { name: /confirm code/i }));

    await waitFor(() => {
      expect(verifySpy).toHaveBeenCalledWith({ method: 'EMAIL_VERIFY', code: '654321' });
      expect(screen.getByLabelText(/^new password$/i)).toBeTruthy();
    });

    // Set Password submits and updates cached user immediately to Case C
    const pwdSection = screen.getByRole('region', { name: /password & security/i });
    fireEvent.change(within(pwdSection).getByLabelText(/^new password$/i), {
      target: { value: 'Password123' },
    });
    fireEvent.change(within(pwdSection).getByLabelText(/^confirm new password$/i), {
      target: { value: 'Password123' },
    });
    fireEvent.click(within(pwdSection).getByRole('button', { name: /^set password$/i }));

    await waitFor(() => {
      expect(setPwdSpy).toHaveBeenCalledWith({
        newPassword: 'Password123',
        confirmPassword: 'Password123',
        verificationToken: 'signed-grant-token-1234567890',
      });
    });

    // Immediate UI update without page reload: Email & Password shows Configured and Change Password renders
    await waitFor(() => {
      expect(screen.getByText('Configured')).toBeTruthy();
      expect(screen.getByLabelText(/^current password$/i)).toBeTruthy();
    });
  });

  it('renders Change Password with Current Password when both Google and Password are configured (Case C)', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockResolvedValueOnce(dualProviderUser);

    renderWithQuery(<ProfilePage />);

    await waitFor(() => {
      expect(screen.getByText('Connected')).toBeTruthy();
    });
    expect(screen.getByText('Configured')).toBeTruthy();
    const pwdSection = screen.getByRole('region', { name: /password & security/i });
    expect(within(pwdSection).getByLabelText(/^current password$/i)).toBeTruthy();
    expect(within(pwdSection).getByRole('button', { name: /^change password$/i })).toBeTruthy();
  });
});
