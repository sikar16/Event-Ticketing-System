import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';

import EventArt from '@/components/art/EventArt';
import { Button } from '@/components/ui/button';

export default function OrganizerBanner() {
  return (
    <section className='mt-20 reveal overflow-hidden rounded-3xl bg-ink text-white sm:mt-28'>
      <EventArt art='star-gold' className='art-drift h-20 w-full sm:h-24' />
      <div className='flex flex-col gap-8 p-6 py-10 sm:p-12 lg:flex-row lg:items-end lg:justify-between'>
        <div>
          <h2 className='text-3xl sm:text-5xl'>Your event, your tilet</h2>
          <p className='mt-4 max-w-xl text-white/75 sm:text-lg'>
            Choose a woven design, set a price and publish. Follow sales as they happen, and check
            tickets with any phone.
          </p>
        </div>
        <Button
          asChild
          className='h-14 shrink-0 rounded-xl bg-marigold px-6 text-base text-ink hover:bg-marigold/90'
        >
          <Link to='/register?role=organizer'>
            Start selling tickets <ArrowRight aria-hidden />
          </Link>
        </Button>
      </div>
    </section>
  );
}
