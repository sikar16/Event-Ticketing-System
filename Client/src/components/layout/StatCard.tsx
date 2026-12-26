import type { LucideIcon } from 'lucide-react';

import { Skeleton } from '@/components/ui/skeleton';

interface StatCardProps {
  label: string;
  value?: string | number;
  hint?: string;
  icon: LucideIcon;
}

export default function StatCard({ label, value, hint, icon: Icon }: StatCardProps) {
  return (
    <div className='surface p-4 sm:p-5'>
      <div className='flex items-center justify-between gap-2 text-sm text-muted-foreground'>
        {label}
        <span className='flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary'>
          <Icon className='size-[18px]' aria-hidden />
        </span>
      </div>
      {value === undefined ? (
        <Skeleton className='mt-2 h-8 w-24' />
      ) : (
        <p className='mt-1 font-display text-xl font-bold tracking-tight break-words sm:text-3xl'>
          {typeof value === 'number' ? value.toLocaleString('en-US') : value}
        </p>
      )}
      {hint ? <p className='mt-1 text-xs text-muted-foreground'>{hint}</p> : null}
    </div>
  );
}
