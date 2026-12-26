import { Search, X } from 'lucide-react';
import { useRef } from 'react';

import { formControlInputClassName } from '@/components/forms/form-field-parts';

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className?: string;
}

export default function SearchInput({ value, onChange, placeholder, className }: SearchInputProps) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className='relative w-full'>
      <Search
        className='pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-muted-foreground'
        aria-hidden
      />
      <input
        ref={ref}
        type='search'
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={formControlInputClassName({
          className: ['px-11 sm:px-11', className].join(' '),
        })}
      />
      {value ? (
        <button
          type='button'
          aria-label='Clear search'
          onClick={() => {
            onChange('');
            ref.current?.focus();
          }}
          className='absolute top-1/2 right-0.5 flex size-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground'
        >
          <X className='size-4' aria-hidden />
        </button>
      ) : null}
    </div>
  );
}
