import { CircleCheck, CircleDashed, CircleX } from 'lucide-react';

import { cn } from '@/lib/utils';

import type { PaymentOutcome } from '../api/configApi';

const LOOK = {
  success: { icon: CircleCheck, label: 'Success', tone: 'bg-success/10 text-success' },
  failed: { icon: CircleX, label: 'Failed', tone: 'bg-destructive/10 text-destructive' },
  cancelled: { icon: CircleDashed, label: 'Canceled', tone: 'bg-muted text-foreground' },
};

export default function OutcomeBadge({ outcome }: { outcome: PaymentOutcome }) {
  const { icon: Icon, label, tone } = LOOK[outcome];
  return (
    <span
      className={cn(
        'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold',
        tone,
      )}
    >
      <Icon className='size-3.5' aria-hidden />
      {label}
    </span>
  );
}
