import { FlaskConical } from 'lucide-react';

import { useAppConfigQuery } from '../api/configApi';

/** Tells every visitor that payments are not real. */
export default function TestModeBar() {
  const { data: config } = useAppConfigQuery();
  if (!config || config.test_phones.length === 0) return null;
  return (
    <div className='bg-marigold text-ink'>
      <p className='mx-auto flex max-w-6xl items-center gap-2 px-4 py-2 sm:py-2.5 text-sm'>
        <FlaskConical className='size-4 shrink-0' aria-hidden />
        <span>
          <strong className='font-semibold'>Test mode.</strong>{' '}
          {config.payment_mode === 'sandbox' ? 'AfroPay sandbox' : 'No real payments'}.
          <span className='max-sm:hidden'> Checkout lists the phone numbers to try.</span>
        </span>
      </p>
    </div>
  );
}
