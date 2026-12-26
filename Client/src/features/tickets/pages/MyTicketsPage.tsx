import { ChevronRight, Ticket as TicketIcon } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';

import DateTile from '@/components/art/DateTile';
import EventArt from '@/components/art/EventArt';
import StatusBadge from '@/components/badge/StatusBadge';
import EmptyState from '@/components/empty/EmptyState';
import ErrorState from '@/components/empty/ErrorState';
import PageHeader from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import CategoryFilter from '@/features/categories/components/CategoryFilter';
import { hasEnded } from '@/features/events/types';
import { formatDateTime } from '@/lib/util/format';

import { type Ticket, useMyTicketsQuery } from '../api/ticketsApi';
import { ticketCategories } from '../utils/ticketCategories';

export default function MyTicketsPage() {
  const { data, error, refetch } = useMyTicketsQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  // In the URL, so "back" from a ticket returns to the same list.
  const [params, setParams] = useSearchParams();
  const categories = ticketCategories(data ?? []);
  const category = categories.find((c) => c.id === params.get('category'))?.id ?? '';
  const shown = data?.filter((t) => !category || t.category_id === category) ?? [];
  const upcoming = shown.filter((t) => !hasEnded(t));
  const past = shown.filter(hasEnded).reverse();
  return (
    <div className='mx-auto max-w-2xl'>
      <PageHeader title='My tickets' subtitle='Open a ticket to show its QR code at the door.' />
      {!data && error ? <ErrorState error={error} onRetry={refetch} /> : null}
      {!data && !error ? <Skeleton className='h-64 rounded-xl' /> : null}
      {data?.length === 0 ? (
        <EmptyState
          icon={<TicketIcon />}
          title='No tickets yet'
          description='Tickets appear here as soon as your payment is confirmed.'
          action={
            <Button asChild size='lg'>
              <Link to='/'>Browse events</Link>
            </Button>
          }
        />
      ) : null}
      {categories.length > 0 ? (
        <div className='mb-6'>
          <CategoryFilter
            allLabel='All tickets'
            categories={categories}
            value={category}
            onChange={(id) =>
              setParams(id ? { category: id } : {}, { replace: true, preventScrollReset: true })
            }
          />
        </div>
      ) : null}
      <TicketGroup title='Upcoming' tickets={upcoming} />
      <TicketGroup title='Past' tickets={past} />
    </div>
  );
}

function TicketGroup({ title, tickets }: { title: string; tickets: Ticket[] }) {
  if (tickets.length === 0) return null;
  return (
    <section className='mb-8'>
      <h2 className='mb-3 text-lg'>{title}</h2>
      <ul className='space-y-3'>
        {tickets.map((t) => (
          <li key={t.id}>
            <Link
              to={`/my/tickets/${t.id}`}
              className='surface flex items-stretch overflow-hidden transition duration-200 hover:-translate-y-0.5 hover:shadow-lg'
            >
              <span className='relative flex w-20 shrink-0 items-center justify-center sm:w-28'>
                <EventArt
                  art={t.event_art}
                  seed={t.event_id}
                  view='vertical'
                  className='absolute inset-0 size-full'
                />
                <DateTile iso={t.starts_at} className='relative' />
              </span>
              <span className='flex min-w-0 flex-1 flex-col items-start gap-2 p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5'>
                <span className='min-w-0 flex-1'>
                  <span className='block font-display text-lg leading-tight font-bold'>
                    {t.event_title}
                  </span>
                  <span className='mt-1 block text-sm text-muted-foreground'>
                    {formatDateTime(t.starts_at)} · {t.venue}
                  </span>
                  <code className='text-xs text-muted-foreground'>{t.code}</code>
                </span>
                <StatusBadge status={t.status} />
              </span>
              <ChevronRight
                className='mr-3 size-5 shrink-0 self-center text-muted-foreground'
                aria-hidden
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
