'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { getAccessToken } from '@/lib/auth-token';
import { authService } from '@/services/auth.service';
import type {
  AuthUser,
  ChangePasswordPayload,
  ForgotPasswordPayload,
  GoogleAuthOptions,
  LoginPayload,
  RegisterPayload,
  ResetPasswordPayload,
  SetPasswordPayload,
  VerifyEmailPayload,
  VerifyPasswordIdentityPayload,
} from '@/types/auth';

export const authQueryKeys = {
  all: ['auth'] as const,
  me: () => [...authQueryKeys.all, 'me'] as const,
};

const clearPrivateQueryCaches = (queryClient: ReturnType<typeof useQueryClient>) => {
  queryClient.removeQueries({ queryKey: ['admin'] });
  queryClient.removeQueries({ queryKey: ['owner'] });
  queryClient.removeQueries({ queryKey: ['profile'] });
  queryClient.removeQueries({ queryKey: ['bookings'] });
  queryClient.removeQueries({ queryKey: ['payments'] });
  queryClient.removeQueries({ queryKey: ['wallet'] });
  queryClient.removeQueries({ queryKey: ['public', 'favourites'] });
  queryClient.removeQueries({ queryKey: [...authQueryKeys.me(), 'password-challenge'] });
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
    onSuccess: async (session) => {
      await queryClient.cancelQueries();
      clearPrivateQueryCaches(queryClient);
      queryClient.setQueryData(authQueryKeys.me(), session.user);
    },
  });
}

export function useLogin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: LoginPayload) => authService.login(payload),
    onSuccess: async (session) => {
      await queryClient.cancelQueries();
      clearPrivateQueryCaches(queryClient);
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
      clearPrivateQueryCaches(queryClient);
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
      clearPrivateQueryCaches(queryClient);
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
      clearPrivateQueryCaches(queryClient);
    },
  });
}

export function useChangePassword() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: ChangePasswordPayload) => authService.changePassword(payload),
    onSuccess: (session) => {
      queryClient.setQueryData(authQueryKeys.me(), session.user);
    },
  });
}

export function useVerifyPasswordIdentity() {
  return useMutation({
    mutationFn: (payload: VerifyPasswordIdentityPayload) =>
      authService.verifyPasswordIdentity(payload),
  });
}

export function usePasswordChallengeStatus(enabled: boolean) {
  return useQuery({
    queryKey: [...authQueryKeys.me(), 'password-challenge'] as const,
    queryFn: () => authService.getPasswordChallengeStatus(),
    enabled,
    staleTime: 30_000,
    retry: false,
  });
}

export function useSetPassword() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: SetPasswordPayload) => authService.setPassword(payload),
    onSuccess: (session) => {
      queryClient.setQueryData(authQueryKeys.me(), session.user);
      queryClient.removeQueries({ queryKey: [...authQueryKeys.me(), 'password-challenge'] });
    },
  });
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: (payload: ForgotPasswordPayload) => authService.forgotPassword(payload),
  });
}

export function useResetPassword() {
  return useMutation({
    mutationFn: (payload: ResetPasswordPayload) => authService.resetPassword(payload),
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

export function useDemoAccounts() {
  return useQuery({
    queryKey: [...authQueryKeys.all, 'demo-accounts'] as const,
    queryFn: () => authService.getDemoAccounts(),
    staleTime: 5 * 60_000,
    retry: false,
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
