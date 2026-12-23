import { apiClient } from '@/services/api-client';
import type {
  ApiResponse,
  AuthUser,
  AvatarDeleteResult,
  AvatarUploadResult,
  UpdateMyProfilePayload,
} from '@/types/auth';

export const profileService = {
  async getMyProfile(): Promise<AuthUser> {
    const { data } = await apiClient.get<ApiResponse<AuthUser>>('/users/me');
    return data.data;
  },

  async updateMyProfile(payload: UpdateMyProfilePayload): Promise<AuthUser> {
    const { data } = await apiClient.patch<ApiResponse<AuthUser>>('/users/me', payload);
    return data.data;
  },

  async uploadAvatar(file: File): Promise<AvatarUploadResult> {
    const formData = new FormData();
    formData.append('file', file);

    const { data } = await apiClient.post<ApiResponse<AvatarUploadResult>>(
      '/users/me/avatar',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        timeout: 30000,
      }
    );
    return data.data;
  },

  async deleteAvatar(): Promise<AvatarDeleteResult> {
    const { data } = await apiClient.delete<ApiResponse<AvatarDeleteResult>>('/users/me/avatar');
    return data.data;
  },
};
