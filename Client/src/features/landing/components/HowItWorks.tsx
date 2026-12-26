import { QrCode, Smartphone, Ticket } from 'lucide-react';

const STEPS = [
  {
    icon: Ticket,
    title: 'Choose your event',
    text: 'Pick up to ten tickets. We hold your seats while you pay.',
  },
  {
    icon: Smartphone,
    title: 'Pay with your phone',
    text: 'Use your mobile number. Your tickets are ready as soon as the payment is confirmed.',
  },
  {
    icon: QrCode,
    title: 'Show your code',
    text: 'Each ticket has its own QR code. It is scanned once at the door, and you are in.',
  },
];

export default function HowItWorks() {
  return (
    <section aria-labelledby='how' className='mt-20 sm:mt-28'>
      <h2 id='how' className='reveal text-3xl sm:text-5xl'>
        From here to the front row
      </h2>
      <ol className='mt-8 grid gap-5 sm:mt-12 md:grid-cols-3'>
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className='relative reveal overflow-hidden surface p-6 sm:p-8'>
            <span
              className='absolute -top-5 right-3 font-display text-[8rem] leading-none font-extrabold text-secondary select-none'
              aria-hidden
            >
              {i + 1}
            </span>
            <span className='relative flex size-14 items-center justify-center rounded-2xl bg-primary text-white'>
              <Icon className='size-6' aria-hidden />
            </span>
            <h3 className='relative mt-16 text-2xl'>{title}</h3>
            <p className='relative mt-2 text-muted-foreground'>{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
