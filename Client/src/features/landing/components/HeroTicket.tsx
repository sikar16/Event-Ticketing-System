import { ArrowRight, CalendarClock, MapPin } from 'lucide-react';
import { Link } from 'react-router';

import EventArt from '@/components/art/EventArt';
import Perforation from '@/components/art/Perforation';
import CategoryPill from '@/features/categories/components/CategoryPill';
import type { PublicEvent } from '@/features/events/types';
import { formatDateTime, formatPrice, timeUntil } from '@/lib/util/format';

/** An upcoming event as a ticket lying on the cloth. */
export default function HeroTicket({ event }: { event: PublicEvent }) {
  return (
    <Link
      to={`/events/${event.id}`}
      className='group/ticket block w-full max-w-sm -rotate-3 rounded-3xl text-foreground transition-transform duration-500 ease-out hover:rotate-0 focus-visible:rotate-0'
    >
      <article className='relative overflow-hidden rounded-3xl bg-card shadow-2xl shadow-black/50'>
        <EventArt art={event.art} seed={event.id} className='art-pan h-24 w-full sm:h-28' />
        <div className='p-6 pb-4'>
          <div className='flex min-h-7 items-center justify-between gap-3'>
            <span className='text-sm font-semibold text-primary'>{timeUntil(event.starts_at)}</span>
            <CategoryPill name={event.category_name} icon={event.category_icon} />
          </div>
          <h2 className='mt-3 line-clamp-2 text-3xl break-words'>{event.title}</h2>
          <p className='mt-4 flex items-center gap-2 text-sm text-muted-foreground'>
            <CalendarClock className='size-4 shrink-0' aria-hidden />
            {formatDateTime(event.starts_at)}
          </p>
          <p className='mt-1.5 flex items-center gap-2 text-sm text-muted-foreground'>
            <MapPin className='size-4 shrink-0' aria-hidden />
            <span className='truncate'>{event.venue}</span>
          </p>
        </div>
        <Perforation className='[&>span]:border-0 [&>span]:bg-ink [&>span:first-child]:border-t-2 [&>span:first-child]:bg-transparent' />
        <div className='flex items-center justify-between p-6 pt-3'>
          <span className='font-display text-2xl font-bold'>
            {formatPrice(event.price_cents, event.currency)}
          </span>
          <span className='flex h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white'>
            {event.available > 0 ? 'Get tickets' : 'See event'}
            <ArrowRight
              className='size-4 transition-transform group-hover/ticket:translate-x-1'
              aria-hidden
            />
          </span>
        </div>
      </article>
    </Link>
  );
}
