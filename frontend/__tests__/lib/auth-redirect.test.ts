import { describe, expect, it } from 'vitest';

import { getPostLoginRedirect, sanitizeRelativeRedirect } from '@/lib/auth-redirect';
import type { AuthUser } from '@/types/auth';

const baseUser: AuthUser = {
  id: '11111111-1111-4111-8111-111111111111',
  fullName: 'Test User',
  email: 'test@lensora.test',
  avatarUrl: null,
  phone: null,
  role: 'CREATOR',
  status: 'ACTIVE',
  hasPassword: true,
  providers: ['EMAIL'],
  isEmailVerified: true,
  emailVerifiedAt: null,
  createdAt: '2026-12-22T12:00:00.000Z',
  updatedAt: '2026-12-22T12:00:00.000Z',
  ownerProfile: null,
};

const admin: AuthUser = { ...baseUser, role: 'ADMIN', email: 'admin@lensora.test' };
const approvedOwner: AuthUser = {
  ...baseUser,
  role: 'STUDIO_OWNER',
  email: 'owner@lensora.test',
  ownerProfile: {
    id: '22222222-2222-4222-8222-222222222222',
    businessName: 'Lensora Studio',
    businessAddress: 'Dhanmondi, Dhaka',
    verificationStatus: 'APPROVED',
    rejectionReason: null,
    verifiedAt: null,
  },
};
const pendingOwner: AuthUser = {
  ...approvedOwner,
  ownerProfile: {
    ...approvedOwner.ownerProfile!,
    verificationStatus: 'PENDING',
  },
};

describe('auth redirect resolution', () => {
  it('rejects unsafe or malformed redirect values', () => {
    expect(sanitizeRelativeRedirect('https://evil.example')).toBeNull();
    expect(sanitizeRelativeRedirect('//evil.example')).toBeNull();
    expect(sanitizeRelativeRedirect('/\\evil.example')).toBeNull();
    expect(sanitizeRelativeRedirect('/studios/alpha?date=2026-12-25')).toBe(
      '/studios/alpha?date=2026-12-25'
    );
  });

  it('keeps owner-only redirects for owners', () => {
    expect(getPostLoginRedirect(approvedOwner, '/dashboard/wallet')).toBe('/dashboard/wallet');
    expect(getPostLoginRedirect(pendingOwner, '/dashboard/wallet')).toBe('/dashboard/wallet');
    expect(getPostLoginRedirect(approvedOwner, '/dashboard/admin/withdrawals')).toBe(
      '/dashboard/studios'
    );
  });

  it('sends admins away from an owner-only stale redirect to the admin landing page', () => {
    expect(getPostLoginRedirect(admin, '/dashboard/wallet')).toBe('/dashboard/users');
    expect(getPostLoginRedirect(admin, '/dashboard/studios')).toBe('/dashboard/users');
    expect(getPostLoginRedirect(admin, '/dashboard/admin/withdrawals')).toBe(
      '/dashboard/admin/withdrawals'
    );
  });

  it('keeps public redirects while redirecting auth pages to the role landing page', () => {
    expect(getPostLoginRedirect(admin, '/studios/lensora-dhanmondi')).toBe(
      '/studios/lensora-dhanmondi'
    );
    expect(getPostLoginRedirect(admin, '/login?redirect=%2Fdashboard%2Fwallet')).toBe(
      '/dashboard/users'
    );
    expect(getPostLoginRedirect(baseUser, '/dashboard/admin/withdrawals')).toBe('/dashboard');
  });
});
