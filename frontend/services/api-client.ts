import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { toast } from 'sonner';

import { getApiErrorMessage } from '@/lib/api-error';

import {
  clearAccessToken,
  clearClientSessionFlag,
  getAccessToken,
  setAccessToken,
} from '@/lib/auth-token';
import type { ApiErrorResponse, ApiResponse, AuthSessionData } from '@/types/auth';

declare module 'axios' {
  export interface AxiosRequestConfig {
    skipAuthRefresh?: boolean;
    skipErrorToast?: boolean;
    _retry?: boolean;
  }
}

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1'
).replace(/\/+$/, '');

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

const AUTH_NO_REFRESH_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/logout',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/verify-email',
];

let refreshPromise: Promise<string | null> | null = null;

const performSingleFlightRefresh = async (): Promise<string | null> => {
  if (!refreshPromise) {
    refreshPromise = axios
      .post<ApiResponse<AuthSessionData>>(
        `${API_BASE_URL}/auth/refresh`,
        {},
        {
          withCredentials: true,
          timeout: 10000,
          headers: { 'Content-Type': 'application/json' },
        }
      )
      .then((res) => {
        const nextToken = res.data?.data?.accessToken ?? null;
        setAccessToken(nextToken);
        return nextToken;
      })
      .catch(() => {
        clearAccessToken();
        clearClientSessionFlag();
        return null;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
};

apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getAccessToken();
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorResponse>) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const requestUrl = originalRequest?.url ?? '';

    const shouldSkipRefresh =
      !originalRequest ||
      originalRequest._retry ||
      originalRequest.skipAuthRefresh ||
      AUTH_NO_REFRESH_PATHS.some((path) => requestUrl.includes(path));

    if (status === 401 && !shouldSkipRefresh) {
      originalRequest._retry = true;
      const refreshedToken = await performSingleFlightRefresh();

      if (refreshedToken) {
        originalRequest.headers.Authorization = `Bearer ${refreshedToken}`;
        return apiClient(originalRequest);
      }
    }

    if (status === 403 && requestUrl.includes('/auth/')) {
      clearAccessToken();
      clearClientSessionFlag();
    }

    if (axios.isCancel(error)) {
      return Promise.reject(error);
    }

    const message = getApiErrorMessage(error, 'An unexpected error occurred');

    if (typeof window !== 'undefined' && !originalRequest?.skipErrorToast) {
      toast.error(message);
    }

    return Promise.reject(error);
  }
);
