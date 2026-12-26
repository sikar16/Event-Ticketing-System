import { cn } from '@/lib/utils';

/** Mentions the number only when it is low enough to matter. */
export default function Availability({ available }: { available: number }) {
  const text = available <= 0 ? 'Sold out' : available <= 20 ? `${available} left` : 'Available';
  return (
    <span
      className={cn(
        'text-sm font-semibold',
        available <= 0 ? 'text-destructive' : available <= 20 ? 'text-warning' : 'text-success',
      )}
    >
      {text}
    </span>
  );
}
