import axios from 'axios';

import type { ApiErrorResponse } from '@/types/auth';

export const getApiErrorMessage = (error: unknown, fallback = 'Something went wrong.'): string => {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const data = error.response?.data;
    if (data?.message) {
      const detail = data.errorSources?.find(
        (source) => source.message && source.message !== data.message
      )?.message;
      if (detail && data.message.toLowerCase().includes('validation')) {
        return `${data.message} ${detail}`;
      }
      return data.message;
    }
    if (error.message) {
      return error.message;
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
};
