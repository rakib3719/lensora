'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { adminUsersService } from '@/services/admin-users.service';
import type { AdminUsersQueryParams, UserRole, UserStatus, VerificationStatus } from '@/types/auth';

export const adminUsersQueryKeys = {
  all: ['admin', 'users'] as const,
  list: (params?: AdminUsersQueryParams) => [...adminUsersQueryKeys.all, 'list', params] as const,
};

export function useAdminUsers(params?: AdminUsersQueryParams, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: adminUsersQueryKeys.list(params),
    queryFn: () => adminUsersService.listUsers(params),
    placeholderData: keepPreviousData,
    enabled: options?.enabled ?? true,
  });
}

export function useUpdateUserRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: UserRole }) =>
      adminUsersService.updateUserRole(userId, role),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminUsersQueryKeys.all });
    },
  });
}

export function useUpdateUserStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ userId, status }: { userId: string; status: UserStatus }) =>
      adminUsersService.updateUserStatus(userId, status),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminUsersQueryKeys.all });
    },
  });
}

export function useUpdateOwnerVerification() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      userId,
      verificationStatus,
      rejectionReason,
    }: {
      userId: string;
      verificationStatus: VerificationStatus;
      rejectionReason?: string;
    }) =>
      adminUsersService.updateOwnerVerification(userId, { verificationStatus, rejectionReason }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminUsersQueryKeys.all });
    },
  });
}
