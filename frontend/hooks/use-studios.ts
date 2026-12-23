'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { studiosService } from '@/services/studios.service';
import type {
  CreateEquipmentPayload,
  CreateRoomPayload,
  CreateRoomSlotsPayload,
  CreateStudioPayload,
  DeleteRoomSlotsPayload,
  StudioStatus,
  UpdateEquipmentPayload,
  UpdateRoomPayload,
  UpdateStudioPayload,
} from '@/types/studio';

export const studioQueryKeys = {
  categories: ['categories'] as const,
  facilities: ['facilities'] as const,
  ownerAll: ['owner', 'studios'] as const,
  ownerList: (params?: Record<string, unknown>) =>
    [...studioQueryKeys.ownerAll, 'list', params] as const,
  ownerDetail: (studioId: string) => [...studioQueryKeys.ownerAll, 'detail', studioId] as const,
  ownerRoomSlots: (studioId: string, roomId: string, date?: string) =>
    [...studioQueryKeys.ownerAll, studioId, 'rooms', roomId, 'slots', date ?? 'all'] as const,
  adminAll: ['admin', 'studios'] as const,
  adminList: (params?: Record<string, unknown>) =>
    [...studioQueryKeys.adminAll, 'list', params] as const,
};

export function useStudioCategories() {
  return useQuery({
    queryKey: studioQueryKeys.categories,
    queryFn: ({ signal }) => studiosService.listCategories(signal),
    staleTime: 10 * 60 * 1000,
  });
}

export function useStudioFacilities() {
  return useQuery({
    queryKey: studioQueryKeys.facilities,
    queryFn: ({ signal }) => studiosService.listFacilities(signal),
    staleTime: 10 * 60 * 1000,
  });
}

export function useUploadStudioImage() {
  return useMutation({
    mutationFn: (file: File) => studiosService.uploadImage(file),
  });
}

export function useDeleteStudioImage() {
  return useMutation({
    mutationFn: (key: string) => studiosService.deleteUploadedImage(key),
  });
}

export function useOwnerStudios(
  params?: { searchTerm?: string; status?: StudioStatus; page?: number; limit?: number },
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: studioQueryKeys.ownerList(params),
    queryFn: () => studiosService.listOwnerStudios(params),
    placeholderData: keepPreviousData,
    enabled: options?.enabled ?? true,
  });
}

export function useOwnerStudio(studioId: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: studioQueryKeys.ownerDetail(studioId),
    queryFn: () => studiosService.getOwnerStudio(studioId),
    enabled: Boolean(studioId) && (options?.enabled ?? true),
  });
}

export function useCreateOwnerStudio() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateStudioPayload) => studiosService.createOwnerStudio(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: studioQueryKeys.ownerAll });
      void queryClient.invalidateQueries({ queryKey: studioQueryKeys.adminAll });
    },
  });
}

export function useUpdateOwnerStudio() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ studioId, payload }: { studioId: string; payload: UpdateStudioPayload }) =>
      studiosService.updateOwnerStudio(studioId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: studioQueryKeys.ownerAll });
      void queryClient.invalidateQueries({ queryKey: studioQueryKeys.adminAll });
    },
  });
}

export function useDeleteOwnerStudio() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (studioId: string) => studiosService.deleteOwnerStudio(studioId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: studioQueryKeys.ownerAll });
      void queryClient.invalidateQueries({ queryKey: studioQueryKeys.adminAll });
    },
  });
}

export function useCreateOwnerRoom() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ studioId, payload }: { studioId: string; payload: CreateRoomPayload }) =>
      studiosService.createOwnerRoom(studioId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: studioQueryKeys.ownerAll });
      void queryClient.invalidateQueries({ queryKey: studioQueryKeys.adminAll });
    },
  });
}

export function useUpdateOwnerRoom() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      studioId,
      roomId,
      payload,
    }: {
      studioId: string;
      roomId: string;
      payload: UpdateRoomPayload;
    }) => studiosService.updateOwnerRoom(studioId, roomId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: studioQueryKeys.ownerAll });
      void queryClient.invalidateQueries({ queryKey: studioQueryKeys.adminAll });
    },
  });
}

export function useDeleteOwnerRoom() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ studioId, roomId }: { studioId: string; roomId: string }) =>
      studiosService.deleteOwnerRoom(studioId, roomId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: studioQueryKeys.ownerAll });
      void queryClient.invalidateQueries({ queryKey: studioQueryKeys.adminAll });
    },
  });
}

export function useOwnerRoomSlots(
  studioId: string | null,
  roomId: string | null,
  options?: { date?: string; days?: number; enabled?: boolean }
) {
  return useQuery({
    queryKey: studioQueryKeys.ownerRoomSlots(studioId ?? '', roomId ?? '', options?.date),
    queryFn: () =>
      studiosService.getOwnerRoomSlots(studioId!, roomId!, {
        date: options?.date,
        days: options?.days ?? 14,
      }),
    enabled: Boolean(studioId && roomId) && (options?.enabled ?? true),
  });
}

export function useUpdateOwnerRoomSlots() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      studioId,
      roomId,
      updates,
    }: {
      studioId: string;
      roomId: string;
      updates: { slotId: string; status: 'AVAILABLE' | 'BLOCKED' }[];
    }) => studiosService.updateOwnerRoomSlots(studioId, roomId, updates),
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({
        queryKey: [...studioQueryKeys.ownerAll, vars.studioId, 'rooms', vars.roomId, 'slots'],
      });
      void queryClient.invalidateQueries({ queryKey: studioQueryKeys.ownerAll });
    },
  });
}

export function useCreateOwnerRoomSlots() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      studioId,
      roomId,
      payload,
    }: {
      studioId: string;
      roomId: string;
      payload: CreateRoomSlotsPayload;
    }) => studiosService.createOwnerRoomSlots(studioId, roomId, payload),
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({
        queryKey: [...studioQueryKeys.ownerAll, vars.studioId, 'rooms', vars.roomId, 'slots'],
      });
      void queryClient.invalidateQueries({ queryKey: studioQueryKeys.ownerAll });
    },
  });
}

export function useDeleteOwnerRoomSlots() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      studioId,
      roomId,
      payload,
    }: {
      studioId: string;
      roomId: string;
      payload: DeleteRoomSlotsPayload;
    }) => studiosService.deleteOwnerRoomSlots(studioId, roomId, payload),
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({
        queryKey: [...studioQueryKeys.ownerAll, vars.studioId, 'rooms', vars.roomId, 'slots'],
      });
      void queryClient.invalidateQueries({ queryKey: studioQueryKeys.ownerAll });
    },
  });
}

export function useCreateOwnerEquipment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ studioId, payload }: { studioId: string; payload: CreateEquipmentPayload }) =>
      studiosService.createOwnerEquipment(studioId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: studioQueryKeys.ownerAll });
    },
  });
}

export function useUpdateOwnerEquipment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      studioId,
      equipmentId,
      payload,
    }: {
      studioId: string;
      equipmentId: string;
      payload: UpdateEquipmentPayload;
    }) => studiosService.updateOwnerEquipment(studioId, equipmentId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: studioQueryKeys.ownerAll });
    },
  });
}

export function useDeleteOwnerEquipment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ studioId, equipmentId }: { studioId: string; equipmentId: string }) =>
      studiosService.deleteOwnerEquipment(studioId, equipmentId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: studioQueryKeys.ownerAll });
    },
  });
}

export function useAdminStudios(
  params?: {
    searchTerm?: string;
    status?: StudioStatus;
    blockedRoomsOnly?: 'true' | 'false';
    page?: number;
    limit?: number;
  },
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: studioQueryKeys.adminList(params),
    queryFn: () => studiosService.listAdminStudios(params),
    placeholderData: keepPreviousData,
    enabled: options?.enabled ?? true,
  });
}

export function useAdminUpdateStudioStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      studioId,
      status,
      rejectionReason,
    }: {
      studioId: string;
      status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
      rejectionReason?: string;
    }) => studiosService.updateAdminStudioStatus(studioId, { status, rejectionReason }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: studioQueryKeys.adminAll });
      void queryClient.invalidateQueries({ queryKey: studioQueryKeys.ownerAll });
    },
  });
}

export function useAdminBlockRoom() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      roomId,
      isBlocked,
      reason,
    }: {
      roomId: string;
      isBlocked: boolean;
      reason?: string;
    }) => studiosService.blockAdminRoom(roomId, { isBlocked, reason }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: studioQueryKeys.adminAll });
      void queryClient.invalidateQueries({ queryKey: studioQueryKeys.ownerAll });
    },
  });
}
