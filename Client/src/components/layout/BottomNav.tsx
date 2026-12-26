import type { LucideIcon } from 'lucide-react';
import { NavLink } from 'react-router';

import { cn } from '@/lib/utils';

export interface Tab {
  to: string;
  label: string;
  icon: LucideIcon;
}

/** Tabs within reach of the thumb. Pages leave room for it with `--bottom-nav`. */
export default function BottomNav({ tabs, className }: { tabs: Tab[]; className?: string }) {
  return (
    <nav
      aria-label='Main tabs'
      className={cn(
        'fixed inset-x-0 bottom-0 z-30 rounded-t-[20px] border-t bg-card pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_30px_-18px_rgb(15_24_48/0.35)] select-none',
        className,
      )}
    >
      <ul className='mx-auto flex h-16 max-w-md'>
        {tabs.map(({ to, label, icon: Icon }) => (
          <li key={to} className='flex-1'>
            <NavLink
              to={to}
              end={to === '/' || to === '/dashboard'}
              className={({ isActive }) =>
                cn(
                  'group flex h-full flex-col items-center justify-center gap-0.5 text-xs font-medium text-muted-foreground',
                  isActive && 'font-semibold text-ink',
                )
              }
            >
              <span className='flex h-7 w-14 items-center justify-center rounded-full transition-colors group-aria-[current=page]:bg-ink group-aria-[current=page]:text-marigold'>
                <Icon className='size-5' aria-hidden />
              </span>
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
