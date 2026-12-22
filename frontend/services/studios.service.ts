import { apiClient } from '@/services/api-client';
import type { ApiResponse } from '@/types/auth';
import type {
  AdminStudiosStats,
  CreateRoomPayload,
  CreateStudioPayload,
  OwnerStudiosStats,
  RoomSlotsResponse,
  StudioCategory,
  StudioItem,
  StudioRoomItem,
  StudiosListMeta,
  StudioStatus,
  UpdateRoomPayload,
  UpdateStudioPayload,
  UploadedPublicImage,
} from '@/types/studio';

export const studiosService = {
  async listCategories(): Promise<StudioCategory[]> {
    const { data } = await apiClient.get<ApiResponse<StudioCategory[]>>('/categories');
    return data.data;
  },

  async uploadImage(file: File): Promise<UploadedPublicImage> {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await apiClient.post<ApiResponse<UploadedPublicImage>>(
      '/uploads/image',
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60000,
      }
    );
    return data.data;
  },

  async deleteUploadedImage(key: string): Promise<void> {
    await apiClient.delete('/uploads/image', { data: { key } });
  },

  async listOwnerStudios(params?: {
    searchTerm?: string;
    status?: StudioStatus;
    page?: number;
    limit?: number;
  }): Promise<ApiResponse<{ studios: StudioItem[]; stats: OwnerStudiosStats }, StudiosListMeta>> {
    const cleanParams = params
      ? Object.fromEntries(
          Object.entries(params).filter(([, value]) => value !== undefined && value !== '')
        )
      : undefined;
    const { data } = await apiClient.get<
      ApiResponse<{ studios: StudioItem[]; stats: OwnerStudiosStats }, StudiosListMeta>
    >('/owner/studios', { params: cleanParams });
    return data;
  },

  async getOwnerStudio(studioId: string): Promise<StudioItem> {
    const { data } = await apiClient.get<ApiResponse<StudioItem>>(`/owner/studios/${studioId}`);
    return data.data;
  },

  async createOwnerStudio(payload: CreateStudioPayload): Promise<StudioItem> {
    const { data } = await apiClient.post<ApiResponse<StudioItem>>('/owner/studios', payload, {
      timeout: 60000,
    });
    return data.data;
  },

  async updateOwnerStudio(studioId: string, payload: UpdateStudioPayload): Promise<StudioItem> {
    const { data } = await apiClient.patch<ApiResponse<StudioItem>>(
      `/owner/studios/${studioId}`,
      payload
    );
    return data.data;
  },

  async deleteOwnerStudio(studioId: string): Promise<void> {
    await apiClient.delete(`/owner/studios/${studioId}`);
  },

  async createOwnerRoom(studioId: string, payload: CreateRoomPayload): Promise<StudioRoomItem> {
    const { data } = await apiClient.post<ApiResponse<StudioRoomItem>>(
      `/owner/studios/${studioId}/rooms`,
      payload,
      { timeout: 60000 }
    );
    return data.data;
  },

  async updateOwnerRoom(
    studioId: string,
    roomId: string,
    payload: UpdateRoomPayload
  ): Promise<StudioRoomItem> {
    const { data } = await apiClient.patch<ApiResponse<StudioRoomItem>>(
      `/owner/studios/${studioId}/rooms/${roomId}`,
      payload
    );
    return data.data;
  },

  async deleteOwnerRoom(studioId: string, roomId: string): Promise<void> {
    await apiClient.delete(`/owner/studios/${studioId}/rooms/${roomId}`);
  },

  async getOwnerRoomSlots(
    studioId: string,
    roomId: string,
    params?: { date?: string; days?: number }
  ): Promise<RoomSlotsResponse> {
    const { data } = await apiClient.get<ApiResponse<RoomSlotsResponse>>(
      `/owner/studios/${studioId}/rooms/${roomId}/slots`,
      { params }
    );
    return data.data;
  },

  async updateOwnerRoomSlots(
    studioId: string,
    roomId: string,
    updates: { slotId: string; status: 'AVAILABLE' | 'BLOCKED' }[]
  ): Promise<{ updatedCount: number }> {
    const { data } = await apiClient.patch<ApiResponse<{ updatedCount: number }>>(
      `/owner/studios/${studioId}/rooms/${roomId}/slots`,
      { updates }
    );
    return data.data;
  },

  async listAdminStudios(params?: {
    searchTerm?: string;
    status?: StudioStatus;
    blockedRoomsOnly?: 'true' | 'false';
    page?: number;
    limit?: number;
  }): Promise<ApiResponse<{ studios: StudioItem[]; stats: AdminStudiosStats }, StudiosListMeta>> {
    const cleanParams = params
      ? Object.fromEntries(
          Object.entries(params).filter(([, value]) => value !== undefined && value !== '')
        )
      : undefined;
    const { data } = await apiClient.get<
      ApiResponse<{ studios: StudioItem[]; stats: AdminStudiosStats }, StudiosListMeta>
    >('/admin/studios', { params: cleanParams });
    return data;
  },

  async updateAdminStudioStatus(
    studioId: string,
    payload: {
      status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
      rejectionReason?: string;
    }
  ): Promise<StudioItem> {
    const { data } = await apiClient.patch<ApiResponse<StudioItem>>(
      `/admin/studios/${studioId}/status`,
      payload
    );
    return data.data;
  },

  async blockAdminRoom(
    roomId: string,
    payload: { isBlocked: boolean; reason?: string }
  ): Promise<StudioRoomItem> {
    const { data } = await apiClient.patch<ApiResponse<StudioRoomItem>>(
      `/admin/studios/rooms/${roomId}/block`,
      payload
    );
    return data.data;
  },
};
