import {
  CalendarDays,
  LayoutGrid,
  LogIn,
  LogOut,
  Receipt,
  Ticket,
  User as UserIcon,
} from 'lucide-react';
import { Link, Navigate, Outlet, useLocation, useSearchParams } from 'react-router';

import BackButton from '@/components/layout/BackButton';
import BottomNav, { type Tab } from '@/components/layout/BottomNav';
import Brand from '@/components/layout/Brand';
import RouteFocus from '@/components/layout/RouteFocus';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { homeFor, useLogout } from '@/features/auth/hooks';
import PwaChrome from '@/features/pwa/components/PwaChrome';
import { useMyTicketsQuery } from '@/features/tickets/api/ticketsApi';
import { initials } from '@/lib/util/format';
import { cn } from '@/lib/utils';
import { useAppSelector } from '@/store/hooks';

const TABS: Tab[] = [
  { to: '/', label: 'Events', icon: CalendarDays },
  { to: '/my/tickets', label: 'Tickets', icon: Ticket },
  { to: '/my/orders', label: 'Orders', icon: Receipt },
  { to: '/account', label: 'Account', icon: UserIcon },
];

const GUEST_TABS: Tab[] = [
  { to: '/', label: 'Events', icon: CalendarDays },
  { to: '/my/tickets', label: 'Tickets', icon: Ticket },
  { to: '/login', label: 'Log in', icon: LogIn },
];

export default function PublicLayout() {
  const user = useAppSelector((s) => s.auth.user);
  const logout = useLogout();
  const isAttendee = user?.role === 'attendee';
  const hasTabs = !user || isAttendee;
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  // Keeps the tickets saved on this device up to date, for opening them offline.
  useMyTicketsQuery(undefined, { skip: !isAttendee });

  // The installed app always starts at "/". Organizers and door staff work elsewhere.
  if (user && !isAttendee && params.get('source') === 'pwa') {
    return <Navigate to={homeFor(user.role)} replace />;
  }

  return (
    <div
      className={cn(
        'flex min-h-dvh flex-col overflow-x-clip',
        hasTabs &&
        'pb-(--bottom-nav) [--bottom-nav:calc(4rem+env(safe-area-inset-bottom))] sm:[--bottom-nav:0px]',
      )}
    >
      <a
        href='#content'
        className='sr-only z-50 rounded-md bg-card p-3 focus:not-sr-only focus:fixed focus:top-2 focus:left-2'
      >
        Skip to content
      </a>
      <RouteFocus />
      <PwaChrome />
      {/* <TestModeBar /> */}
      <header className='sticky top-0 z-30 border-b bg-card/90 pt-[env(safe-area-inset-top)] backdrop-blur max-sm:border-ink max-sm:bg-ink max-sm:text-white'>
        <div className='mx-auto flex h-14 items-center justify-between gap-2 px-4 sm:h-16'>
          <div className='flex items-center gap-1'>
            <BackButton className='sm:hidden' />
            <Brand />
          </div>
          <nav aria-label='Main' className='flex items-center gap-1'>
            {/* <span className={cn('flex gap-1', hasTabs && 'max-sm:hidden')}>
              <NavItem to='/' icon={CalendarDays} label='Events' />
              {isAttendee ? <NavItem to='/my/tickets' icon={Ticket} label='My tickets' /> : null}
            </span> */}
            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label='Account menu'
                  className='ml-1 flex size-11 items-center justify-center rounded-full'
                >
                  <span className='flex size-9 items-center justify-center rounded-full bg-ink text-sm font-semibold text-white max-sm:bg-marigold max-sm:text-ink'>
                    {initials(user.name)}
                  </span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align='end' className='w-56'>
                  <DropdownMenuLabel>
                    <span className='block truncate text-foreground'>{user.name}</span>
                    <span className='block truncate text-xs font-normal text-muted-foreground'>
                      {user.email}
                    </span>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {isAttendee ? (
                    <>
                      <MenuLink to='/my/orders' icon={Receipt} label='My orders' />
                      <MenuLink to='/account' icon={UserIcon} label='My account' />
                    </>
                  ) : (
                    <MenuLink to='/dashboard' icon={LayoutGrid} label='Dashboard' />
                  )}
                  <DropdownMenuItem className='min-h-11' onSelect={logout}>
                    <LogOut aria-hidden /> Log out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <>
                <Button asChild variant='ghost' size='lg' className='max-sm:hidden'>
                  <Link to='/login'>Log in</Link>
                </Button>
                <Button asChild size='lg'>
                  <Link to='/register'>Sign up</Link>
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>
      <main
        key={pathname}
        id='content'
        className='page-in mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-10'
      >
        <Outlet />
      </main>
      <footer className='border-t bg-card max-sm:border-0 max-sm:bg-transparent sm:mt-8'>
        <div className='mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-6 text-sm text-muted-foreground max-sm:justify-center max-sm:text-xs'>
          <span className='max-sm:hidden'>
            <Brand />
          </span>
          All times are East Africa Time.
        </div>
      </footer>
      {hasTabs ? <BottomNav tabs={user ? TABS : GUEST_TABS} className='sm:hidden' /> : null}
    </div>
  );
}

interface LinkProps {
  to: string;
  icon: typeof Ticket;
  label: string;
}

function MenuLink({ to, icon: Icon, label }: LinkProps) {
  return (
    <DropdownMenuItem asChild className='min-h-11'>
      <Link to={to}>
        <Icon aria-hidden /> {label}
      </Link>
    </DropdownMenuItem>
  );
}
