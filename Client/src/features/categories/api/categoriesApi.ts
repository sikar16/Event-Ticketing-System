import { apiSlice, unwrap } from '@/store/apiSlice';
import type { Envelope } from '@/types/api';

export interface PublicCategory {
  id: string;
  name: string;
  icon: string;
  event_count: number;
}

export interface Category extends PublicCategory {
  /** Created by this organizer, so they may change it. */
  mine: boolean;
}

export interface CategoryInput {
  name: string;
  icon: string;
}

export const categoriesApi = apiSlice.injectEndpoints({
  endpoints: (build) => ({
    /** Only categories with something on sale. */
    publicCategories: build.query<PublicCategory[], void>({
      query: () => ({ url: '/categories' }),
      transformResponse: (r: Envelope<PublicCategory[]>) => unwrap(r),
      providesTags: ['Category'],
    }),
    categories: build.query<Category[], void>({
      query: () => ({ url: '/organizer/categories' }),
      transformResponse: (r: Envelope<Category[]>) => unwrap(r),
      providesTags: ['Category'],
    }),
    createCategory: build.mutation<unknown, CategoryInput>({
      query: (data) => ({ url: '/organizer/categories', method: 'POST', data }),
      invalidatesTags: ['Category'],
    }),
    updateCategory: build.mutation<unknown, CategoryInput & { id: string }>({
      query: ({ id, ...data }) => ({ url: `/organizer/categories/${id}`, method: 'PATCH', data }),
      invalidatesTags: ['Category', 'Event', 'OrganizerEvent', 'Ticket'],
    }),
    deleteCategory: build.mutation<null, string>({
      query: (id) => ({ url: `/organizer/categories/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Category'],
    }),
  }),
});

export const {
  usePublicCategoriesQuery,
  useCategoriesQuery,
  useCreateCategoryMutation,
  useUpdateCategoryMutation,
  useDeleteCategoryMutation,
} = categoriesApi;
