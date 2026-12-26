import { ArrowRight, CalendarClock, MapPin, ScanLine } from 'lucide-react';
import { Link } from 'react-router';

import EventArt from '@/components/art/EventArt';
import { Button } from '@/components/ui/button';
import type { OrganizerEvent } from '@/features/events/types';
import { formatEventTime, timeUntil } from '@/lib/util/format';

/** The organizer's soonest event, with what they need on the day. */
export default function NextEvent({ event }: { event: OrganizerEvent }) {
  const percent = Math.floor((event.sold_count / event.capacity) * 100);
  return (
    <section className='mb-4 overflow-hidden rounded-[20px] bg-ink text-white'>
      <div className='flex flex-col gap-6 p-6 sm:p-8 lg:flex-row lg:items-end lg:justify-between'>
        <div className='min-w-0'>
          <p className='text-sm font-semibold text-marigold'>
            Next event · {timeUntil(event.starts_at)}
          </p>
          <h2 className='mt-2 text-3xl break-words sm:text-4xl'>{event.title}</h2>
          <div className='mt-3 flex flex-col gap-1.5 text-sm text-white/75 sm:flex-row sm:flex-wrap sm:gap-x-5'>
            <p className='flex items-center gap-2'>
              <CalendarClock className='size-4 shrink-0' aria-hidden />
              {formatEventTime(event.starts_at, event.ends_at)}
            </p>
            <p className='flex items-center gap-2'>
              <MapPin className='size-4 shrink-0' aria-hidden />
              {event.venue}
            </p>
          </div>
          <div className='mt-6 flex flex-wrap gap-2'>
            <Button asChild size='lg'>
              <Link to={`/dashboard/events/${event.id}`}>
                Open event <ArrowRight aria-hidden />
              </Link>
            </Button>
            <Button asChild size='lg' className='bg-white/10 text-white hover:bg-white/20'>
              <Link to='/dashboard/verify'>
                <ScanLine aria-hidden /> Verify tickets
              </Link>
            </Button>
          </div>
        </div>
        <div className='shrink-0 lg:w-56'>
          <p className='font-display text-5xl font-bold tabular-nums'>{percent}%</p>
          <p className='mt-1 text-sm text-white/75'>
            {event.sold_count} of {event.capacity} tickets sold
          </p>
          <div className='mt-3 h-2 overflow-hidden rounded-full bg-white/15' aria-hidden>
            <div className='h-full rounded-full bg-marigold' style={{ width: `${percent}%` }} />
          </div>
        </div>
      </div>
      <EventArt art={event.art} seed={event.id} className='h-14 w-full' />
    </section>
  );
}
