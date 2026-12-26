import type { ReactNode } from 'react';

import EmptyState from '@/components/empty/EmptyState';
import ErrorState from '@/components/empty/ErrorState';
import Pagination from '@/components/table/Pagination';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import type { Paged } from '@/types/api';

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  caption: string;
  columns: Column<T>[];
  query: {
    data?: Paged<T> | T[];
    error?: unknown;
    isLoading: boolean;
    isFetching: boolean;
    refetch: () => unknown;
  };
  empty: ReactNode;
  onPageChange?: (page: number) => void;
}

/** A table where it has room and labelled cards where it has not, with every state handled. */
export default function DataTable<T extends { id: string }>({
  caption,
  columns,
  query,
  empty,
  onPageChange,
}: DataTableProps<T>) {
  const { data, error, isLoading, isFetching, refetch } = query;
  const rows = Array.isArray(data) ? data : data?.data;

  if (isLoading) {
    return (
      <div className='space-y-3 surface p-4' role='status' aria-label='Loading'>
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className='h-10 w-full' />
        ))}
      </div>
    );
  }
  if (!rows) {
    return (
      <div className='surface'>
        <ErrorState error={error} onRetry={refetch} />
      </div>
    );
  }
  if (rows.length === 0) {
    return (
      <div className='surface'>
        {typeof empty === 'string' ? <EmptyState title={empty} /> : empty}
      </div>
    );
  }
  return (
    <div
      className={cn('@container transition-opacity', isFetching && 'opacity-70')}
      aria-busy={isFetching}
    >
      <div className='hidden overflow-hidden surface @min-[800px]:block'>
        <Table>
          <caption className='sr-only'>{caption}</caption>
          <TableHeader className='bg-muted/50 [&_th]:text-xs [&_th]:font-semibold [&_th]:text-muted-foreground'>
            <TableRow>
              {columns.map((col) => (
                <TableHead key={col.header} className={cn('px-4', col.className)}>
                  {col.header || <span className='sr-only'>Actions</span>}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                {columns.map((col) => (
                  <TableCell key={col.header} className={cn('px-4 py-3.5', col.className)}>
                    {col.cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul className='grid gap-3 @min-[600px]:grid-cols-2 @min-[800px]:hidden' aria-label={caption}>
        {rows.map((row) => (
          <li key={row.id} className='space-y-2 surface p-4 text-sm'>
            {columns.map((col, i) => (
              <div
                key={col.header}
                className={cn(
                  'flex min-w-0 items-center justify-between gap-3',
                  i === 0 && 'text-base font-semibold',
                )}
              >
                {i > 0 && col.header ? (
                  <span className='shrink-0 text-muted-foreground'>{col.header}</span>
                ) : null}
                <div className='min-w-0'>{col.cell(row)}</div>
              </div>
            ))}
          </li>
        ))}
      </ul>
      {data && !Array.isArray(data) && onPageChange ? (
        <Pagination meta={data.meta} onPageChange={onPageChange} />
      ) : null}
    </div>
  );
}
