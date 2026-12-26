import type { BaseQueryFn } from '@reduxjs/toolkit/query';
import type { AxiosError } from 'axios';

import axiosInstance from '@/lib/axios';
import type { ApiError } from '@/types/api';

export interface AxiosBaseQueryArgs {
  url: string;
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  data?: unknown;
  params?: object;
  headers?: Record<string, string>;
}

const axiosBaseQuery =
  (): BaseQueryFn<AxiosBaseQueryArgs, unknown, ApiError> =>
  async ({ url, method = 'GET', data, params, headers }, { signal }) => {
    try {
      const result = await axiosInstance({ url, method, data, params, headers, signal });
      return { data: result.data || null };
    } catch (caught) {
      const { response } = caught as AxiosError<{ error?: Omit<ApiError, 'status'> }>;
      const error = response?.data?.error;
      if (response && error) return { error: { ...error, status: response.status } };
      return {
        error: {
          status: response?.status ?? 0,
          code: response ? 'SERVER_ERROR' : 'NETWORK',
          message: response
            ? 'The server had a problem. Please try again.'
            : 'Could not reach the server. Check your connection and try again.',
        },
      };
    }
  };

export default axiosBaseQuery;
