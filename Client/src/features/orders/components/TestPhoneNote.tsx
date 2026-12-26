import { Info } from 'lucide-react';

import type { TestPhone } from '../api/configApi';
import OutcomeBadge from './OutcomeBadge';

/** Tells the buyer which of AfroPay's prepared numbers to type for each result. */
export default function TestPhoneNote({ phones }: { phones: TestPhone[] }) {
  return (
    <aside
      aria-label='Test payment numbers'
      className='rounded-lg border-l-4 border-marigold bg-marigold/10 p-4 text-sm'
    >
      <p className='flex gap-2'>
        <Info className='mt-0.5 size-4 shrink-0' aria-hidden />
        <span>
          <strong className='font-semibold'>Test payment, no money is taken.</strong> The number you
          type above decides the result:
        </span>
      </p>
      <ul className='mt-3 space-y-2 pl-6'>
        {phones.map((p) => (
          <li key={p.phone} className='flex items-center justify-between gap-3'>
            <span className='font-mono text-base select-all'>{p.phone}</span>
            <OutcomeBadge outcome={p.outcome} />
          </li>
        ))}
      </ul>
    </aside>
  );
}
