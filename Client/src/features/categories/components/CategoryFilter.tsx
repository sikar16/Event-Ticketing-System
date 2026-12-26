import { type ReactNode, useEffect, useRef } from 'react';

import { cn } from '@/lib/utils';

import CategoryIcon from './CategoryIcon';

export interface CategoryOption {
  id: string;
  name: string;
  icon: string | null;
  count: number;
}

interface CategoryFilterProps {
  /** What everything together is called, such as "All events". */
  allLabel: string;
  categories: CategoryOption[];
  /** A category id, or empty for all. */
  value: string;
  onChange: (id: string) => void;
}

/** Chips in one row that scrolls sideways on phones. */
export default function CategoryFilter(props: CategoryFilterProps) {
  const { allLabel, categories, value, onChange } = props;
  const row = useRef<HTMLDivElement>(null);

  // Coming back to a filtered page on a phone, the chosen chip may be off to the side.
  useEffect(() => {
    const chosen = row.current?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (!row.current || !chosen) return;
    row.current.scrollLeft = chosen.offsetLeft - (row.current.clientWidth - chosen.offsetWidth) / 2;
  }, []);

  return (
    <div
      ref={row}
      role='group'
      aria-label='Category'
      className='no-scrollbar relative -mx-4 flex gap-2 overflow-x-auto px-4 py-1 lg:-mx-1 lg:flex-wrap lg:px-1'
    >
      <Chip isOn={!value} onClick={() => onChange('')}>
        {allLabel}
      </Chip>
      {categories.map((c) => (
        <Chip key={c.id} isOn={value === c.id} onClick={() => onChange(c.id)}>
          <CategoryIcon name={c.icon} />
          {c.name}
          <span className='text-xs opacity-65'>{c.count}</span>
        </Chip>
      ))}
    </div>
  );
}

interface ChipProps {
  isOn: boolean;
  onClick: () => void;
  children: ReactNode;
}

function Chip({ isOn, onClick, children }: ChipProps) {
  return (
    <button
      type='button'
      aria-pressed={isOn}
      onClick={onClick}
      className={cn(
        'flex h-11 shrink-0 items-center gap-2 rounded-full border bg-card px-4 text-sm font-medium whitespace-nowrap transition-colors hover:border-ring',
        isOn && 'border-ink bg-ink text-white hover:border-ink',
      )}
    >
      {children}
    </button>
  );
}
