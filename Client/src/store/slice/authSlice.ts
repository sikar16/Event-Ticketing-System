import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { Session, User } from '@/types/api';

interface AuthState {
  user: User | null;
  /** In memory only: a page script cannot read it from storage. */
  accessToken: string | null;
  status: 'loading' | 'authenticated' | 'anonymous';
}

const initialState: AuthState = { user: null, accessToken: null, status: 'loading' };

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    sessionStarted(_state, { payload }: PayloadAction<Session>): AuthState {
      return { user: payload.user, accessToken: payload.access_token, status: 'authenticated' };
    },
    /** Opened without a connection. The first request that gets through asks for a token. */
    sessionRestored(_state, { payload }: PayloadAction<User>): AuthState {
      return { user: payload, accessToken: null, status: 'authenticated' };
    },
    sessionEnded(): AuthState {
      return { user: null, accessToken: null, status: 'anonymous' };
    },
    profileUpdated(state, { payload }: PayloadAction<User>) {
      state.user = payload;
    },
  },
});

export const { sessionStarted, sessionRestored, sessionEnded, profileUpdated } = authSlice.actions;
export default authSlice.reducer;
