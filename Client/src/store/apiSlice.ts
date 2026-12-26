import { createApi } from '@reduxjs/toolkit/query/react';

import type { Envelope } from '@/types/api';

import axiosBaseQuery from './api';

/** Features add their endpoints with `apiSlice.injectEndpoints`. */
export const apiSlice = createApi({
  reducerPath: 'api',
  baseQuery: axiosBaseQuery(),
  refetchOnFocus: true,
  refetchOnReconnect: true,
  tagTypes: ['Event', 'OrganizerEvent', 'Order', 'Ticket', 'Staff', 'Stats', 'Checkin', 'Category'],
  endpoints: () => ({}),
});

/** `transformResponse` for endpoints that return a single `{ data }` envelope. */
export const unwrap = <T>(response: Envelope<T>): T => response.data;
