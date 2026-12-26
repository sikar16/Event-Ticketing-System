import { apiSlice, unwrap } from '@/store/apiSlice';
import type { Envelope, Paged } from '@/types/api';

import type {
  EventInput,
  EventStats,
  EventTicket,
  ListParams,
  OrganizerEvent,
  PublicEvent,
} from '../types';

export const eventsApi = apiSlice.injectEndpoints({
  endpoints: (build) => ({
    publicEvents: build.query<Paged<PublicEvent>, ListParams & { from?: string; to?: string }>({
      query: (params) => ({ url: '/events', params }),
      providesTags: ['Event'],
    }),
    publicEvent: build.query<PublicEvent, string>({
      query: (id) => ({ url: `/events/${id}` }),
      transformResponse: (r: Envelope<PublicEvent>) => unwrap(r),
      providesTags: ['Event'],
    }),
    myEvents: build.query<Paged<OrganizerEvent>, ListParams>({
      query: (params) => ({ url: '/organizer/events', params }),
      providesTags: ['OrganizerEvent'],
    }),
    myEvent: build.query<OrganizerEvent, string>({
      query: (id) => ({ url: `/organizer/events/${id}` }),
      transformResponse: (r: Envelope<OrganizerEvent>) => unwrap(r),
      providesTags: ['OrganizerEvent'],
    }),
    createEvent: build.mutation<OrganizerEvent, EventInput>({
      query: (data) => ({ url: '/organizer/events', method: 'POST', data }),
      transformResponse: (r: Envelope<OrganizerEvent>) => unwrap(r),
      invalidatesTags: ['OrganizerEvent', 'Category', 'Stats'],
    }),
    updateEvent: build.mutation<OrganizerEvent, EventInput & { id: string }>({
      query: ({ id, ...data }) => ({ url: `/organizer/events/${id}`, method: 'PATCH', data }),
      transformResponse: (r: Envelope<OrganizerEvent>) => unwrap(r),
      invalidatesTags: ['OrganizerEvent', 'Category', 'Event', 'Stats'],
    }),
    publishEvent: build.mutation<OrganizerEvent, string>({
      query: (id) => ({ url: `/organizer/events/${id}/publish`, method: 'POST' }),
      transformResponse: (r: Envelope<OrganizerEvent>) => unwrap(r),
      invalidatesTags: ['OrganizerEvent', 'Category', 'Event', 'Stats'],
    }),
    cancelEvent: build.mutation<OrganizerEvent, string>({
      query: (id) => ({ url: `/organizer/events/${id}/cancel`, method: 'POST' }),
      transformResponse: (r: Envelope<OrganizerEvent>) => unwrap(r),
      invalidatesTags: ['OrganizerEvent', 'Category', 'Event', 'Stats', 'Order', 'Ticket'],
    }),
    deleteEvent: build.mutation<null, string>({
      query: (id) => ({ url: `/organizer/events/${id}`, method: 'DELETE' }),
      invalidatesTags: ['OrganizerEvent', 'Category', 'Stats'],
    }),
    eventStats: build.query<EventStats, string>({
      query: (id) => ({ url: `/organizer/events/${id}/stats` }),
      transformResponse: (r: Envelope<EventStats>) => unwrap(r),
      providesTags: ['Stats'],
    }),
    eventTickets: build.query<Paged<EventTicket>, ListParams & { id: string }>({
      query: ({ id, ...params }) => ({ url: `/organizer/events/${id}/tickets`, params }),
      providesTags: ['Ticket'],
    }),
  }),
});

export const {
  usePublicEventsQuery,
  usePublicEventQuery,
  useMyEventsQuery,
  useMyEventQuery,
  useCreateEventMutation,
  useUpdateEventMutation,
  usePublishEventMutation,
  useCancelEventMutation,
  useDeleteEventMutation,
  useEventStatsQuery,
  useEventTicketsQuery,
} = eventsApi;
