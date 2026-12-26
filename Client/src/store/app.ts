import { configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';

import { connectSession } from '@/lib/axios';
import { clearSaved, saveUser } from '@/lib/savedSession';

import { apiSlice } from './apiSlice';
import authReducer, { sessionEnded, sessionStarted } from './slice/authSlice';

export const makeStore = () =>
  configureStore({
    reducer: { [apiSlice.reducerPath]: apiSlice.reducer, auth: authReducer },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(apiSlice.middleware),
  });

export const store = makeStore();
setupListeners(store.dispatch);

connectSession({
  getToken: () => store.getState().auth.accessToken,
  needsToken: () => {
    const { user, accessToken } = store.getState().auth;
    return user !== null && accessToken === null;
  },
  onSession: (session) => store.dispatch(sessionStarted(session)),
  onExpired: () => {
    store.dispatch(sessionEnded());
    store.dispatch(apiSlice.util.resetApiState());
  },
});

let savedUser: RootState['auth']['user'] = null;
store.subscribe(() => {
  const { user, status } = store.getState().auth;
  if (status === 'loading' || (user && user === savedUser)) return;
  if (user) saveUser(user);
  else if (savedUser || status === 'anonymous') clearSaved();
  savedUser = user;
});

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
