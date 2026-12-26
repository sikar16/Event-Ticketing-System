import { cn } from '@/lib/utils';

type Tone = 'success' | 'warning' | 'danger' | 'primary' | 'neutral';

const TONES: Record<Tone, string> = {
  success: 'border-success/25 bg-success/10 text-success',
  warning: 'border-warning/25 bg-warning/10 text-warning',
  danger: 'border-destructive/25 bg-destructive/5 text-destructive',
  primary: 'border-primary/25 bg-primary/5 text-primary',
  neutral: 'border-border bg-muted text-muted-foreground',
};

/** One place for the wording and colour of every state in the app. */
const STATES: Record<string, [Tone, string]> = {
  // events
  draft: ['neutral', 'Draft'],
  published: ['success', 'Published'],
  ended: ['neutral', 'Ended'],
  // orders
  pending: ['warning', 'Waiting for payment'],
  paid: ['success', 'Paid'],
  failed: ['danger', 'Payment failed'],
  cancelled: ['danger', 'Cancelled'],
  expired: ['neutral', 'Expired'],
  refund_required: ['warning', 'Refund due'],
  // tickets
  valid: ['success', 'Valid'],
  used: ['neutral', 'Checked in'],
  void: ['danger', 'Void'],
  // staff
  active: ['success', 'Active'],
  inactive: ['neutral', 'Deactivated'],
  // check-in results
  VALID: ['success', 'Admitted'],
  ALREADY_VERIFIED: ['warning', 'Duplicate'],
  NOT_FOUND: ['danger', 'Not found'],
  UNPAID: ['danger', 'Unpaid'],
  WRONG_EVENT: ['danger', 'Other event'],
  VOID: ['danger', 'Void'],
};

export default function StatusBadge({ status, className }: { status: string; className?: string }) {
  const [tone, label] = STATES[status] ?? ['neutral', status];
  return (
    <span
      className={cn(
        'inline-flex h-6 w-fit shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold whitespace-nowrap',
        TONES[tone],
        className,
      )}
    >
      <span className='size-1.5 rounded-full bg-current' aria-hidden />
      {label}
    </span>
  );
}
