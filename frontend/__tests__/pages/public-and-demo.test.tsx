import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import LoginPage from '@/app/(auth)/login/page';
import HomePage from '@/app/page';
import { authService } from '@/services/auth.service';
import { studiosService } from '@/services/studios.service';
import type { PublicStudioItem } from '@/types/studio';

const mockPush = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: mockPush, refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(''),
}));

const renderWithQuery = (ui: React.ReactElement) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
};

const samplePublicStudio: PublicStudioItem = {
  id: 'studio-public-1',
  name: 'Banani Daylight Loft',
  slug: 'banani-daylight-loft',
  description: 'Commercial cyclorama studio in Banani.',
  address: 'House 42, Road 11, Banani',
  city: 'Dhaka',
  area: 'Banani',
  coverImage: '/images/auth-studio.jpg',
  isFeatured: true,
  createdAt: '2026-12-23T00:00:00.000Z',
  category: { id: 'cat-1', name: 'Photography Studio', slug: 'photography-studio' },
  owner: {
    id: 'owner-1',
    fullName: 'Arifuzzaman Chowdhury',
    avatarUrl: null,
    ownerProfile: { businessName: 'Dhaka FrameWorks Collective' },
  },
  images: [],
  facilities: [],
  equipment: [],
  rooms: [
    {
      id: 'room-1',
      name: 'North Cyclorama',
      description: '24ft matte white L-cyc',
      capacity: 12,
      hourlyRate: 350000,
      currency: 'BDT',
    },
  ],
  reviews: [],
  startingHourlyRate: 350000,
  maxCapacity: 12,
  availableSlotCount: 8,
  reviewCount: 0,
  averageRating: 0,
  isFavourited: false,
};

describe('Public Homepage Studios & Sandbox Demo Login', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    mockPush.mockReset();
  });

  it('displays featured Dhaka studios publicly without login and routes hero search to /explore', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockRejectedValue(new Error('No session'));
    vi.spyOn(studiosService, 'listCategories').mockResolvedValue([
      { id: 'cat-1', name: 'Photography Studio', slug: 'photography-studio', description: 'Photo bays' },
    ]);
    vi.spyOn(studiosService, 'listPublicStudios').mockResolvedValue({
      success: true,
      message: 'ok',
      data: { studios: [samplePublicStudio], areas: ['Banani'] },
      meta: { page: 1, limit: 6, total: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false },
    });

    renderWithQuery(<HomePage />);

    expect(await screen.findByText('Banani Daylight Loft')).toBeInTheDocument();
    expect(screen.getByText(/Featured studios in Dhaka/i)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Banani Daylight Loft/i })[0]).toHaveAttribute(
      'href',
      '/studios/banani-daylight-loft'
    );

    fireEvent.click(screen.getByRole('button', { name: /Search studios/i }));
    expect(mockPush).toHaveBeenCalledWith('/explore');
  });

  it('autofills Demo Admin and Demo Studio Owner credentials cleanly without auto-submitting', async () => {
    vi.spyOn(authService, 'getDemoAccounts').mockResolvedValue({
      enabled: true,
      accounts: [
        {
          role: 'ADMIN',
          label: 'Demo Admin',
          email: 'demo.admin@lensora.studio',
          password: 'DemoAdminPassword1',
        },
        {
          role: 'STUDIO_OWNER',
          label: 'Demo Studio Owner',
          email: 'demo.owner@lensora.studio',
          password: 'DemoOwnerPassword1',
        },
      ],
    });
    const loginSpy = vi.spyOn(authService, 'login');

    renderWithQuery(<LoginPage />);

    const demoOwnerBtn = await screen.findByRole('button', { name: 'Demo Studio Owner' });
    fireEvent.click(demoOwnerBtn);

    await waitFor(() => {
      expect((screen.getByLabelText(/Email address/i) as HTMLInputElement).value).toBe(
        'demo.owner@lensora.studio'
      );
      expect((screen.getByPlaceholderText(/Enter your password/i) as HTMLInputElement).value).toBe(
        'DemoOwnerPassword1'
      );
    });

    // User still clicks Sign in manually
    expect(loginSpy).not.toHaveBeenCalled();
  });
});
