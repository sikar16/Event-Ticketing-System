import { ArrowLeft, ArrowRight, Pause, Play } from 'lucide-react';
import { type ReactNode, useState } from 'react';

import Loom from '@/components/art/Loom';
import SearchInput from '@/components/forms/SearchInput';
import PageHeader from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { usePublicEventsQuery } from '@/features/events/api/eventsApi';
import { resolveArt } from '@/lib/tilet/tilet';
import { cn } from '@/lib/utils';

import HeroTicket from './HeroTicket';

const SLIDES = 4;

interface HeroProps {
  search: string;
  onSearch: (value: string) => void;
  /** Goes to the list of events. */
  onSubmit: () => void;
  /** Shorter on phones, for people who already use the app. */
  isCompact: boolean;
}

/** The next events take turns: the cloth is woven again in each one's tilet. */
export default function Hero({ search, onSearch, onSubmit, isCompact }: HeroProps) {
  const { data } = usePublicEventsQuery({ page: 1, page_size: SLIDES });
  const events = data?.data ?? [];
  const [index, setIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const current = events.length > 0 ? index % events.length : 0;
  const event = events.at(current);
  const go = (step: number) => setIndex((current + step + events.length) % events.length);

  return (
    <section className='full-bleed -mt-6 overflow-hidden bg-ink text-white sm:-mt-10'>
      <div className='relative mx-auto grid max-w-6xl lg:min-h-[680px] lg:grid-cols-[minmax(0,11fr)_minmax(0,10fr)]'>
        <div
          className={cn(
            'flex flex-col justify-center px-4 pt-14 pb-12 lg:py-20 lg:pr-12 [&_h1]:rise [&_h1]:text-5xl [&_h1]:leading-[1.02] sm:[&_h1]:text-7xl xl:[&_h1]:text-[5.25rem] [&_header]:mb-8 [&_header_p]:mt-5 [&_header_p]:rise [&_header_p]:max-w-md [&_header_p]:text-lg [&_header_p]:text-white/75 [&_header_p]:[animation-delay:120ms]',
            isCompact &&
              'max-sm:pt-7 max-sm:pb-6 max-sm:[&_h1]:text-3xl max-sm:[&_header]:mb-4 max-sm:[&_header_p]:hidden',
          )}
        >
          <PageHeader
            title='Find your next event'
            subtitle='Concerts, workshops and meetups across Ethiopia. Buy online, show your code at the door.'
          />
          <form
            role='search'
            className='flex max-w-lg rise flex-col gap-3 [animation-delay:240ms] sm:flex-row'
            onSubmit={(e) => {
              e.preventDefault();
              onSubmit();
            }}
          >
            <SearchInput
              value={search}
              onChange={onSearch}
              placeholder='Search events or venues'
              className='h-14 border-transparent text-foreground'
            />
            <Button
              type='submit'
              className={cn('h-14 rounded-xl px-6 text-base', isCompact && 'max-sm:hidden')}
            >
              Search
            </Button>
          </form>
        </div>
        <div
          role='group'
          aria-roledescription='carousel'
          aria-label='Next events'
          className={cn(
            'group/hero relative flex min-h-[560px] flex-col items-center justify-center gap-8 px-6 py-12',
            isCompact && 'max-sm:min-h-0 max-sm:gap-5 max-sm:py-7',
          )}
        >
          {/* On wide screens the cloth runs on to the edge of the window. */}
          <div className='absolute inset-y-0 left-0 w-full lg:w-[60vw]'>
            <Loom art={event ? resolveArt(event.art, event.id) : 'diamond-wine'} />
          </div>
          {event ? (
            <>
              <div
                key={event.id}
                role='group'
                aria-roledescription='slide'
                aria-label={`${current + 1} of ${events.length}`}
                className='relative flex w-full deal justify-center'
              >
                <HeroTicket event={event} />
              </div>
              {events.length > 1 ? (
                <div className='relative flex items-center gap-1 rounded-full bg-ink p-1.5 shadow-xl'>
                  <Control label='Previous event' onClick={() => go(-1)}>
                    <ArrowLeft aria-hidden />
                  </Control>
                  <span className='flex'>
                    {events.map((e, i) => (
                      <button
                        key={e.id}
                        type='button'
                        aria-label={`Show ${e.title}`}
                        aria-current={i === current}
                        onClick={() => setIndex(i)}
                        className='flex h-11 items-center rounded-full px-1.5'
                      >
                        <span
                          className={cn(
                            'block h-2 overflow-hidden rounded-full bg-white/30 transition-[width] duration-300',
                            i === current ? 'w-10' : 'w-2',
                          )}
                        >
                          {i === current ? (
                            // The filling dot is also the clock, so pausing it pauses the hero.
                            <span
                              onAnimationEnd={() => go(1)}
                              className={cn(
                                'block h-full rounded-full bg-marigold',
                                isPlaying &&
                                  'countdown group-focus-within/hero:[animation-play-state:paused] group-hover/hero:[animation-play-state:paused]',
                              )}
                            />
                          ) : null}
                        </span>
                      </button>
                    ))}
                  </span>
                  <Control label='Next event' onClick={() => go(1)}>
                    <ArrowRight aria-hidden />
                  </Control>
                  <Control
                    label={isPlaying ? 'Pause' : 'Play'}
                    onClick={() => setIsPlaying(!isPlaying)}
                  >
                    {isPlaying ? <Pause aria-hidden /> : <Play aria-hidden />}
                  </Control>
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function Control(props: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type='button'
      aria-label={props.label}
      onClick={props.onClick}
      className='flex size-11 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15 [&_svg]:size-4'
    >
      {props.children}
    </button>
  );
}
