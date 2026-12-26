import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { z } from 'zod';

import SubmitButton from '@/components/button/SubmitButton';
import ErrorState from '@/components/empty/ErrorState';
import FormProvider from '@/components/forms/FormProvider';
import RHFTextField from '@/components/forms/RHFTextField';
import PageHeader from '@/components/layout/PageHeader';
import { Skeleton } from '@/components/ui/skeleton';
import { MAX_PER_PERSON } from '@/constant/limits';
import { phoneField } from '@/features/auth/schemas/authSchemas';
import { usePublicEventQuery } from '@/features/events/api/eventsApi';
import type { PublicEvent } from '@/features/events/types';
import { applyFieldErrors, toApiError } from '@/lib/apiError';
import { formatMoney } from '@/lib/util/format';
import { useAppSelector } from '@/store/hooks';
import type { ApiError } from '@/types/api';

import { useAppConfigQuery } from '../api/configApi';
import { useCreateOrderMutation } from '../api/ordersApi';
import OrderSummary from '../components/OrderSummary';
import TestPhoneNote from '../components/TestPhoneNote';
import { paymentTarget } from '../utils';

export default function CheckoutPage() {
  const { eventId = '' } = useParams();
  const [params] = useSearchParams();
  const asked = Math.trunc(Number(params.get('qty'))) || 1;
  const quantity = Math.min(Math.max(asked, 1), MAX_PER_PERSON);
  const { data: event, error, refetch } = usePublicEventQuery(eventId);

  if (!event && error) return <ErrorState error={error} onRetry={refetch} />;
  return (
    <div className='mx-auto max-w-4xl'>
      <PageHeader title='Checkout' />
      {event ? (
        <CheckoutForm event={event} quantity={quantity} />
      ) : (
        <Skeleton className='h-80 rounded-xl' />
      )}
    </div>
  );
}

function CheckoutForm({ event, quantity }: { event: PublicEvent; quantity: number }) {
  const navigate = useNavigate();
  const phone = useAppSelector((s) => s.auth.user?.phone) ?? '';
  const [createOrder] = useCreateOrderMutation();
  const [failure, setFailure] = useState<ApiError | null>(null);
  // Repeating a request after a lost connection reuses this key, so it cannot order twice.
  const [key, setKey] = useState(() => newKey());
  const isFree = event.price_cents === 0;
  const { data: config } = useAppConfigQuery();
  const phoneRequired = !isFree && (config?.phone_required ?? false);
  const methods = useForm({
    resolver: zodResolver(
      z.object({
        phone: phoneField.refine(
          (v) => !phoneRequired || v !== '',
          'Enter the number you will pay with.',
        ),
      }),
    ),
    defaultValues: { phone },
  });

  const onSubmit = methods.handleSubmit(async (values) => {
    setFailure(null);
    const { data: order, error } = await createOrder({
      eventId: event.id,
      quantity,
      phone: values.phone,
      idempotencyKey: key,
    });
    if (!order) {
      const apiError = toApiError(error);
      // The server answered, so this attempt is over and the next one is a new order.
      if (apiError.status > 0) setKey(newKey());
      if (!applyFieldErrors(error, methods)) setFailure(apiError);
      return;
    }
    const target = order.status === 'pending' ? paymentTarget(order) : null;
    if (target && 'url' in target) {
      window.location.assign(target.url);
      await new Promise(() => {}); // keep the button busy until the browser leaves
      return;
    }
    if (target && 'path' in target) {
      await navigate(target.path, { replace: true });
    } else {
      await navigate(`/orders/${order.id}/status`, { replace: true });
    }
  });

  return (
    <div className='grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]'>
      <div className='lg:order-last'>
        <OrderSummary
          eventId={event.id}
          art={event.art}
          title={event.title}
          startsAt={event.starts_at}
          quantity={quantity}
          unitPriceCents={event.price_cents}
          currency={event.currency}
        />
      </div>
      <div className='surface p-5 sm:p-6'>
        <FormProvider methods={methods} onSubmit={onSubmit}>
          <div className='space-y-5'>
            {isFree ? (
              <p className='text-sm text-muted-foreground'>
                This event is free. Your tickets are ready as soon as you confirm.
              </p>
            ) : (
              <RHFTextField
                name='phone'
                label='Mobile number for payment'
                isRequired={phoneRequired}
                type='tel'
                leftIcon='phone'
                autoComplete='tel'
                placeholder='0911 234 567'
              />
            )}
            {!isFree && config && config.test_phones.length > 0 ? (
              <TestPhoneNote phones={config.test_phones} />
            ) : null}
            {failure ? (
              <div
                role='alert'
                className='rounded-lg bg-destructive/5 p-3 text-sm text-destructive'
              >
                <p>{failure.message}</p>
                {['SOLD_OUT', 'TICKET_LIMIT_REACHED', 'SALES_CLOSED'].includes(failure.code) ? (
                  <Link to={`/events/${event.id}`} className='font-semibold underline'>
                    Back to the event
                  </Link>
                ) : null}
              </div>
            ) : null}
            <SubmitButton
              isLoading={methods.formState.isSubmitting}
              className='h-12 w-full text-base'
            >
              {isFree
                ? 'Get my tickets'
                : `Pay ${formatMoney(event.price_cents * quantity, event.currency)}`}
            </SubmitButton>
          </div>
        </FormProvider>
      </div>
    </div>
  );
}

/** randomUUID needs HTTPS or localhost; a phone on the local network may have neither. */
function newKey(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
}
