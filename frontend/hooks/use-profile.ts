'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { authQueryKeys } from '@/hooks/use-auth';
import { profileService } from '@/services/profile.service';
import type { UpdateMyProfilePayload } from '@/types/auth';

export function useUpdateMyProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateMyProfilePayload) => profileService.updateMyProfile(payload),
    onSuccess: (updatedUser) => {
      queryClient.setQueryData(authQueryKeys.me(), updatedUser);
    },
  });
}

export function useUploadAvatar() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (file: File) => profileService.uploadAvatar(file),
    onSuccess: (result) => {
      queryClient.setQueryData(authQueryKeys.me(), result.user);
    },
  });
}

export function useDeleteAvatar() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => profileService.deleteAvatar(),
    onSuccess: (result) => {
      queryClient.setQueryData(authQueryKeys.me(), result.user);
    },
  });
}
