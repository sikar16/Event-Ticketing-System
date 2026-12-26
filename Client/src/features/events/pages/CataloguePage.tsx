import { CalendarSearch } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import EmptyState from '@/components/empty/EmptyState';
import ErrorState from '@/components/empty/ErrorState';
import Pagination from '@/components/table/Pagination';
import { Skeleton } from '@/components/ui/skeleton';
import { usePublicCategoriesQuery } from '@/features/categories/api/categoriesApi';
import CategoryFilter from '@/features/categories/components/CategoryFilter';
import Hero from '@/features/landing/components/Hero';
import HowItWorks from '@/features/landing/components/HowItWorks';
import OrganizerBanner from '@/features/landing/components/OrganizerBanner';
import { useDebounce } from '@/hooks/useDebounce';
import { cn } from '@/lib/utils';
import { useAppSelector } from '@/store/hooks';

import { eventsApi, usePublicEventsQuery } from '../api/eventsApi';
import EventCard from '../components/EventCard';

const WHEN = [
  { value: '', label: 'Any date' },
  { value: 'week', label: 'Next 7 days' },
  { value: 'month', label: 'Next 30 days' },
];

const PERIODS: Record<string, number> = { week: 7, month: 30 };

/** The end of the chosen period, rounded to the hour so the request stays cacheable. */
function periodEnd(when: string): string | undefined {
  const days = PERIODS[when];
  if (!days) return undefined;
  const end = new Date(Date.now() + days * 86_400_000);
  end.setMinutes(0, 0, 0);
  return end.toISOString();
}

export default function CataloguePage() {
  // Filters live in the URL, so a filtered list can be shared and survives "back".
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const q = useDebounce(search, 300);
  const when = params.get('when') ?? '';
  const category = params.get('category') ?? '';
  const page = Number(params.get('page')) || 1;

  const listRef = useRef<HTMLHeadingElement>(null);
  const showEvents = () => listRef.current?.scrollIntoView({ behavior: 'smooth' });
  const prefetch = eventsApi.usePrefetch('publicEvent');

  const update = (key: string, value: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        if (key !== 'page') next.delete('page');
        return next;
      },
      { replace: key === 'q', preventScrollReset: true },
    );

  useEffect(() => {
    if (q !== (params.get('q') ?? '')) update('q', q);
    // Only typing should change the URL here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const user = useAppSelector((state) => state.auth.user);
  const { data: categories } = usePublicCategoriesQuery();
  const { data, error, refetch } = usePublicEventsQuery({
    q,
    page,
    page_size: 12,
    category,
    to: periodEnd(when),
  });

  return (
    <>
      <Hero search={search} onSearch={setSearch} onSubmit={showEvents} isCompact={user !== null} />
      <h2
        id='events'
        ref={listRef}
        className='scroll-mt-24 pt-14 pb-6 text-3xl sm:pt-20 sm:pb-8 sm:text-5xl'
      >
        {q ? `Events for “${q}”` : 'Coming up'}
      </h2>
      <div className='mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between'>
        {categories && categories.length > 0 ? (
          <CategoryFilter
            allLabel='All events'
            categories={categories.map((c) => ({ ...c, count: c.event_count }))}
            value={category}
            onChange={(id) => update('category', id)}
          />
        ) : null}
        <div
          role='group'
          aria-label='When'
          className='flex w-full shrink-0 rounded-xl bg-muted p-1 sm:w-fit'
        >
          {WHEN.map((option) => (
            <button
              key={option.value}
              type='button'
              aria-pressed={when === option.value}
              onClick={() => update('when', option.value)}
              className={cn(
                'h-10 flex-1 rounded-lg px-3 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground sm:px-4',
                when === option.value && 'bg-card text-foreground shadow-sm',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      {!data && error ? <ErrorState error={error} onRetry={refetch} /> : null}
      {!data && !error ? (
        <div
          role='status'
          aria-label='Loading events'
          className='grid gap-5 sm:grid-cols-2 lg:grid-cols-3'
        >
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className='h-80 rounded-[20px]' />
          ))}
        </div>
      ) : null}
      {data?.data.length === 0 ? (
        <EmptyState
          icon={<CalendarSearch />}
          title='No events found'
          description={
            q || when || category
              ? 'Try another search, category or date.'
              : 'There are no upcoming events right now.'
          }
        />
      ) : null}
      {data && data.data.length > 0 ? (
        <>
          <ul className='grid gap-5 sm:grid-cols-2 lg:grid-cols-3'>
            {data.data.map((event) => (
              <li key={event.id} className='reveal'>
                <Link
                  to={`/events/${event.id}`}
                  // With the event already loaded, its artwork can glide into the next page.
                  viewTransition
                  onPointerEnter={() => prefetch(event.id)}
                  onFocus={() => prefetch(event.id)}
                  className='group/card block h-full rounded-[20px]'
                >
                  <EventCard
                    id={event.id}
                    title={event.title}
                    venue={event.venue}
                    startsAt={event.starts_at}
                    priceCents={event.price_cents}
                    currency={event.currency}
                    art={event.art}
                    available={event.available}
                    categoryName={event.category_name}
                    categoryIcon={event.category_icon}
                  />
                </Link>
              </li>
            ))}
          </ul>
          <Pagination
            meta={data.meta}
            onPageChange={(p) => {
              update('page', String(p));
              showEvents();
            }}
          />
        </>
      ) : null}
      <div className={cn(user && 'max-sm:hidden')}>
        <HowItWorks />
      </div>
      {user ? null : <OrganizerBanner />}
    </>
  );
}
