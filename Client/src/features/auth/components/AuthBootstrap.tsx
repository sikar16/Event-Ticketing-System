import { type ReactNode, useEffect } from 'react';

import Splash from '@/components/layout/Splash';
import { isRefused, refreshOrExpire, refreshSession } from '@/lib/axios';
import { readSaved } from '@/lib/savedSession';
import { apiSlice } from '@/store/apiSlice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { sessionEnded, sessionRestored } from '@/store/slice/authSlice';

const RETRY_MS = 5_000;

/** Restores the session from the refresh cookie, or offline from the device, before the first page is shown. */
export default function AuthBootstrap({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const status = useAppSelector((s) => s.auth.status);
  useEffect(() => {
    refreshSession().catch((error) => {
      const saved = isRefused(error) ? null : readSaved();
      dispatch(saved ? sessionRestored(saved.user) : sessionEnded());
    });
  }, [dispatch]);

  // Opened offline: keep knocking, then load again what could not be loaded.
  const isCutOff = useAppSelector(({ auth }) => auth.user !== null && auth.accessToken === null);
  useEffect(() => {
    if (!isCutOff) return;
    const retry = () => refreshOrExpire().catch(() => undefined);
    const timer = setInterval(retry, RETRY_MS);
    window.addEventListener('online', retry);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', retry);
      dispatch(apiSlice.internalActions.onOnline());
    };
  }, [isCutOff, dispatch]);

  if (status === 'loading') return <Splash />;
  return children;
}
