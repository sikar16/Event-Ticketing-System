import { apiSlice, unwrap } from '@/store/apiSlice';
import type { Envelope } from '@/types/api';

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  is_active: boolean;
  event_count: number;
}

interface StaffUpdate {
  id: string;
  name?: string;
  phone?: string;
  is_active?: boolean;
  password?: string;
}

export const staffApi = apiSlice.injectEndpoints({
  endpoints: (build) => ({
    staff: build.query<StaffMember[], void>({
      query: () => ({ url: '/organizer/staff' }),
      transformResponse: (r: Envelope<StaffMember[]>) => unwrap(r),
      providesTags: ['Staff'],
    }),
    createStaff: build.mutation<
      unknown,
      { name: string; email: string; phone: string; password: string }
    >({
      query: (data) => ({ url: '/organizer/staff', method: 'POST', data }),
      invalidatesTags: ['Staff'],
    }),
    updateStaff: build.mutation<unknown, StaffUpdate>({
      query: ({ id, ...data }) => ({ url: `/organizer/staff/${id}`, method: 'PATCH', data }),
      invalidatesTags: ['Staff'],
    }),
    eventStaff: build.query<StaffMember[], string>({
      query: (eventId) => ({ url: `/organizer/events/${eventId}/staff` }),
      transformResponse: (r: Envelope<StaffMember[]>) => unwrap(r),
      providesTags: ['Staff'],
    }),
    setEventStaff: build.mutation<unknown, { eventId: string; userIds: string[] }>({
      query: ({ eventId, userIds }) => ({
        url: `/organizer/events/${eventId}/staff`,
        method: 'PUT',
        data: { user_ids: userIds },
      }),
      invalidatesTags: ['Staff'],
    }),
  }),
});

export const {
  useStaffQuery,
  useCreateStaffMutation,
  useUpdateStaffMutation,
  useEventStaffQuery,
  useSetEventStaffMutation,
} = staffApi;
