import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';

import type { Envelope, Session } from '@/types/api';

const axiosInstance = axios.create({
  baseURL: '/api/v1',
  timeout: 20_000,
  withCredentials: true,
});

interface SessionBridge {
  getToken: () => string | null;
  /** Someone is logged in, but the app was opened offline and has no token yet. */
  needsToken: () => boolean;
  onSession: (session: Session) => void;
  onExpired: () => void;
}

let bridge: SessionBridge | null = null;

/** The store registers itself here, so this file does not import it (that would be a cycle). */
export function connectSession(next: SessionBridge) {
  bridge = next;
}

let refreshing: Promise<Session> | null = null;

/** Parallel callers share one refresh request. */
export function refreshSession(): Promise<Session> {
  refreshing ??= axios
    .post<Envelope<Session>>('/api/v1/auth/refresh', null, { withCredentials: true })
    .then((res) => {
      bridge?.onSession(res.data.data);
      return res.data.data;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

/** Only a clear "no" ends the session. A network problem must not log people out. */
export async function refreshOrExpire() {
  try {
    await refreshSession();
  } catch (error) {
    if (isRefused(error)) bridge?.onExpired();
    throw error;
  }
}

export const isRefused = (error: unknown) =>
  axios.isAxiosError(error) && error.response?.status === 401;

axiosInstance.interceptors.request.use(async (config) => {
  if (bridge?.needsToken()) await refreshOrExpire();
  const token = bridge?.getToken();
  if (token) config.headers.set('Authorization', `Bearer ${token}`);
  return config;
});

axiosInstance.interceptors.response.use(undefined, async (error: AxiosError) => {
  const config = error.config as (InternalAxiosRequestConfig & { retried?: boolean }) | undefined;
  const hadToken = Boolean(config?.headers.get('Authorization'));
  if (error.response?.status !== 401 || !config || config.retried || !hadToken) throw error;
  config.retried = true;
  try {
    await refreshOrExpire();
  } catch {
    throw error;
  }
  return axiosInstance(config);
});

export default axiosInstance;
