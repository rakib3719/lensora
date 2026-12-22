import { apiClient } from '@/services/api-client';
import type {
  AdminUsersListData,
  AdminUsersListMeta,
  AdminUsersQueryParams,
  ApiResponse,
  AuthUser,
  UserRole,
  UserStatus,
} from '@/types/auth';

export const adminUsersService = {
  async listUsers(
    params?: AdminUsersQueryParams
  ): Promise<ApiResponse<AdminUsersListData, AdminUsersListMeta>> {
    const { data } = await apiClient.get<ApiResponse<AdminUsersListData, AdminUsersListMeta>>(
      '/admin/users',
      { params }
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
};
