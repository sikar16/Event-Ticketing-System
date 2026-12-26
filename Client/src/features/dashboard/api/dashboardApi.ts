import { apiSlice, unwrap } from '@/store/apiSlice';
import type { Envelope } from '@/types/api';

interface Overview {
  published_events: number;
  total_events: number;
  sold: number;
  checked_in: number;
  revenue_cents: number;
}

export const dashboardApi = apiSlice.injectEndpoints({
  endpoints: (build) => ({
    overview: build.query<Overview, void>({
      query: () => ({ url: '/organizer/overview' }),
      transformResponse: (r: Envelope<Overview>) => unwrap(r),
      providesTags: ['Stats'],
    }),
  }),
});

export const { useOverviewQuery } = dashboardApi;
