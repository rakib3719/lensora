import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useCurrentUser, useLogin, useLogout } from '@/hooks/use-auth';
import { clearAccessToken, getAccessToken, setAccessToken } from '@/lib/auth-token';
import { authService } from '@/services/auth.service';
import type { AuthSessionData, AuthUser } from '@/types/auth';

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  const Wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  return { Wrapper, queryClient };
};

const mockUser: AuthUser = {
  id: '11111111-1111-4111-8111-111111111111',
  fullName: 'Nadia Rahman',
  email: 'nadia@lensora.test',
  avatarUrl: null,
  phone: null,
  role: 'CREATOR',
  status: 'ACTIVE',
  hasPassword: true,
  providers: ['EMAIL'],
  isEmailVerified: false,
  emailVerifiedAt: null,
  createdAt: '2026-12-22T12:00:00.000Z',
  updatedAt: '2026-12-22T12:00:00.000Z',
  ownerProfile: null,
};

describe('Frontend Auth Service & TanStack Query Hooks', () => {
  afterEach(() => {
    clearAccessToken();
    vi.restoreAllMocks();
  });

  it('builds Google OAuth URL with selected role and safe relative redirect', () => {
    const ownerUrl = authService.getGoogleAuthUrl({
      role: 'STUDIO_OWNER',
      redirect: '/dashboard/owner',
    });
    expect(ownerUrl).toContain('/api/v1/auth/google?');
    expect(ownerUrl).toContain('role=STUDIO_OWNER');
    expect(ownerUrl).toContain('redirect=%2Fdashboard%2Fowner');

    const unsafeRedirectUrl = authService.getGoogleAuthUrl({
      role: 'CREATOR',
      redirect: 'https://evil.example/phish',
    });
    expect(unsafeRedirectUrl).toContain('redirect=%2Fdashboard');
  });

  it('keeps access tokens strictly in memory and primes auth query cache on login', async () => {
    const session: AuthSessionData = {
      accessToken: 'mock-access-token',
      expiresIn: '15m',
      user: mockUser,
    };

    vi.spyOn(authService, 'login').mockImplementationOnce(async () => {
      setAccessToken(session.accessToken);
      return session;
    });

    const { Wrapper, queryClient } = createWrapper();
    const { result } = renderHook(() => useLogin(), { wrapper: Wrapper });

    await result.current.mutateAsync({
      email: 'nadia@lensora.test',
      password: 'Password123',
    });

    expect(getAccessToken()).toBe('mock-access-token');
    expect(queryClient.getQueryData(['auth', 'me'])).toEqual(mockUser);
  });

  it('bootstraps current user via silent refresh when in-memory token is absent', async () => {
    vi.spyOn(authService, 'refreshSession').mockResolvedValueOnce({
      accessToken: 'refreshed-token',
      expiresIn: '15m',
      user: mockUser,
    });

    const { Wrapper } = createWrapper();
    const { result } = renderHook(() => useCurrentUser(), { wrapper: Wrapper });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual(mockUser);
  });

  it('clears all private query caches (admin, owner, profile) on logout', async () => {
    vi.spyOn(authService, 'logout').mockResolvedValueOnce(undefined);

    const { Wrapper, queryClient } = createWrapper();
    queryClient.setQueryData(['auth', 'me'], mockUser);
    queryClient.setQueryData(['owner', 'studios', 'list'], { studios: [] });
    queryClient.setQueryData(['admin', 'users', 'list'], { users: [] });
    queryClient.setQueryData(['categories'], [{ id: '1', name: 'Photo' }]);

    const { result } = renderHook(() => useLogout(), { wrapper: Wrapper });
    await result.current.mutateAsync();

    expect(queryClient.getQueryData(['auth', 'me'])).toBeNull();
    expect(queryClient.getQueryData(['owner', 'studios', 'list'])).toBeUndefined();
    expect(queryClient.getQueryData(['admin', 'users', 'list'])).toBeUndefined();
    // Public categories cache remains untouched
    expect(queryClient.getQueryData(['categories'])).toHaveLength(1);
  });
});
