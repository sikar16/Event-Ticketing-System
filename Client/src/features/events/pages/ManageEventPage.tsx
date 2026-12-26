import { Banknote, Link2, Pencil, ScanLine, Ticket, UserCheck, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';

import EventArt from '@/components/art/EventArt';
import StatusBadge from '@/components/badge/StatusBadge';
import SubmitButton from '@/components/button/SubmitButton';
import ConfirmDialog from '@/components/dialog/ConfirmDialog';
import ErrorState from '@/components/empty/ErrorState';
import PageHeader from '@/components/layout/PageHeader';
import ProgressBar from '@/components/layout/ProgressBar';
import StatCard from '@/components/layout/StatCard';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import CategoryPill from '@/features/categories/components/CategoryPill';
import SalesTable from '@/features/orders/components/SalesTable';
import { getErrorMessage } from '@/lib/apiError';
import { formatEventTime, formatMoney, formatPrice } from '@/lib/util/format';

import {
  useCancelEventMutation,
  useDeleteEventMutation,
  useEventStatsQuery,
  useMyEventQuery,
  usePublishEventMutation,
} from '../api/eventsApi';
import EventStaffPanel from '../components/EventStaffPanel';
import EventTicketsPanel from '../components/EventTicketsPanel';
import SalesByDay from '../components/SalesByDay';
import { displayStatus, type OrganizerEvent } from '../types';

export default function ManageEventPage() {
  const { id = '' } = useParams();
  const { data: event, error, refetch } = useMyEventQuery(id);
  if (!event && error) return <ErrorState error={error} onRetry={refetch} />;
  if (!event) return <Skeleton className='h-96' />;
  return (
    <>
      <PageHeader
        media={
          <EventArt
            art={event.art}
            seed={event.id}
            view='motif'
            className='size-16 shrink-0 rounded-xl'
          />
        }
        title={event.title}
        badge={
          <>
            <StatusBadge status={displayStatus(event)} />
            <CategoryPill name={event.category_name} icon={event.category_icon} className='h-6' />
          </>
        }
        subtitle={`${formatEventTime(event.starts_at, event.ends_at)} · ${event.venue} · ${formatPrice(event.price_cents, event.currency)}`}
        actions={<Actions event={event} />}
      />
      <Tabs defaultValue='summary'>
        <TabsList className='mb-4 w-full justify-start overflow-x-auto sm:w-fit'>
          <TabsTrigger value='summary'>Summary</TabsTrigger>
          <TabsTrigger value='tickets'>Attendees</TabsTrigger>
          <TabsTrigger value='orders'>Orders</TabsTrigger>
          <TabsTrigger value='staff'>Door staff</TabsTrigger>
        </TabsList>
        <TabsContent value='summary'>
          <Summary event={event} />
        </TabsContent>
        <TabsContent value='tickets'>
          <EventTicketsPanel eventId={id} />
        </TabsContent>
        <TabsContent value='orders'>
          <SalesTable eventId={id} />
        </TabsContent>
        <TabsContent value='staff'>
          <section className='max-w-2xl surface p-5'>
            <EventStaffPanel eventId={id} />
          </section>
        </TabsContent>
      </Tabs>
    </>
  );
}

function Summary({ event }: { event: OrganizerEvent }) {
  // Sales and check-ins move while the organizer watches.
  const { data: stats, error, refetch } = useEventStatsQuery(event.id, { pollingInterval: 15_000 });
  if (!stats && error) return <ErrorState error={error} onRetry={refetch} />;
  return (
    <div className='space-y-4'>
      <div className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
        <StatCard
          icon={Ticket}
          label='Tickets sold'
          value={stats?.sold}
          hint={`of ${event.capacity}${stats?.reserved ? `, ${stats.reserved} being paid` : ''}`}
        />
        <StatCard icon={Users} label='Still available' value={stats?.available} />
        <StatCard icon={UserCheck} label='Checked in' value={stats?.checked_in} />
        <StatCard
          icon={Banknote}
          label='Revenue'
          value={stats && formatMoney(stats.revenue_cents, event.currency)}
        />
      </div>
      {stats ? (
        <div className='grid gap-4 lg:grid-cols-[2fr_1fr]'>
          <section className='surface p-5'>
            <h2 className='mb-2 text-base'>Tickets sold per day</h2>
            <SalesByDay days={stats.sales_by_day} />
          </section>
          <section className='space-y-5 surface p-5'>
            <div className='space-y-2'>
              <h2 className='text-base'>At the door</h2>
              <p className='text-sm text-muted-foreground'>
                {stats.checked_in} of {stats.sold} ticket holders are in.
              </p>
              <ProgressBar value={stats.checked_in} max={stats.sold} label='Checked in' />
            </div>
            <div>
              <h2 className='mb-2 text-base'>Orders</h2>
              {stats.orders.length === 0 ? (
                <p className='text-sm text-muted-foreground'>No orders yet.</p>
              ) : (
                <ul className='space-y-2 text-sm'>
                  {stats.orders.map((o) => (
                    <li key={o.status} className='flex items-center justify-between'>
                      <StatusBadge status={o.status} />
                      <span className='tabular-nums'>{o.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      ) : (
        <Skeleton className='h-64' />
      )}
    </div>
  );
}

function Actions({ event }: { event: OrganizerEvent }) {
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState<'cancel' | 'delete' | null>(null);
  const [publish, publishing] = usePublishEventMutation();
  const [cancel, cancelling] = useCancelEventMutation();
  const [remove, removing] = useDeleteEventMutation();

  const run = async (action: () => Promise<unknown>, done: string) => {
    try {
      await action();
      setConfirm(null);
      toast.success(done);
      return true;
    } catch (error) {
      toast.error(getErrorMessage(error));
      return false;
    }
  };
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/events/${event.id}`);
      toast.success('Link copied.');
    } catch {
      toast.error('Your browser did not allow copying.');
    }
  };
  const status = displayStatus(event);
  if (status === 'cancelled') return null;

  return (
    <>
      {status === 'published' ? (
        <>
          <Button asChild size='lg'>
            <Link to={`/dashboard/verify?event=${event.id}`}>
              <ScanLine aria-hidden /> Verify tickets
            </Link>
          </Button>
          <Button size='lg' variant='outline' onClick={copyLink}>
            <Link2 aria-hidden /> Copy link
          </Button>
        </>
      ) : null}
      {status === 'draft' ? (
        <SubmitButton
          type='button'
          isLoading={publishing.isLoading}
          onClick={() => run(() => publish(event.id).unwrap(), 'Your event is live.')}
        >
          Publish
        </SubmitButton>
      ) : null}
      {status !== 'ended' ? (
        <>
          <Button asChild size='lg' variant='outline'>
            <Link to={`/dashboard/events/${event.id}/edit`}>
              <Pencil aria-hidden /> Edit
            </Link>
          </Button>
          <Button
            size='lg'
            variant='destructive'
            onClick={() => setConfirm(status === 'draft' ? 'delete' : 'cancel')}
          >
            {status === 'draft' ? 'Delete' : 'Cancel event'}
          </Button>
        </>
      ) : null}
      <ConfirmDialog
        open={confirm === 'cancel'}
        onOpenChange={(open) => setConfirm(open ? 'cancel' : null)}
        title={`Cancel “${event.title}”?`}
        description={`Sales stop, all unused tickets become void and paid orders are marked for a refund (${event.sold_count} tickets sold). This cannot be undone.`}
        confirmLabel='Cancel the event'
        cancelLabel='Keep it'
        destructive
        isLoading={cancelling.isLoading}
        onConfirm={() => run(() => cancel(event.id).unwrap(), 'The event is cancelled.')}
      />
      <ConfirmDialog
        open={confirm === 'delete'}
        onOpenChange={(open) => setConfirm(open ? 'delete' : null)}
        title='Delete this draft?'
        description='This cannot be undone.'
        confirmLabel='Delete draft'
        destructive
        isLoading={removing.isLoading}
        onConfirm={async () => {
          if (await run(() => remove(event.id).unwrap(), 'Draft deleted.')) {
            await navigate('/dashboard/events');
          }
        }}
      />
    </>
  );
}
