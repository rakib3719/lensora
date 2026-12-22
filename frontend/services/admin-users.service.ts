import { apiClient } from '@/services/api-client';
import type {
  AdminUsersListData,
  AdminUsersListMeta,
  AdminUsersQueryParams,
  ApiResponse,
  AuthUser,
  UserRole,
  UserStatus,
  VerificationStatus,
} from '@/types/auth';

export const adminUsersService = {
  async listUsers(
    params?: AdminUsersQueryParams
  ): Promise<ApiResponse<AdminUsersListData, AdminUsersListMeta>> {
    const cleanParams = params
      ? Object.fromEntries(
          Object.entries(params).filter(([, value]) => value !== undefined && value !== '')
        )
      : undefined;
    const { data } = await apiClient.get<ApiResponse<AdminUsersListData, AdminUsersListMeta>>(
      '/admin/users',
      { params: cleanParams }
    );
    return data;
  },

  async updateUserRole(userId: string, role: UserRole): Promise<AuthUser> {
    const { data } = await apiClient.patch<ApiResponse<AuthUser>>(`/admin/users/${userId}/role`, {
      role,
    });
    return data.data;
  },

  async updateUserStatus(userId: string, status: UserStatus): Promise<AuthUser> {
    const { data } = await apiClient.patch<ApiResponse<AuthUser>>(`/admin/users/${userId}/status`, {
      status,
    });
    return data.data;
  },

  async updateOwnerVerification(
    userId: string,
    payload: { verificationStatus: VerificationStatus; rejectionReason?: string }
  ): Promise<AuthUser> {
    const { data } = await apiClient.patch<ApiResponse<AuthUser>>(
      `/admin/users/${userId}/owner-verification`,
      payload
    );
    return data.data;
  },
};
