import { cn } from '@/lib/utils';

/** The tear line of a ticket. The parent needs `relative overflow-hidden`. */
export default function Perforation({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn('relative h-5', className)}>
      <span className='absolute inset-x-4 top-1/2 border-t-2 border-dashed' />
      <span className='absolute top-0 -left-2.5 size-5 rounded-full border bg-background' />
      <span className='absolute top-0 -right-2.5 size-5 rounded-full border bg-background' />
    </div>
  );
}
