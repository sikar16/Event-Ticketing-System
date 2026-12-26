import { CalendarClock, MapPin, Minus, Plus, UserRound } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import DateTile from '@/components/art/DateTile';
import EventArt from '@/components/art/EventArt';
import ErrorState from '@/components/empty/ErrorState';
import PageHeader from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { MAX_PER_PERSON } from '@/constant/limits';
import CategoryPill from '@/features/categories/components/CategoryPill';
import { formatEventTime, formatMoney, formatPrice } from '@/lib/util/format';
import { useAppSelector } from '@/store/hooks';

import { usePublicEventQuery } from '../api/eventsApi';
import Availability from '../components/Availability';
import { hasEnded, type PublicEvent } from '../types';

export default function EventPage() {
  const { id = '' } = useParams();
  const {
    data: event,
    error,
    refetch,
  } = usePublicEventQuery(id, {
    refetchOnMountOrArgChange: true,
    pollingInterval: 30_000,
    skipPollingIfUnfocused: true,
  });
  if (!event && error) return <ErrorState error={error} onRetry={refetch} />;
  if (!event) return <Skeleton className='h-96' />;
  return (
    <div className='grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]'>
      <article className='surface overflow-hidden'>
        <div className='relative'>
          <EventArt
            art={event.art}
            seed={event.id}
            transitionName={`art-${event.id}`}
            className='h-40 w-full sm:h-64'
          />
          <DateTile iso={event.starts_at} className='absolute -bottom-6 left-5 size-16 sm:left-8' />
        </div>
        <div className='p-5 pt-12 sm:p-8 sm:pt-14 sm:[&_h1]:text-4xl'>
          {event.category_id ? (
            <Link
              to={`/?category=${event.category_id}#events`}
              className='mb-3 inline-block rounded-full'
            >
              <CategoryPill name={event.category_name} icon={event.category_icon} />
            </Link>
          ) : null}
          <PageHeader title={event.title} />
          <dl className='grid gap-3 text-sm sm:grid-cols-2'>
            <Fact icon={CalendarClock} label='When'>
              {formatEventTime(event.starts_at, event.ends_at)}
            </Fact>
            <Fact icon={MapPin} label='Where'>
              {event.venue}
            </Fact>
            <Fact icon={UserRound} label='Organizer'>
              {event.organizer}
            </Fact>
          </dl>
          {event.description ? (
            <p className='mt-6 border-t pt-6 leading-7 break-words whitespace-pre-line'>
              {event.description}
            </p>
          ) : null}
        </div>
      </article>
      <PurchasePanel event={event} />
    </div>
  );
}

function PurchasePanel({ event }: { event: PublicEvent }) {
  const user = useAppSelector((s) => s.auth.user);
  const navigate = useNavigate();
  const [wanted, setWanted] = useState(1);
  const max = Math.min(MAX_PER_PERSON, event.available);
  const quantity = Math.min(wanted, max);

  const closed = hasEnded(event)
    ? 'This event has ended.'
    : event.available <= 0
      ? 'This event is sold out. Seats can come back if someone does not finish paying.'
      : user && user.role !== 'attendee'
        ? 'Log in with an attendee account to buy tickets.'
        : null;

  return (
    <aside
      aria-label='Buy tickets'
      className='sticky bottom-(--bottom-nav,0px) z-10 -mx-4 self-start border-t bg-card p-4 sm:mx-0 sm:rounded-[20px] sm:border sm:p-6 sm:shadow-lg sm:shadow-ink/5 lg:top-24 lg:bottom-auto'
    >
      <div className='flex items-baseline justify-between'>
        <p className='font-display text-2xl font-bold'>
          {formatPrice(event.price_cents, event.currency)}
        </p>
        <Availability available={event.available} />
      </div>
      {closed ? (
        <p className='mt-3 rounded-lg bg-muted p-3 text-sm'>{closed}</p>
      ) : (
        <>
          <div className='my-4 flex items-center justify-between'>
            <span id='quantity-label' className='text-sm font-medium'>
              Tickets
            </span>
            <div className='flex items-center gap-2' role='group' aria-labelledby='quantity-label'>
              <Button
                variant='outline'
                className='size-11'
                aria-label='One ticket fewer'
                disabled={quantity <= 1}
                onClick={() => setWanted(quantity - 1)}
              >
                <Minus aria-hidden />
              </Button>
              <output className='w-8 text-center text-lg font-semibold tabular-nums'>
                {quantity}
              </output>
              <Button
                variant='outline'
                className='size-11'
                aria-label='One more ticket'
                disabled={quantity >= max}
                onClick={() => setWanted(quantity + 1)}
              >
                <Plus aria-hidden />
              </Button>
            </div>
          </div>
          <Button
            className='h-12 w-full text-base'
            onClick={() => navigate(`/checkout/${event.id}?qty=${quantity}`)}
          >
            {event.price_cents === 0
              ? 'Get tickets'
              : `Get tickets · ${formatMoney(event.price_cents * quantity, event.currency)}`}
          </Button>
          {user ? null : (
            <p className='mt-2 text-center text-xs text-muted-foreground'>
              You will be asked to log in first.
            </p>
          )}
        </>
      )}
    </aside>
  );
}

interface FactProps {
  icon: typeof MapPin;
  label: string;
  children: string;
}

function Fact({ icon: Icon, label, children }: FactProps) {
  return (
    <div className='flex gap-3 rounded-lg bg-muted p-4 first:sm:col-span-2'>
      <Icon className='mt-0.5 size-5 shrink-0 text-primary' aria-hidden />
      <div className='min-w-0'>
        <dt className='text-muted-foreground'>{label}</dt>
        <dd className='font-medium break-words'>{children}</dd>
      </div>
    </div>
  );
}
