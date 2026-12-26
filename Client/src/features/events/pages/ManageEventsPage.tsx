import { CalendarPlus, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import EmptyState from '@/components/empty/EmptyState';
import ErrorState from '@/components/empty/ErrorState';
import FilterBar, { FilterSelect } from '@/components/forms/FilterBar';
import PageHeader from '@/components/layout/PageHeader';
import Pagination from '@/components/table/Pagination';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useCategoriesQuery } from '@/features/categories/api/categoriesApi';
import { useListFilters } from '@/hooks/useListFilters';
import { cn } from '@/lib/utils';

import { useMyEventsQuery } from '../api/eventsApi';
import OrganizerEventCard from '../components/OrganizerEventCard';

const GRID = 'grid gap-5 sm:grid-cols-2 xl:grid-cols-3';

const NewEventButton = () => (
  <Button asChild size='lg'>
    <Link to='/dashboard/events/new'>
      <Plus aria-hidden /> New event
    </Link>
  </Button>
);

export default function ManageEventsPage() {
  const { search, status, params, setSearch, setStatus, setPage } = useListFilters();
  // The categories page links here with one chosen.
  const [searchParams] = useSearchParams();
  const [category, setCategory] = useState(searchParams.get('category') ?? '');
  const { data: categories } = useCategoriesQuery();
  const { data, error, isFetching, refetch } = useMyEventsQuery({
    ...params,
    category,
    page_size: 12,
  });
  const isFiltered = Boolean(params.q || status || category);

  return (
    <>
      <PageHeader
        title='Events'
        subtitle='Create events, publish them and follow sales.'
        actions={<NewEventButton />}
      />
      <FilterBar search={search} onSearch={setSearch} placeholder='Search by title or venue'>
        <FilterSelect
          label='Category'
          value={categories ? category : ''}
          onChange={(value) => {
            setCategory(value);
            setPage(1);
          }}
          options={[
            { value: '', label: 'All categories' },
            ...(categories ?? []).map((c) => ({ value: c.id, label: c.name })),
          ]}
        />
        <FilterSelect
          label='Status'
          value={status}
          onChange={setStatus}
          options={[
            { value: '', label: 'All statuses' },
            { value: 'draft', label: 'Draft' },
            { value: 'published', label: 'Published' },
            { value: 'cancelled', label: 'Cancelled' },
          ]}
        />
      </FilterBar>
      {!data && error ? <ErrorState error={error} onRetry={refetch} /> : null}
      {!data && !error ? (
        <div role='status' aria-label='Loading events' className={GRID}>
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className='h-72 rounded-[20px]' />
          ))}
        </div>
      ) : null}
      {data?.data.length === 0 ? (
        <div className='surface'>
          {isFiltered ? (
            <EmptyState title='No events match these filters.' />
          ) : (
            <EmptyState
              icon={<CalendarPlus />}
              title='Create your first event'
              description='Set a price and the number of tickets, then publish when you are ready.'
              action={<NewEventButton />}
            />
          )}
        </div>
      ) : null}
      {data && data.data.length > 0 ? (
        <div
          className={cn('transition-opacity', isFetching && 'opacity-70')}
          aria-busy={isFetching}
        >
          <ul aria-label='Your events' className={GRID}>
            {data.data.map((event) => (
              <li key={event.id}>
                <OrganizerEventCard event={event} />
              </li>
            ))}
          </ul>
          <Pagination meta={data.meta} onPageChange={setPage} />
        </div>
      ) : null}
    </>
  );
}
