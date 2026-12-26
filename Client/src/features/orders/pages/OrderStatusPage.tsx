import { CircleCheck, CircleX, Clock, LoaderCircle, Undo2 } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';

import EventArt from '@/components/art/EventArt';
import Perforation from '@/components/art/Perforation';
import EmptyState from '@/components/empty/EmptyState';
import ErrorState from '@/components/empty/ErrorState';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { apiSlice } from '@/store/apiSlice';
import { useAppDispatch } from '@/store/hooks';

import { useAppConfigQuery } from '../api/configApi';
import { useOrderQuery } from '../api/ordersApi';
import OrderActions from '../components/OrderActions';
import type { Order } from '../types';

const POLL_EVERY = 2_000;
const POLL_FOR = 60_000;

/** Every payment ends here. A gateway's answer can arrive after the buyer does, so it polls. */
export default function OrderStatusPage() {
  const { id = '' } = useParams();
  const dispatch = useAppDispatch();
  const [waiting, setWaiting] = useState(true);
  const [settled, setSettled] = useState(false);
  const {
    data: order,
    error,
    refetch,
  } = useOrderQuery(id, {
    refetchOnMountOrArgChange: true,
    pollingInterval: waiting && !settled ? POLL_EVERY : 0,
  });
  const { data: config } = useAppConfigQuery();
  const status = order?.status;
  if (!settled && status && status !== 'pending') setSettled(true);

  useEffect(() => {
    const timer = setTimeout(() => setWaiting(false), POLL_FOR);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!status || status === 'pending') return;
    dispatch(apiSlice.util.invalidateTags(['Ticket', 'Event']));
  }, [status, dispatch]);
  useEffect(() => {
    document.title = 'Your order · GatePass';
  }, []);

  if (!order && error) return <ErrorState error={error} onRetry={refetch} />;
  if (!order) return <Skeleton className='mx-auto h-80 max-w-lg rounded-xl' />;
  const view = describe(order, waiting, config?.payment_mode === 'sandbox');
  return (
    <div className='surface relative mx-auto max-w-lg overflow-hidden' role='status'>
      <EventArt art={order.event_art} seed={order.event_id} className='h-24 w-full' />
      <EmptyState {...view} className='py-10' />
      <Perforation />
      <p className='px-4 pt-1 pb-5 text-center text-xs break-all text-muted-foreground'>
        Order reference
        <code className='mt-1 block'>{order.reference}</code>
      </p>
    </div>
  );
}

function describe(order: Order, waiting: boolean, isSandbox: boolean) {
  const tickets = order.quantity === 1 ? 'ticket' : 'tickets';
  const again = (label: string): ReactNode => (
    <Button asChild size='lg'>
      <Link to={`/events/${order.event_id}`}>{label}</Link>
    </Button>
  );
  switch (order.status) {
    case 'paid':
      return {
        icon: <CircleCheck className='text-success' />,
        title: 'You are going!',
        description: `Your ${order.quantity} ${tickets} for ${order.event_title} are ready.`,
        action: (
          <Button asChild size='lg'>
            <Link to='/my/tickets'>View my tickets</Link>
          </Button>
        ),
      };
    case 'pending':
      return {
        icon: waiting ? <LoaderCircle className='animate-spin' /> : <Clock />,
        title: waiting ? 'Confirming your payment' : 'Still waiting for the payment',
        description: waiting
          ? 'This usually takes a few seconds. You can leave this page open.'
          : isSandbox
            ? 'The AfroPay sandbox has not confirmed this yet. It can only reach the app on a public address, set as PUBLIC_API_URL.'
            : 'If you paid, your tickets will appear as soon as the payment service confirms it.',
        action: <OrderActions order={order} />,
      };
    case 'failed':
      return {
        icon: <CircleX className='text-destructive' />,
        title: 'The payment did not go through',
        description: 'You were not charged and the seats were released.',
        action: again('Try again'),
      };
    case 'cancelled':
      return {
        icon: <CircleX className='text-destructive' />,
        title: 'This order was cancelled',
        description: 'The seats were released.',
        action: again('Back to the event'),
      };
    case 'expired':
      return {
        icon: <Clock />,
        title: 'The hold on your seats ran out',
        description: 'The payment was not finished in time, so the seats were released.',
        action: again('Start again'),
      };
    case 'refund_required':
      return {
        icon: <Undo2 className='text-warning' />,
        title: 'You are due a refund',
        description:
          'You paid, but these tickets cannot be used: the event was cancelled, or it filled up before the payment arrived. Contact the organizer with the reference below.',
      };
  }
}
