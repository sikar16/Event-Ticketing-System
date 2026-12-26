import { apiSlice, unwrap } from '@/store/apiSlice';
import type { Envelope } from '@/types/api';

export type PaymentOutcome = 'success' | 'failed' | 'cancelled';

export interface TestPhone {
  phone: string;
  label: string;
  outcome: PaymentOutcome;
}

export interface AppConfig {
  payment_mode: 'simulated' | 'sandbox' | 'live';
  phone_required: boolean;
  /** Empty when payments are real. */
  test_phones: TestPhone[];
}

export const configApi = apiSlice.injectEndpoints({
  endpoints: (build) => ({
    appConfig: build.query<AppConfig, void>({
      query: () => ({ url: '/config' }),
      transformResponse: (r: Envelope<AppConfig>) => unwrap(r),
      keepUnusedDataFor: 3600,
    }),
  }),
});

export const { useAppConfigQuery } = configApi;
