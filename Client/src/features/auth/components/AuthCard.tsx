import type { ReactNode } from 'react';

import EventArt from '@/components/art/EventArt';
import PageHeader from '@/components/layout/PageHeader';

export default function AuthCard(props: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className='surface mx-auto grid max-w-md overflow-hidden lg:max-w-5xl lg:grid-cols-2'>
      <div className='relative hidden bg-ink lg:block'>
        <EventArt art='meskel-royal' view='cloth' className='absolute inset-0 size-full' />
        <p className='absolute inset-x-8 bottom-8 rounded-xl bg-ink p-6 font-display text-3xl leading-tight font-bold text-balance text-white'>
          Your ticket is a code on your phone. Show it once, and you are in.
        </p>
      </div>
      <div className='min-w-0 p-6 sm:p-10'>
        <PageHeader title={props.title} subtitle={props.subtitle} />
        {props.children}
      </div>
    </div>
  );
}
