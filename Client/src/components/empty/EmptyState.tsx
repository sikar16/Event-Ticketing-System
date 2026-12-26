import { Inbox } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export default function EmptyState({
  title,
  description,
  icon,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn('flex flex-col items-center justify-center px-4 py-14 text-center', className)}
    >
      <div
        className='mb-4 flex size-14 items-center justify-center rounded-2xl bg-secondary text-primary [&_svg]:size-6'
        aria-hidden
      >
        {icon ?? <Inbox />}
      </div>
      <h2 className='text-lg'>{title}</h2>
      {description ? (
        <p className='mt-1 max-w-md text-sm text-muted-foreground'>{description}</p>
      ) : null}
      {action ? <div className='mt-5'>{action}</div> : null}
    </div>
  );
}
