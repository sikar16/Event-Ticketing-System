import { CalendarClock, MapPin } from 'lucide-react';

import DateTile from '@/components/art/DateTile';
import EventArt from '@/components/art/EventArt';
import Perforation from '@/components/art/Perforation';
import CategoryPill from '@/features/categories/components/CategoryPill';
import { formatDateTime, formatPrice } from '@/lib/util/format';

import Availability from './Availability';

export interface EventCardProps {
  id: string;
  title: string;
  venue: string;
  /** Empty while the organizer has not chosen a time yet. */
  startsAt: string;
  priceCents: number;
  currency: string;
  art: string;
  available: number;
  categoryName: string | null;
  categoryIcon: string | null;
}

/** An event as visitors see it in the catalogue. Also the preview in the organizer's form. */
export default function EventCard(event: EventCardProps) {
  return (
    <div className='surface relative flex h-full flex-col overflow-hidden transition duration-300 group-hover/card:-translate-y-1 group-hover/card:shadow-xl'>
      <div className='relative p-2 pb-0'>
        <EventArt
          art={event.art}
          seed={event.id}
          transitionName={`art-${event.id}`}
          className='art-pan h-36 w-full rounded-[14px]'
        />
        <CategoryPill
          name={event.categoryName}
          icon={event.categoryIcon}
          className='absolute top-4 left-4 max-w-[calc(100%-2rem)] bg-card text-foreground shadow-sm'
        />
      </div>
      <div className='flex flex-1 gap-4 px-5 pt-5 pb-3'>
        {event.startsAt ? (
          <DateTile iso={event.startsAt} className='bg-secondary shadow-none' />
        ) : null}
        <div className='min-w-0 flex-1'>
          <h2 className='text-xl break-words group-hover/card:text-primary'>{event.title}</h2>
          <p className='mt-2 flex items-center gap-2 text-sm text-muted-foreground'>
            <CalendarClock className='size-4 shrink-0' aria-hidden />
            {event.startsAt ? formatDateTime(event.startsAt) : 'Date and time'}
          </p>
          <p className='mt-1 flex items-start gap-2 text-sm text-muted-foreground'>
            <MapPin className='mt-0.5 size-4 shrink-0' aria-hidden />
            <span className='min-w-0 break-words'>{event.venue}</span>
          </p>
        </div>
      </div>
      <Perforation />
      <div className='flex items-center justify-between px-5 pt-1 pb-4'>
        <span className='font-display text-lg font-bold'>
          {formatPrice(event.priceCents, event.currency)}
        </span>
        <Availability available={event.available} />
      </div>
    </div>
  );
}
