import { useState } from 'react';

import { useDebounce } from '@/hooks/useDebounce';

/** Search, one status filter and the page. Changing a filter goes back to page 1. */
export function useListFilters() {
  const [search, setSearchText] = useState('');
  const [status, setStatusValue] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounce(search, 300);
  return {
    search,
    status,
    params: { q, status, page },
    setPage,
    setSearch: (value: string) => {
      setSearchText(value);
      setPage(1);
    },
    setStatus: (value: string) => {
      setStatusValue(value);
      setPage(1);
    },
  };
}
