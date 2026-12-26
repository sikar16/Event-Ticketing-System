import EventArt from '@/components/art/EventArt';
import Perforation from '@/components/art/Perforation';
import { formatDateTime, formatPrice } from '@/lib/util/format';

interface OrderSummaryProps {
  eventId: string;
  art: string;
  title: string;
  startsAt: string;
  quantity: number;
  unitPriceCents: number;
  currency: string;
}

/** What is being bought, drawn as a ticket stub. */
export default function OrderSummary(props: OrderSummaryProps) {
  const { eventId, art, title, startsAt, quantity, unitPriceCents, currency } = props;
  return (
    <section aria-label='Your order' className='surface relative overflow-hidden text-sm'>
      <EventArt art={art} seed={eventId} className='h-20 w-full lg:h-28' />
      <div className='px-5 pt-4 pb-2'>
        <h2 className='text-xl break-words'>{title}</h2>
        <p className='mt-1 text-muted-foreground'>{formatDateTime(startsAt)} EAT</p>
      </div>
      <Perforation />
      <dl className='space-y-2 px-5 pt-2 pb-5'>
        <div className='flex justify-between'>
          <dt className='text-muted-foreground'>
            {quantity} × {formatPrice(unitPriceCents, currency)}
          </dt>
          <dd className='tabular-nums'>{formatPrice(unitPriceCents * quantity, currency)}</dd>
        </div>
        <div className='flex items-baseline justify-between font-semibold'>
          <dt>Total</dt>
          <dd className='font-display text-2xl font-bold'>
            {formatPrice(unitPriceCents * quantity, currency)}
          </dd>
        </div>
      </dl>
    </section>
  );
}
