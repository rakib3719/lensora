import { clearAccessToken, clearClientSessionFlag, setAccessToken } from '@/lib/auth-token';
import { API_BASE_URL, apiClient } from '@/services/api-client';
import type {
  ApiResponse,
  AuthSessionData,
  AuthUser,
  ChangePasswordPayload,
  ForgotPasswordPayload,
  GoogleAuthOptions,
  LoginPayload,
  PasswordSetupChallengeStatus,
  RegisterPayload,
  ResendVerificationData,
  ResetPasswordPayload,
  SetPasswordPayload,
  VerifyEmailPayload,
  VerifyPasswordIdentityPayload,
  VerifyPasswordIdentityResponse,
} from '@/types/auth';

const sanitizeRelativeRedirect = (redirect?: string): string => {
  if (!redirect) {
    return '/dashboard';
  }
  const trimmed = redirect.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return '/dashboard';
  }
  return trimmed;
};

export const authService = {
  async register(payload: RegisterPayload): Promise<AuthSessionData> {
    const { data } = await apiClient.post<ApiResponse<AuthSessionData>>('/auth/register', payload, {
      skipAuthRefresh: true,
    });
    setAccessToken(data.data.accessToken);
    return data.data;
  },

  async login(payload: LoginPayload): Promise<AuthSessionData> {
    const { data } = await apiClient.post<ApiResponse<AuthSessionData>>('/auth/login', payload, {
      skipAuthRefresh: true,
    });
    setAccessToken(data.data.accessToken);
    return data.data;
  },

  async refreshSession(options?: { silent?: boolean }): Promise<AuthSessionData> {
    try {
      const { data } = await apiClient.post<ApiResponse<AuthSessionData>>(
        '/auth/refresh',
        {},
        {
          skipAuthRefresh: true,
          skipErrorToast: options?.silent ?? false,
        }
      );
      setAccessToken(data.data.accessToken);
      return data.data;
    } catch (error) {
      clearAccessToken();
      clearClientSessionFlag();
      throw error;
    }
  },

  async logout(): Promise<void> {
    try {
      await apiClient.post<ApiResponse<null>>(
        '/auth/logout',
        {},
        {
          skipAuthRefresh: true,
          skipErrorToast: true,
        }
      );
    } finally {
      clearAccessToken();
      clearClientSessionFlag();
    }
  },

  async logoutAll(): Promise<void> {
    try {
      await apiClient.post<ApiResponse<null>>('/auth/logout-all', {});
    } finally {
      clearAccessToken();
      clearClientSessionFlag();
    }
  },

  async changePassword(payload: ChangePasswordPayload): Promise<AuthSessionData> {
    const { data } = await apiClient.patch<ApiResponse<AuthSessionData>>(
      '/auth/password/change',
      payload
    );
    setAccessToken(data.data.accessToken);
    return data.data;
  },

  async verifyPasswordIdentity(
    payload: VerifyPasswordIdentityPayload
  ): Promise<VerifyPasswordIdentityResponse> {
    const { data } = await apiClient.post<ApiResponse<VerifyPasswordIdentityResponse>>(
      '/auth/password/verify',
      payload
    );
    return data.data;
  },

  async getPasswordChallengeStatus(): Promise<PasswordSetupChallengeStatus> {
    const { data } = await apiClient.get<ApiResponse<PasswordSetupChallengeStatus>>(
      '/auth/password/challenge',
      { skipErrorToast: true }
    );
    return data.data;
  },

  async setPassword(payload: SetPasswordPayload): Promise<AuthSessionData> {
    const { data } = await apiClient.post<ApiResponse<AuthSessionData>>(
      '/auth/password/set',
      payload
    );
    setAccessToken(data.data.accessToken);
    return data.data;
  },

  async forgotPassword(payload: ForgotPasswordPayload): Promise<{ accepted: boolean }> {
    const { data } = await apiClient.post<ApiResponse<{ accepted: boolean }>>(
      '/auth/forgot-password',
      payload,
      { skipAuthRefresh: true }
    );
    return data.data;
  },

  async resetPassword(payload: ResetPasswordPayload): Promise<void> {
    await apiClient.post<ApiResponse<null>>('/auth/reset-password', payload, {
      skipAuthRefresh: true,
    });
  },

  async getCurrentUser(options?: { silent?: boolean }): Promise<AuthUser> {
    const { data } = await apiClient.get<ApiResponse<AuthUser>>('/auth/me', {
      skipErrorToast: options?.silent ?? false,
    });
    return data.data;
  },

  async verifyEmail(payload: VerifyEmailPayload): Promise<AuthUser> {
    const { data } = await apiClient.post<ApiResponse<AuthUser>>('/auth/verify-email', payload, {
      skipAuthRefresh: true,
    });
    return data.data;
  },

  async resendVerificationEmail(): Promise<ResendVerificationData> {
    const { data } = await apiClient.post<ApiResponse<ResendVerificationData>>(
      '/auth/resend-verification',
      {}
    );
    return data.data;
  },

  getGoogleAuthUrl(options?: GoogleAuthOptions): string {
    const params = new URLSearchParams({
      redirect: sanitizeRelativeRedirect(options?.redirect),
    });
    if (options?.role) {
      params.set('role', options.role);
    }
    return `${API_BASE_URL}/auth/google?${params.toString()}`;
  },

  async getDemoAccounts(): Promise<{
    enabled: boolean;
    accounts: Array<{
      role: 'ADMIN' | 'STUDIO_OWNER' | 'CREATOR';
      label: string;
      email: string;
      password: string;
    }>;
  }> {
    const { data } = await apiClient.get<
      ApiResponse<{
        enabled: boolean;
        accounts: Array<{
          role: 'ADMIN' | 'STUDIO_OWNER' | 'CREATOR';
          label: string;
          email: string;
          password: string;
        }>;
      }>
    >('/auth/demo-accounts', {
      skipAuthRefresh: true,
      skipErrorToast: true,
    });
    return data.data;
  },
};
