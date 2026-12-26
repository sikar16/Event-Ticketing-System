import { ShieldAlert } from 'lucide-react';
import { Link, Navigate, Outlet, useLocation, useSearchParams } from 'react-router';

import EmptyState from '@/components/empty/EmptyState';
import { Button } from '@/components/ui/button';
import { useAppSelector } from '@/store/hooks';
import type { Role } from '@/types/api';

import { homeFor, safeNext } from '../hooks';

/** Guards keep people on useful pages. The API is what enforces access. */
export function RequireRole({ roles }: { roles: Role[] }) {
  const user = useAppSelector((s) => s.auth.user);
  const { pathname, search } = useLocation();
  if (!user)
    return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />;
  if (roles.includes(user.role)) return <Outlet />;
  // Door staff open "/dashboard" from the menu: send them to their one screen.
  if (pathname === '/dashboard') return <Navigate to={homeFor(user.role)} replace />;
  return (
    <EmptyState
      icon={<ShieldAlert />}
      title='This page is not for your account'
      description={`You are logged in as ${user.email}.`}
      action={
        <Button asChild size='lg'>
          <Link to={homeFor(user.role)}>Go to my home page</Link>
        </Button>
      }
    />
  );
}

/** Also what moves people on after a successful login. */
export function AnonymousOnly() {
  const user = useAppSelector((s) => s.auth.user);
  const [params] = useSearchParams();
  if (user) return <Navigate to={safeNext(params.get('next')) ?? homeFor(user.role)} replace />;
  return <Outlet />;
}
