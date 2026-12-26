import { dayOf, monthOf } from '@/lib/util/format';
import { cn } from '@/lib/utils';

export default function DateTile({ iso, className }: { iso: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-14 shrink-0 flex-col items-center justify-center rounded-lg bg-card text-foreground shadow-md',
        className,
      )}
    >
      <span className='text-xs font-semibold text-primary'>{monthOf(iso)}</span>
      <span className='font-display text-2xl leading-none font-bold'>{dayOf(iso)}</span>
    </span>
  );
}
