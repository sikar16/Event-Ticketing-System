import StatusBadge from '@/components/badge/StatusBadge';
import FilterBar, { FilterSelect } from '@/components/forms/FilterBar';
import DataTable, { type Column } from '@/components/table/DataTable';
import { useListFilters } from '@/hooks/useListFilters';
import { formatDateTime } from '@/lib/util/format';

import { useEventTicketsQuery } from '../api/eventsApi';
import type { EventTicket } from '../types';

const COLUMNS: Column<EventTicket>[] = [
  { header: 'Holder', cell: (t) => t.holder_name },
  { header: 'Email', cell: (t) => <span className='break-all'>{t.holder_email}</span> },
  { header: 'Ticket', cell: (t) => <code className='text-xs'>{t.code}</code> },
  { header: 'Status', cell: (t) => <StatusBadge status={t.status} /> },
  {
    header: 'Checked in',
    cell: (t) =>
      t.checked_in_at ? `${formatDateTime(t.checked_in_at)} by ${t.checked_in_by ?? 'staff'}` : '–',
    className: 'whitespace-normal',
  },
];

export default function EventTicketsPanel({ eventId }: { eventId: string }) {
  const { search, status, params, setSearch, setStatus, setPage } = useListFilters();
  const query = useEventTicketsQuery({ id: eventId, ...params });
  return (
    <>
      <FilterBar search={search} onSearch={setSearch} placeholder='Search by name, email or code'>
        <FilterSelect
          label='Check-in status'
          value={status}
          onChange={setStatus}
          options={[
            { value: '', label: 'All tickets' },
            { value: 'valid', label: 'Not checked in' },
            { value: 'used', label: 'Checked in' },
            { value: 'void', label: 'Void' },
          ]}
        />
      </FilterBar>
      <DataTable
        caption='Tickets for this event'
        columns={COLUMNS}
        query={query}
        onPageChange={setPage}
        empty={params.q || status ? 'No tickets match these filters.' : 'No tickets sold yet.'}
      />
    </>
  );
}
