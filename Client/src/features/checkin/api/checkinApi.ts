import { apiSlice, unwrap } from '@/store/apiSlice';
import type { Envelope } from '@/types/api';

export type CheckinCode =
  'VALID' | 'ALREADY_VERIFIED' | 'NOT_FOUND' | 'UNPAID' | 'INVALID_INPUT' | 'WRONG_EVENT' | 'VOID';

export interface CheckinResult {
  valid: boolean;
  code: CheckinCode;
  message: string;
  ticket_number: string;
  ticket: {
    guest_name: string;
    event_title: string;
    verified_at: string | null;
    verified_by: { name: string } | null;
  } | null;
}

export interface DoorEvent {
  id: string;
  title: string;
  venue: string;
  starts_at: string;
  ends_at: string;
}

export interface RecentCheckin {
  id: string;
  ticket_number: string;
  code: CheckinCode;
  guest_name: string | null;
  staff_name: string;
  created_at: string;
}

export const checkinApi = apiSlice.injectEndpoints({
  endpoints: (build) => ({
    doorEvents: build.query<DoorEvent[], void>({
      query: () => ({ url: '/staff/events' }),
      transformResponse: (r: Envelope<DoorEvent[]>) => unwrap(r),
      providesTags: ['OrganizerEvent', 'Staff'],
    }),
    verifyTicket: build.mutation<CheckinResult, { eventId: string; ticketNumber: string }>({
      query: ({ eventId, ticketNumber }) => ({
        url: '/checkin',
        method: 'POST',
        data: { event_id: eventId, ticket_number: ticketNumber },
      }),
      transformResponse: (r: Envelope<CheckinResult>) => unwrap(r),
      invalidatesTags: ['Checkin', 'Stats', 'Ticket', 'OrganizerEvent'],
    }),
    doorSummary: build.query<{ sold: number; checked_in: number }, string>({
      query: (id) => ({ url: `/checkin/events/${id}/summary` }),
      transformResponse: (r: Envelope<{ sold: number; checked_in: number }>) => unwrap(r),
      providesTags: ['Checkin'],
    }),
    recentCheckins: build.query<RecentCheckin[], string>({
      query: (id) => ({ url: `/checkin/events/${id}/recent` }),
      transformResponse: (r: Envelope<RecentCheckin[]>) => unwrap(r),
      providesTags: ['Checkin'],
    }),
  }),
});

export const {
  useDoorEventsQuery,
  useVerifyTicketMutation,
  useDoorSummaryQuery,
  useRecentCheckinsQuery,
} = checkinApi;
