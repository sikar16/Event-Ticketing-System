import { toast } from 'sonner';

import { getErrorMessage } from '@/lib/apiError';
import { apiSlice } from '@/store/apiSlice';
import { useAppDispatch } from '@/store/hooks';
import { sessionEnded } from '@/store/slice/authSlice';
import type { Role } from '@/types/api';

import { useLogoutMutation } from './api/authApi';

/** Where each role starts after logging in. */
export const homeFor = (role: Role) =>
  ({ attendee: '/', organizer: '/dashboard', staff: '/dashboard/verify' })[role];

/** Accepts only a path inside this app, so a crafted link cannot send people elsewhere. */
export const safeNext = (next: string | null) => (next && /^\/(?![/\\])/.test(next) ? next : null);

export function useLogout() {
  const dispatch = useAppDispatch();
  const [logout] = useLogoutMutation();
  return async () => {
    try {
      await logout().unwrap();
    } catch (error) {
      // The session cookie is still valid, so saying "logged out" would be wrong.
      toast.error(getErrorMessage(error));
      return;
    }
    dispatch(sessionEnded());
    dispatch(apiSlice.util.resetApiState());
  };
}
