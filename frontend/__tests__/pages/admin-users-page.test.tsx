import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import AdminUsersPage from '@/app/dashboard/users/page';
import type { AuthUser } from '@/types/auth';

const mockAdmin: AuthUser = {
  id: '00000000-0000-4000-8000-000000000001',
  fullName: 'System Admin',
  email: 'admin@gmail.com',
  avatarUrl: null,
  phone: null,
  role: 'ADMIN',
  status: 'ACTIVE',
  hasPassword: true,
  providers: ['EMAIL'],
  isEmailVerified: true,
  emailVerifiedAt: '2026-12-22T10:00:00.000Z',
  createdAt: '2026-12-22T10:00:00.000Z',
  updatedAt: '2026-12-22T10:00:00.000Z',
  ownerProfile: null,
};

const mockRejectedOwner: AuthUser = {
  id: '00000000-0000-4000-8000-000000000002',
  fullName: 'Tariq Studio',
  email: 'tariq@lensora.test',
  avatarUrl: null,
  phone: '+8801711000000',
  role: 'STUDIO_OWNER',
  status: 'ACTIVE',
  hasPassword: true,
  providers: ['EMAIL'],
  isEmailVerified: false,
  emailVerifiedAt: null,
  createdAt: '2026-12-22T11:00:00.000Z',
  updatedAt: '2026-12-22T11:00:00.000Z',
  ownerProfile: {
    id: '00000000-0000-4000-8000-000000000010',
    businessName: 'Daylight Loft Dhaka',
    businessAddress: 'Banani, Dhaka',
    verificationStatus: 'REJECTED',
    rejectionReason: 'Studio address in Banani could not be verified.',
    verifiedAt: null,
  },
};

vi.mock('@/hooks/use-auth', () => ({
  useCurrentUser: () => ({ data: mockAdmin, isLoading: false }),
}));

vi.mock('@/hooks/use-admin-users', () => ({
  useAdminUsers: () => ({
    data: {
      success: true,
      message: 'Users retrieved successfully.',
      meta: {
        page: 1,
        limit: 10,
        total: 2,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      },
      data: {
        users: [mockAdmin, mockRejectedOwner],
        stats: {
          totalUsers: 2,
          activeUsers: 2,
          blockedUsers: 0,
          activeAdmins: 1,
          verifiedUsers: 1,
          unverifiedUsers: 1,
          pendingOwners: 0,
          approvedOwners: 0,
          byRole: { CREATOR: 0, STUDIO_OWNER: 1, ADMIN: 1 },
        },
      },
    },
    isLoading: false,
    isFetching: false,
    error: null,
    refetch: vi.fn(),
  }),
  useUpdateUserRole: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateUserStatus: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateOwnerVerification: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

const renderWithQuery = (ui: React.ReactElement) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
};

describe('Admin User Management Console', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('renders all 5 overview KPI cards and opens User Details drawer with rejection reason', async () => {
    renderWithQuery(<AdminUsersPage />);

    expect(screen.getByText('Total Users')).toBeInTheDocument();
    expect(screen.getByText('Active Users')).toBeInTheDocument();
    expect(screen.getByText('Blocked Users')).toBeInTheDocument();
    expect(screen.getAllByText('Admins').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Pending Approvals')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Tariq Studio'));

    expect(await screen.findByText('User Profile Details')).toBeInTheDocument();
    expect(screen.getByText('Studio address in Banani could not be verified.')).toBeInTheDocument();

    // Opening Change Role modal from drawer displays owner-approval governance notice
    fireEvent.click(screen.getByRole('button', { name: /Change Role/i }));
    expect(await screen.findByText('Change Account Role')).toBeInTheDocument();
    expect(screen.getByText(/automatically approve Studio Owners/i)).toBeInTheDocument();
  });
});
