import { apiSlice, unwrap } from '@/store/apiSlice';
import type { Envelope, Session, User } from '@/types/api';

import type { RegisterValues } from '../schemas/authSchemas';

export const authApi = apiSlice.injectEndpoints({
  endpoints: (build) => ({
    login: build.mutation<Session, { email: string; password: string }>({
      query: (data) => ({ url: '/auth/login', method: 'POST', data }),
      transformResponse: (r: Envelope<Session>) => unwrap(r),
    }),
    register: build.mutation<Session, RegisterValues>({
      query: (data) => ({ url: '/auth/register', method: 'POST', data }),
      transformResponse: (r: Envelope<Session>) => unwrap(r),
    }),
    logout: build.mutation<null, void>({ query: () => ({ url: '/auth/logout', method: 'POST' }) }),
    updateProfile: build.mutation<User, { name: string; phone: string }>({
      query: (data) => ({ url: '/auth/me', method: 'PATCH', data }),
      transformResponse: (r: Envelope<User>) => unwrap(r),
    }),
    changePassword: build.mutation<Session, { current_password: string; new_password: string }>({
      query: (data) => ({ url: '/auth/change-password', method: 'POST', data }),
      transformResponse: (r: Envelope<Session>) => unwrap(r),
    }),
  }),
});

export const {
  useLoginMutation,
  useRegisterMutation,
  useLogoutMutation,
  useUpdateProfileMutation,
  useChangePasswordMutation,
} = authApi;
