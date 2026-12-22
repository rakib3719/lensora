'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { getAccessToken } from '@/lib/auth-token';
import { authService } from '@/services/auth.service';
import type {
  AuthUser,
  GoogleAuthOptions,
  LoginPayload,
  RegisterPayload,
  VerifyEmailPayload,
} from '@/types/auth';

export const authQueryKeys = {
  all: ['auth'] as const,
  me: () => [...authQueryKeys.all, 'me'] as const,
};

export function useCurrentUser(options?: { enabled?: boolean }) {
  return useQuery<AuthUser | null>({
    queryKey: authQueryKeys.me(),
    enabled: options?.enabled ?? true,
    retry: false,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      try {
        if (!getAccessToken()) {
          const session = await authService.refreshSession({ silent: true });
          return session.user;
        }
        return await authService.getCurrentUser({ silent: true });
      } catch {
        return null;
      }
    },
  });
}

export function useRegister() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: RegisterPayload) => authService.register(payload),
    onSuccess: (session) => {
      queryClient.setQueryData(authQueryKeys.me(), session.user);
    },
  });
}

export function useLogin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: LoginPayload) => authService.login(payload),
    onSuccess: (session) => {
      queryClient.setQueryData(authQueryKeys.me(), session.user);
    },
  });
}

export function useRefreshSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (options?: { silent?: boolean }) => authService.refreshSession(options),
    onSuccess: (session) => {
      queryClient.setQueryData(authQueryKeys.me(), session.user);
    },
    onError: () => {
      queryClient.setQueryData(authQueryKeys.me(), null);
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => authService.logout(),
    onSettled: async () => {
      await queryClient.cancelQueries();
      queryClient.setQueryData(authQueryKeys.me(), null);
      queryClient.removeQueries({ queryKey: ['admin'] });
    },
  });
}

export function useLogoutAll() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => authService.logoutAll(),
    onSettled: async () => {
      await queryClient.cancelQueries();
      queryClient.setQueryData(authQueryKeys.me(), null);
      queryClient.removeQueries({ queryKey: ['admin'] });
    },
  });
}

export function useVerifyEmail() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: VerifyEmailPayload) => authService.verifyEmail(payload),
    onSuccess: (updatedUser) => {
      queryClient.setQueryData(authQueryKeys.me(), updatedUser);
    },
  });
}

export function useResendVerificationEmail() {
  return useMutation({
    mutationFn: () => authService.resendVerificationEmail(),
  });
}

export function useGoogleLogin() {
  const getGoogleAuthUrl = useCallback(
    (options?: GoogleAuthOptions) => authService.getGoogleAuthUrl(options),
    []
  );

  const startGoogleLogin = useCallback(
    (options?: GoogleAuthOptions) => {
      if (typeof window === 'undefined') {
        return;
      }
      window.location.assign(getGoogleAuthUrl(options));
    },
    [getGoogleAuthUrl]
  );

  return {
    getGoogleAuthUrl,
    startGoogleLogin,
  };
}
