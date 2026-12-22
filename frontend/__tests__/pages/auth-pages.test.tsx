import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import LoginPage from '@/app/(auth)/login/page';
import RegisterPage from '@/app/(auth)/register/page';

const mockReplace = vi.fn();
const mockStartGoogleLogin = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace, push: vi.fn() }),
  useSearchParams: () => new URLSearchParams('redirect=/dashboard/bookings'),
}));

vi.mock('@/hooks/use-auth', async () => {
  const actual = await vi.importActual<typeof import('@/hooks/use-auth')>('@/hooks/use-auth');
  return {
    ...actual,
    useGoogleLogin: () => ({
      getGoogleAuthUrl: vi.fn(),
      startGoogleLogin: mockStartGoogleLogin,
    }),
  };
});

const renderWithQuery = (ui: React.ReactElement) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
};

describe('Lensora Auth Pages', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('renders Login page without role selector and starts Google login with redirect only', () => {
    renderWithQuery(<LoginPage />);

    expect(screen.getByText(/Welcome back/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign in to Lensora/i })).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Continue with Google/i }));

    expect(mockStartGoogleLogin).toHaveBeenCalledWith({
      redirect: '/dashboard/bookings',
    });
  });

  it('renders Register page, reveals studio fields for Studio Owner, and never exposes Admin signup', async () => {
    renderWithQuery(<RegisterPage />);

    expect(screen.getByText(/Start creating/i)).toBeInTheDocument();
    expect(screen.queryByText(/^Admin$/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Studio \/ Business name/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: /Studio Owner/i }));

    expect(await screen.findByLabelText(/Studio \/ Business name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Studio address in Dhaka/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Continue with Google as Studio Owner/i }));
    expect(mockStartGoogleLogin).toHaveBeenCalledWith({
      role: 'STUDIO_OWNER',
      redirect: '/dashboard/bookings',
    });
  });
});
