import { CalendarClock, MapPin } from 'lucide-react';
import { Link } from 'react-router';

import EventArt from '@/components/art/EventArt';
import StatusBadge from '@/components/badge/StatusBadge';
import ProgressBar from '@/components/layout/ProgressBar';
import CategoryPill from '@/features/categories/components/CategoryPill';
import { formatDateTime, formatPrice } from '@/lib/util/format';

import { displayStatus, type OrganizerEvent } from '../types';

export default function OrganizerEventCard({ event }: { event: OrganizerEvent }) {
  return (
    <article className='group surface relative flex h-full flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-xl'>
      <div className='relative p-2 pb-0'>
        <EventArt art={event.art} seed={event.id} className='h-24 w-full rounded-[14px]' />
        <StatusBadge
          status={displayStatus(event)}
          className='absolute top-4 right-4 border-transparent bg-card shadow-sm'
        />
      </div>
      <div className='flex flex-1 flex-col p-5 pt-4'>
        <CategoryPill
          name={event.category_name}
          icon={event.category_icon}
          className='mb-2 w-fit'
        />
        <h2 className='text-lg break-words group-hover:text-primary'>
          {/* The link covers the whole card. */}
          <Link to={`/dashboard/events/${event.id}`} className='after:absolute after:inset-0'>
            {event.title}
          </Link>
        </h2>
        <p className='mt-2 flex items-center gap-2 text-sm text-muted-foreground'>
          <CalendarClock className='size-4 shrink-0' aria-hidden />
          {formatDateTime(event.starts_at)}
        </p>
        <p className='mt-1 mb-4 flex items-start gap-2 text-sm text-muted-foreground'>
          <MapPin className='mt-0.5 size-4 shrink-0' aria-hidden />
          <span className='min-w-0 break-words'>{event.venue}</span>
        </p>
        <div className='mt-auto space-y-2'>
          <div className='flex items-baseline justify-between text-sm'>
            <span className='tabular-nums'>
              <strong className='font-semibold'>{event.sold_count}</strong>
              <span className='text-muted-foreground'> of {event.capacity} sold</span>
            </span>
            <span className='font-semibold'>{formatPrice(event.price_cents, event.currency)}</span>
          </div>
          <ProgressBar
            value={event.sold_count}
            max={event.capacity}
            label={`Tickets sold for ${event.title}`}
          />
        </div>
      </div>
    </article>
  );
}
