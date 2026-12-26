import { readSaved, saveTickets } from '@/lib/savedSession';
import { apiSlice, unwrap } from '@/store/apiSlice';
import type { RootState } from '@/store/app';
import type { ApiError, Envelope } from '@/types/api';

export interface Ticket {
  id: string;
  code: string;
  status: 'valid' | 'used' | 'void';
  checked_in_at: string | null;
  holder_name: string;
  event_id: string;
  event_title: string;
  event_art: string;
  category_id: string | null;
  category_name: string | null;
  category_icon: string | null;
  venue: string;
  starts_at: string;
  ends_at: string;
}

/** Without the server, the tickets saved on this device. */
const savedTickets = ({ status }: ApiError) =>
  status === 0 || status >= 500 ? readSaved()?.tickets : undefined;

export const ticketsApi = apiSlice.injectEndpoints({
  endpoints: (build) => ({
    myTickets: build.query<Ticket[], void>({
      queryFn: async (_arg, { getState }, _options, baseQuery) => {
        const { data, error } = await baseQuery({ url: '/tickets' });
        if (error) {
          const saved = savedTickets(error);
          return saved ? { data: saved } : { error };
        }
        const tickets = unwrap(data as Envelope<Ticket[]>);
        const { user } = (getState() as RootState).auth;
        if (user) saveTickets(user.id, tickets);
        return { data: tickets };
      },
      providesTags: ['Ticket'],
    }),
    ticket: build.query<Ticket, string>({
      queryFn: async (id, _api, _options, baseQuery) => {
        const { data, error } = await baseQuery({ url: `/tickets/${id}` });
        if (!error) return { data: unwrap(data as Envelope<Ticket>) };
        const saved = savedTickets(error)?.find((t) => t.id === id);
        return saved ? { data: saved } : { error };
      },
      providesTags: ['Ticket'],
    }),
  }),
});

export const { useMyTicketsQuery, useTicketQuery } = ticketsApi;
