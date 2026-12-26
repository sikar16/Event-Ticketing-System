import { Receipt } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import EventArt from '@/components/art/EventArt';
import StatusBadge from '@/components/badge/StatusBadge';
import EmptyState from '@/components/empty/EmptyState';
import ErrorState from '@/components/empty/ErrorState';
import PageHeader from '@/components/layout/PageHeader';
import Pagination from '@/components/table/Pagination';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDateTime, formatPrice } from '@/lib/util/format';

import { useMyOrdersQuery } from '../api/ordersApi';
import OrderActions from '../components/OrderActions';

export default function MyOrdersPage() {
  const [page, setPage] = useState(1);
  const { data, error, refetch } = useMyOrdersQuery({ page }, { refetchOnMountOrArgChange: true });
  return (
    <div className='mx-auto max-w-2xl'>
      <PageHeader title='My orders' />
      {!data && error ? <ErrorState error={error} onRetry={refetch} /> : null}
      {!data && !error ? <Skeleton className='h-64 rounded-xl' /> : null}
      {data?.data.length === 0 ? (
        <EmptyState
          icon={<Receipt />}
          title='No orders yet'
          action={
            <Button asChild size='lg'>
              <Link to='/'>Browse events</Link>
            </Button>
          }
        />
      ) : null}
      {data && data.data.length > 0 ? (
        <>
          <ul className='space-y-3'>
            {data.data.map((order) => (
              <li key={order.id} className='surface flex overflow-hidden'>
                <EventArt
                  art={order.event_art}
                  seed={order.event_id}
                  view='vertical'
                  className='h-auto w-5 shrink-0 sm:w-20'
                />
                <div className='min-w-0 flex-1 space-y-3 p-4 sm:p-5'>
                  <div className='flex flex-wrap items-start justify-between gap-2'>
                    <div className='min-w-0'>
                      <Link
                        to={`/orders/${order.id}/status`}
                        className='font-display text-lg font-bold hover:text-primary hover:underline'
                      >
                        {order.event_title}
                      </Link>
                      <p className='text-sm text-muted-foreground'>
                        Ordered {formatDateTime(order.created_at)}
                      </p>
                    </div>
                    <StatusBadge status={order.status} />
                  </div>
                  <p className='text-sm'>
                    {order.quantity} {order.quantity === 1 ? 'ticket' : 'tickets'} ·{' '}
                    {formatPrice(order.total_cents, order.currency)}
                  </p>
                  <OrderActions order={order} />
                </div>
              </li>
            ))}
          </ul>
          <Pagination meta={data.meta} onPageChange={setPage} />
        </>
      ) : null}
    </div>
  );
}
