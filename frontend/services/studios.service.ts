import { apiClient } from '@/services/api-client';
import type { ApiResponse } from '@/types/auth';
import type {
  AdminStudiosStats,
  CreateEquipmentPayload,
  CreateRoomPayload,
  CreateRoomSlotsPayload,
  CreateStudioPayload,
  DeleteRoomSlotsPayload,
  OwnerStudiosStats,
  PublicRoomAvailabilityResponse,
  PublicStudioItem,
  PublicStudiosFilterParams,
  RoomSlotsResponse,
  StudioCategory,
  StudioEquipmentItem,
  StudioFacility,
  StudioItem,
  StudioRoomItem,
  StudiosListMeta,
  StudioStatus,
  UpdateEquipmentPayload,
  UpdateRoomPayload,
  UpdateStudioPayload,
  UploadedPublicImage,
} from '@/types/studio';

export const studiosService = {
  async listCategories(signal?: AbortSignal): Promise<StudioCategory[]> {
    const { data } = await apiClient.get<ApiResponse<StudioCategory[]>>('/categories', {
      signal,
      skipErrorToast: true,
    });
    return data.data;
  },

  async listFacilities(signal?: AbortSignal): Promise<StudioFacility[]> {
    const { data } = await apiClient.get<ApiResponse<StudioFacility[]>>('/facilities', {
      signal,
      skipErrorToast: true,
    });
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

  async createOwnerRoomSlots(
    studioId: string,
    roomId: string,
    payload: CreateRoomSlotsPayload
  ): Promise<{ createdCount: number }> {
    const { data } = await apiClient.post<ApiResponse<{ createdCount: number }>>(
      `/owner/studios/${studioId}/rooms/${roomId}/slots`,
      payload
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

  async toggleOwnerRoomDateBlock(
    studioId: string,
    roomId: string,
    payload: { date: string; blocked: boolean }
  ): Promise<{ date: string; blocked: boolean; updatedCount: number; protectedCount: number }> {
    const { data } = await apiClient.patch<
      ApiResponse<{ date: string; blocked: boolean; updatedCount: number; protectedCount: number }>
    >(`/owner/studios/${studioId}/rooms/${roomId}/slots/date-block`, payload);
    return data.data;
  },

  async deleteOwnerRoomSlots(
    studioId: string,
    roomId: string,
    payload: DeleteRoomSlotsPayload
  ): Promise<{ deletedCount: number }> {
    const { data } = await apiClient.delete<ApiResponse<{ deletedCount: number }>>(
      `/owner/studios/${studioId}/rooms/${roomId}/slots`,
      { data: payload }
    );
    return data.data;
  },

  async createOwnerEquipment(
    studioId: string,
    payload: CreateEquipmentPayload
  ): Promise<StudioEquipmentItem> {
    const { data } = await apiClient.post<ApiResponse<StudioEquipmentItem>>(
      `/owner/studios/${studioId}/equipment`,
      payload
    );
    return data.data;
  },

  async updateOwnerEquipment(
    studioId: string,
    equipmentId: string,
    payload: UpdateEquipmentPayload
  ): Promise<StudioEquipmentItem> {
    const { data } = await apiClient.patch<ApiResponse<StudioEquipmentItem>>(
      `/owner/studios/${studioId}/equipment/${equipmentId}`,
      payload
    );
    return data.data;
  },

  async deleteOwnerEquipment(studioId: string, equipmentId: string): Promise<void> {
    await apiClient.delete(`/owner/studios/${studioId}/equipment/${equipmentId}`);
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

  async listPublicStudios(
    params?: PublicStudiosFilterParams,
    signal?: AbortSignal
  ): Promise<
    ApiResponse<{ studios: PublicStudioItem[]; areas: string[] }, StudiosListMeta>
  > {
    const cleanParams = params
      ? Object.fromEntries(
          Object.entries(params).filter(([, value]) => value !== undefined && value !== '')
        )
      : undefined;
    const { data } = await apiClient.get<
      ApiResponse<{ studios: PublicStudioItem[]; areas: string[] }, StudiosListMeta>
    >('/studios', {
      params: cleanParams,
      signal,
      skipAuthRefresh: true,
      skipErrorToast: true,
    });
    return data;
  },

  async getPublicStudioBySlug(slug: string, signal?: AbortSignal): Promise<PublicStudioItem> {
    const { data } = await apiClient.get<ApiResponse<PublicStudioItem>>(
      `/studios/${encodeURIComponent(slug)}`,
      {
        signal,
        skipAuthRefresh: true,
        skipErrorToast: true,
      }
    );
    return data.data;
  },

  async getPublicRoomAvailability(
    slug: string,
    roomId: string,
    params?: { date?: string; duration?: number },
    signal?: AbortSignal
  ): Promise<PublicRoomAvailabilityResponse> {
    const { data } = await apiClient.get<ApiResponse<PublicRoomAvailabilityResponse>>(
      `/studios/${encodeURIComponent(slug)}/rooms/${roomId}/availability`,
      {
        params,
        signal,
        skipAuthRefresh: true,
        skipErrorToast: true,
      }
    );
    return data.data;
  },

  async toggleFavouriteStudio(
    studioId: string
  ): Promise<{ studioId: string; favourited: boolean }> {
    const { data } = await apiClient.post<ApiResponse<{ studioId: string; favourited: boolean }>>(
      `/studios/${studioId}/favourite`,
      {}
    );
    return data.data;
  },

  async listMyFavourites(): Promise<PublicStudioItem[]> {
    const { data } = await apiClient.get<ApiResponse<PublicStudioItem[]>>('/studios/favourites/me');
    return data.data;
  },
};
