import type { ReactNode } from 'react';

import SearchInput from '@/components/forms/SearchInput';
import SelectMenu, { type Option } from '@/components/forms/SelectMenu';

interface FilterBarProps {
  search: string;
  onSearch: (value: string) => void;
  placeholder: string;
  children?: ReactNode;
}

/** Search box plus filters in one row; the caller debounces what it sends to the server. */
export default function FilterBar({ search, onSearch, placeholder, children }: FilterBarProps) {
  return (
    <div className='mb-4 flex flex-col gap-3 md:flex-row'>
      <SearchInput value={search} onChange={onSearch} placeholder={placeholder} />
      {children ? (
        <div className='flex gap-3 max-md:*:min-w-0 max-md:*:flex-1 md:contents'>{children}</div>
      ) : null}
    </div>
  );
}

interface FilterSelectProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Option[];
}

export function FilterSelect(props: FilterSelectProps) {
  return <SelectMenu {...props} className='md:w-52 md:shrink-0' />;
}
