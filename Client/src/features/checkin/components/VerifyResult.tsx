import { CircleCheck, CircleX, TriangleAlert } from 'lucide-react';

import { formatTime } from '@/lib/util/format';
import { cn } from '@/lib/utils';

import type { CheckinCode, CheckinResult } from '../api/checkinApi';

const TITLES: Record<CheckinCode, string> = {
  VALID: 'Let them in',
  ALREADY_VERIFIED: 'Already used',
  NOT_FOUND: 'Ticket not found',
  UNPAID: 'Not paid',
  INVALID_INPUT: 'No ticket number',
  WRONG_EVENT: 'Wrong event',
  VOID: 'Ticket is void',
};

/** Colour, icon, words and sound all say the same thing; none is needed on its own. */
export default function VerifyResult({ result }: { result: CheckinResult }) {
  const isDuplicate = result.code === 'ALREADY_VERIFIED';
  const Icon = result.valid ? CircleCheck : isDuplicate ? TriangleAlert : CircleX;
  return (
    <div
      className={cn(
        'rounded-2xl px-6 py-8 text-center text-white',
        result.valid ? 'bg-success' : isDuplicate ? 'bg-warning' : 'bg-destructive',
      )}
    >
      <Icon className='mx-auto size-16' aria-hidden />
      <p className='mt-2 font-display text-4xl font-bold'>{TITLES[result.code]}</p>
      {result.ticket ? (
        <p className='mt-1 text-2xl font-semibold'>{result.ticket.guest_name}</p>
      ) : null}
      <p className='mt-2 text-base'>
        {result.valid && result.ticket?.verified_at
          ? `Checked in at ${formatTime(result.ticket.verified_at)}`
          : result.message}
      </p>
      <p className='mt-2 font-mono text-sm break-all'>{result.ticket_number}</p>
    </div>
  );
}
