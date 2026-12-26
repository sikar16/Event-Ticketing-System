import {
  CalendarDays,
  LayoutGrid,
  LogOut,
  type LucideIcon,
  Menu,
  ReceiptText,
  ScanLine,
  Tags,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';

import ConfirmDialog from '@/components/dialog/ConfirmDialog';
import BackButton from '@/components/layout/BackButton';
import BottomNav, { type Tab } from '@/components/layout/BottomNav';
import Brand from '@/components/layout/Brand';
import RouteFocus from '@/components/layout/RouteFocus';
import { useLogout } from '@/features/auth/hooks';
import PwaChrome from '@/features/pwa/components/PwaChrome';
import { initials } from '@/lib/util/format';
import { cn } from '@/lib/utils';
import { useAppSelector } from '@/store/hooks';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  group: 'Workspace' | 'Management' | 'Settings';
  organizerOnly?: boolean;
}

const NAV: NavItem[] = [
  {
    to: '/dashboard',
    label: 'Overview',
    icon: LayoutGrid,
    group: 'Workspace',
    organizerOnly: true,
  },
  {
    to: '/dashboard/events',
    label: 'Events',
    icon: CalendarDays,
    group: 'Workspace',
    organizerOnly: true,
  },
  {
    to: '/dashboard/orders',
    label: 'Orders',
    icon: ReceiptText,
    group: 'Workspace',
    organizerOnly: true,
  },
  { to: '/dashboard/verify', label: 'Verify ticket', icon: ScanLine, group: 'Workspace' },
  {
    to: '/dashboard/categories',
    label: 'Categories',
    icon: Tags,
    group: 'Management',
    organizerOnly: true,
  },
  {
    to: '/dashboard/staff',
    label: 'Door staff',
    icon: UsersRound,
    group: 'Management',
    organizerOnly: true,
  },
  { to: '/dashboard/account', label: 'My account', icon: UserRound, group: 'Settings' },
];

const TABS: Tab[] = [
  { to: '/dashboard', label: 'Overview', icon: LayoutGrid },
  { to: '/dashboard/events', label: 'Events', icon: CalendarDays },
  { to: '/dashboard/verify', label: 'Verify', icon: ScanLine },
  { to: '/dashboard/orders', label: 'Orders', icon: ReceiptText },
];

/** The workspace shell: a 256px sidebar that becomes a drawer below 1024px. */
export default function AdminLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  // Door staff have one page, so tabs would only take space from it.
  const hasTabs = useAppSelector((s) => s.auth.user?.role === 'organizer');
  const { pathname } = useLocation();
  return (
    <div className='min-h-dvh lg:grid lg:grid-cols-[256px_minmax(0,1fr)] lg:bg-ink'>
      <a
        href='#content'
        className='sr-only z-50 rounded-md bg-card p-3 focus:not-sr-only focus:fixed focus:top-2 focus:left-2'
      >
        Skip to content
      </a>
      <RouteFocus />
      <PwaChrome />
      <aside className='sticky top-0 hidden h-dvh bg-ink lg:block'>
        <Sidebar />
      </aside>
      <header className='sticky top-0 z-30 flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center justify-between bg-ink px-4 pt-[env(safe-area-inset-top)] text-white lg:hidden'>
        <div className='flex items-center gap-1'>
          <BackButton />
          <Brand to='/dashboard' />
        </div>
        <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
          <Dialog.Trigger
            aria-label='Open menu'
            className='-mr-2 flex size-11 items-center justify-center rounded-full'
          >
            <Menu className='size-6' aria-hidden />
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className='fixed inset-0 z-40 bg-ink/50 data-closed:animate-out data-closed:fade-out-0 data-open:animate-in data-open:fade-in-0' />
            <Dialog.Content
              aria-describedby={undefined}
              className='fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] bg-ink pt-[env(safe-area-inset-top)] text-white shadow-xl duration-200 data-closed:animate-out data-closed:slide-out-to-left data-open:animate-in data-open:slide-in-from-left'
            >
              <Dialog.Title className='sr-only'>Menu</Dialog.Title>
              <Dialog.Close
                aria-label='Close menu'
                className='absolute top-4 right-3 flex size-11 items-center justify-center rounded-lg text-white hover:bg-white/10'
              >
                <X className='size-5' aria-hidden />
              </Dialog.Close>
              <Sidebar onNavigate={() => setMenuOpen(false)} />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </header>
      <div className='min-w-0 lg:my-2 lg:mr-2 lg:rounded-3xl lg:bg-background'>
        <main
          key={pathname}
          id='content'
          className={cn(
            'page-in mx-auto w-full max-w-6xl px-4 py-6 sm:px-8 sm:py-8',
            hasTabs &&
              'pb-[calc(6rem+env(safe-area-inset-bottom))] sm:pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-8',
          )}
        >
          <Outlet />
        </main>
      </div>
      {hasTabs ? <BottomNav tabs={TABS} className='lg:hidden' /> : null}
    </div>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const user = useAppSelector((s) => s.auth.user);
  const logout = useLogout();
  const [confirming, setConfirming] = useState(false);
  const items = NAV.filter((item) => !item.organizerOnly || user?.role === 'organizer');
  const groups = [...new Set(items.map((item) => item.group))];

  return (
    <div className='flex h-full flex-col overflow-y-auto px-4 pt-6 pb-4 text-white'>
      <div className='px-2 pb-6'>
        <Brand to='/dashboard' />
      </div>
      <nav aria-label='Dashboard' className='flex-1 space-y-6'>
        {groups.map((group) => (
          <div key={group}>
            <p className='px-3 pb-2 text-xs font-medium text-white/60'>{group}</p>
            <ul className='space-y-1'>
              {items
                .filter((item) => item.group === group)
                .map(({ to, label, icon: Icon }) => (
                  <li key={to}>
                    <NavLink
                      to={to}
                      end={to === '/dashboard'}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        cn(
                          'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-white/75 transition-colors hover:bg-white/10 hover:text-white',
                          isActive && 'bg-primary font-semibold text-white hover:bg-primary',
                        )
                      }
                    >
                      <Icon className='size-[18px]' aria-hidden />
                      {label}
                    </NavLink>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className='mt-6 flex items-center gap-3 border-t border-white/15 pt-4'>
        <span className='flex size-9 shrink-0 items-center justify-center rounded-full bg-marigold text-sm font-bold text-ink'>
          {initials(user?.name ?? '')}
        </span>
        <div className='min-w-0 flex-1 text-sm'>
          <p className='truncate font-semibold'>{user?.name}</p>
          <p className='truncate text-xs text-white/60'>
            {user?.role === 'staff' ? 'Door staff' : 'Organizer'}
          </p>
        </div>
        <button
          type='button'
          aria-label='Log out'
          onClick={() => setConfirming(true)}
          className='flex size-11 items-center justify-center rounded-lg text-white/75 hover:bg-white/10 hover:text-white'
        >
          <LogOut className='size-[18px]' aria-hidden />
        </button>
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title='Log out?'
        description='You will need your password to come back.'
        confirmLabel='Log out'
        cancelLabel='Stay'
        onConfirm={logout}
      />
    </div>
  );
}
