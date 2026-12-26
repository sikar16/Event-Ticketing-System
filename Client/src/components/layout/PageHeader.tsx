import { type ReactNode, useEffect, useRef } from 'react';

interface PageHeaderProps {
  title: string;
  subtitle?: ReactNode;
  badge?: ReactNode;
  actions?: ReactNode;
  /** Artwork shown before the title. */
  media?: ReactNode;
}

/** Sets the tab title and moves focus to the heading, so screen readers announce the new page. */
export default function PageHeader({ title, subtitle, badge, actions, media }: PageHeaderProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    document.title = `${title} · GatePass`;
  }, [title]);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);
  return (
    <header className='mb-6 flex flex-wrap items-start justify-between gap-4'>
      <div className='flex min-w-0 items-center gap-4'>
        {media}
        <div className='min-w-0'>
          <div className='flex flex-wrap items-center gap-3'>
            <h1 ref={ref} tabIndex={-1} className='text-2xl break-words sm:text-3xl'>
              {title}
            </h1>
            {badge}
          </div>
          {subtitle ? <p className='mt-1 text-sm text-muted-foreground'>{subtitle}</p> : null}
        </div>
      </div>
      {actions ? <div className='flex flex-wrap gap-2'>{actions}</div> : null}
    </header>
  );
}
