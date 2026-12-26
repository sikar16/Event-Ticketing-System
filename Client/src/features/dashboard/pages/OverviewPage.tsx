import {
  Banknote,
  CalendarDays,
  CalendarPlus,
  ChevronRight,
  ScanLine,
  Ticket,
  UserCheck,
  UsersRound,
} from 'lucide-react';
import { Link } from 'react-router';

import StatusBadge from '@/components/badge/StatusBadge';
import EmptyState from '@/components/empty/EmptyState';
import ErrorState from '@/components/empty/ErrorState';
import PageHeader from '@/components/layout/PageHeader';
import ProgressBar from '@/components/layout/ProgressBar';
import StatCard from '@/components/layout/StatCard';
import { Button } from '@/components/ui/button';
import { useMyEventsQuery } from '@/features/events/api/eventsApi';
import { hasEnded, type OrganizerEvent } from '@/features/events/types';
import { useSalesQuery } from '@/features/orders/api/ordersApi';
import { formatDateTime, formatMoney, formatPrice, initials } from '@/lib/util/format';
import { useAppSelector } from '@/store/hooks';

import { useOverviewQuery } from '../api/dashboardApi';
import NextEvent from '../components/NextEvent';

const POLL = { pollingInterval: 30_000 };

export default function OverviewPage() {
  const name = useAppSelector((s) => s.auth.user?.name);
  const { data: totals, error, refetch } = useOverviewQuery(undefined, POLL);
  const upcoming = useUpcoming();
  if (!totals && error) return <ErrorState error={error} onRetry={refetch} />;
  if (totals?.total_events === 0) {
    return (
      <>
        <PageHeader title='Overview' subtitle={`Welcome, ${name}.`} />
        <div className='surface'>
          <EmptyState
            icon={<CalendarPlus />}
            title='Create your first event'
            description='Sales and check-ins will show up here once it is published.'
            action={
              <Button asChild size='lg'>
                <Link to='/dashboard/events/new'>New event</Link>
              </Button>
            }
          />
        </div>
      </>
    );
  }
  return (
    <>
      <PageHeader title='Overview' subtitle={`Welcome back, ${name}.`} />
      {upcoming?.[0] ? <NextEvent event={upcoming[0]} /> : null}
      <div className='mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4'>
        <StatCard icon={Ticket} label='Tickets sold' value={totals?.sold} />
        <StatCard
          icon={Banknote}
          label='Revenue'
          value={totals && formatMoney(totals.revenue_cents)}
        />
        <StatCard icon={UserCheck} label='Checked in' value={totals?.checked_in} />
        <StatCard icon={CalendarDays} label='Live events' value={totals?.published_events} />
      </div>
      <div className='grid grid-cols-1 gap-4 lg:grid-cols-[3fr_2fr]'>
        <RecentOrders />
        <div className='space-y-4'>
          <UpcomingEvents events={upcoming?.slice(1, 4)} />
          <Shortcuts />
        </div>
      </div>
    </>
  );
}

function RecentOrders() {
  const { data } = useSalesQuery({ page_size: 6 }, POLL);
  return (
    <section className='surface p-5'>
      <div className='mb-2 flex items-center justify-between'>
        <h2 className='text-base'>Recent orders</h2>
        <Link to='/dashboard/orders' className='text-sm font-medium text-primary hover:underline'>
          View all
        </Link>
      </div>
      {data?.data.length === 0 ? (
        <p className='py-8 text-center text-sm text-muted-foreground'>No orders yet.</p>
      ) : (
        <ul className='divide-y'>
          {data?.data.map((order) => (
            <li key={order.id} className='flex items-center gap-3 py-3 text-sm'>
              <span
                className='flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-primary'
                aria-hidden
              >
                {initials(order.buyer_name)}
              </span>
              <span className='min-w-0 flex-1'>
                <span className='block truncate font-medium'>{order.buyer_name}</span>
                <span className='block truncate text-muted-foreground'>
                  {order.quantity} × {order.event_title}
                </span>
              </span>
              <span className='flex shrink-0 flex-col items-end gap-1'>
                <span>{formatPrice(order.total_cents, order.currency)}</span>
                <StatusBadge status={order.status} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Published events that are not over, soonest first. */
function useUpcoming(): OrganizerEvent[] | undefined {
  const { data } = useMyEventsQuery({ status: 'published', page_size: 100 }, POLL);
  return data?.data.filter((e) => !hasEnded(e)).reverse();
}

function UpcomingEvents({ events }: { events?: OrganizerEvent[] }) {
  return (
    <section className='surface p-5'>
      <h2 className='mb-3 text-base'>Coming up</h2>
      {events?.length === 0 ? (
        <p className='text-sm text-muted-foreground'>Nothing else is published yet.</p>
      ) : null}
      <ul className='space-y-4'>
        {events?.map((event) => (
          <li key={event.id} className='space-y-1.5 text-sm'>
            <Link
              to={`/dashboard/events/${event.id}`}
              className='font-semibold text-primary hover:underline'
            >
              {event.title}
            </Link>
            <p className='text-muted-foreground'>{formatDateTime(event.starts_at)}</p>
            <ProgressBar
              value={event.sold_count}
              max={event.capacity}
              label={`Tickets sold for ${event.title}`}
            />
            <p className='text-xs text-muted-foreground'>
              {event.sold_count} of {event.capacity} sold
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

const SHORTCUTS = [
  { to: '/dashboard/events/new', label: 'Create an event', icon: CalendarPlus },
  { to: '/dashboard/verify', label: 'Verify a ticket', icon: ScanLine },
  { to: '/dashboard/staff', label: 'Manage door staff', icon: UsersRound },
];

function Shortcuts() {
  return (
    <nav aria-label='Shortcuts' className='divide-y surface px-5 py-2'>
      {SHORTCUTS.map(({ to, label, icon: Icon }) => (
        <Link key={to} to={to} className='flex min-h-12 items-center gap-3 text-sm font-medium'>
          <Icon className='size-4 text-primary' aria-hidden />
          <span className='flex-1'>{label}</span>
          <ChevronRight className='size-4 text-muted-foreground' aria-hidden />
        </Link>
      ))}
    </nav>
  );
}
