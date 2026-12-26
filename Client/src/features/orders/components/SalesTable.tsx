import StatusBadge from '@/components/badge/StatusBadge';
import FilterBar, { FilterSelect } from '@/components/forms/FilterBar';
import DataTable, { type Column } from '@/components/table/DataTable';
import { useListFilters } from '@/hooks/useListFilters';
import { formatDateTime, formatPrice } from '@/lib/util/format';

import { useSalesQuery } from '../api/ordersApi';
import type { Sale } from '../types';

const BUYER: Column<Sale> = {
  header: 'Buyer',
  cell: (o) => (
    <span className='block min-w-0'>
      <span className='block font-medium'>{o.buyer_name}</span>
      <span className='block text-xs font-normal break-all text-muted-foreground'>
        {o.buyer_email}
      </span>
    </span>
  ),
};
const EVENT: Column<Sale> = {
  header: 'Event',
  cell: (o) => o.event_title,
  className: 'whitespace-normal',
};
const REST: Column<Sale>[] = [
  { header: 'Tickets', cell: (o) => o.quantity },
  { header: 'Total', cell: (o) => formatPrice(o.total_cents, o.currency) },
  { header: 'Status', cell: (o) => <StatusBadge status={o.status} /> },
  { header: 'Ordered', cell: (o) => formatDateTime(o.created_at) },
];

/** All orders of the organizer, or only those of one event. */
export default function SalesTable({ eventId }: { eventId?: string }) {
  const { search, status, params, setSearch, setStatus, setPage } = useListFilters();
  const query = useSalesQuery(
    { event_id: eventId, ...params },
    { refetchOnMountOrArgChange: true },
  );
  return (
    <>
      <FilterBar
        search={search}
        onSearch={setSearch}
        placeholder={
          eventId ? 'Search by buyer or reference' : 'Search by buyer, event or reference'
        }
      >
        <FilterSelect
          label='Order status'
          value={status}
          onChange={setStatus}
          options={[
            { value: '', label: 'All statuses' },
            { value: 'paid', label: 'Paid' },
            { value: 'pending', label: 'Waiting for payment' },
            { value: 'failed', label: 'Payment failed' },
            { value: 'cancelled', label: 'Cancelled' },
            { value: 'expired', label: 'Expired' },
            { value: 'refund_required', label: 'Refund due' },
          ]}
        />
      </FilterBar>
      <DataTable
        caption='Orders'
        columns={eventId ? [BUYER, ...REST] : [BUYER, EVENT, ...REST]}
        query={query}
        onPageChange={setPage}
        empty={params.q || status ? 'No orders match these filters.' : 'No orders yet.'}
      />
    </>
  );
}
