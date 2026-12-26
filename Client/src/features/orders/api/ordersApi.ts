import { apiSlice, unwrap } from '@/store/apiSlice';
import type { Envelope, Paged } from '@/types/api';

import type { Order, Sale } from '../types';
import type { PaymentOutcome } from './configApi';

interface CreateOrder {
  eventId: string;
  quantity: number;
  phone: string;
  idempotencyKey: string;
}

interface SalesParams {
  event_id?: string;
  q?: string;
  status?: string;
  page?: number;
  page_size?: number;
}

export const ordersApi = apiSlice.injectEndpoints({
  endpoints: (build) => ({
    createOrder: build.mutation<Order, CreateOrder>({
      query: ({ eventId, quantity, phone, idempotencyKey }) => ({
        url: '/orders',
        method: 'POST',
        data: { event_id: eventId, quantity, phone },
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
      transformResponse: (r: Envelope<Order>) => unwrap(r),
      // Also after a failure: "sold out" means the shown availability was old.
      invalidatesTags: ['Order', 'Event', 'Ticket'],
    }),
    myOrders: build.query<Paged<Order>, { page: number }>({
      query: (params) => ({ url: '/orders', params }),
      providesTags: ['Order'],
    }),
    order: build.query<Order, string>({
      query: (id) => ({ url: `/orders/${id}` }),
      transformResponse: (r: Envelope<Order>) => unwrap(r),
      providesTags: ['Order'],
    }),
    cancelOrder: build.mutation<Order, string>({
      query: (id) => ({ url: `/orders/${id}/cancel`, method: 'POST' }),
      transformResponse: (r: Envelope<Order>) => unwrap(r),
      invalidatesTags: ['Order', 'Event'],
    }),
    completeSimulated: build.mutation<Order, { id: string; outcome: PaymentOutcome }>({
      query: ({ id, outcome }) => ({
        url: `/payments/simulated/${id}/complete`,
        method: 'POST',
        data: { outcome },
      }),
      transformResponse: (r: Envelope<Order>) => unwrap(r),
      invalidatesTags: ['Order', 'Event', 'Ticket'],
    }),
    sales: build.query<Paged<Sale>, SalesParams>({
      query: (params) => ({ url: '/organizer/orders', params }),
      providesTags: ['Order'],
    }),
  }),
});

export const {
  useCreateOrderMutation,
  useMyOrdersQuery,
  useOrderQuery,
  useCancelOrderMutation,
  useCompleteSimulatedMutation,
  useSalesQuery,
} = ordersApi;
