import { cn } from '@/lib/utils';

import CategoryIcon from './CategoryIcon';

interface CategoryPillProps {
  name: string | null;
  icon: string | null;
  className?: string;
}

/** The category of an event. Draws nothing when it has none. */
export default function CategoryPill({ name, icon, className }: CategoryPillProps) {
  if (!name) return null;
  return (
    <span
      className={cn(
        'inline-flex h-7 max-w-full items-center gap-1.5 rounded-full bg-secondary px-3 text-xs font-semibold text-secondary-foreground',
        className,
      )}
    >
      <CategoryIcon name={icon} className='size-3.5 shrink-0' />
      <span className='truncate'>{name}</span>
    </span>
  );
}
