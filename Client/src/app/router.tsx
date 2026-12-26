import type { ComponentType } from 'react';
import { createBrowserRouter } from 'react-router';

import AdminLayout from '@/components/layout/AdminLayout';
import PublicLayout from '@/components/layout/PublicLayout';
import RouteError, { NotFoundPage } from '@/components/layout/RouteError';
import Splash from '@/components/layout/Splash';
import { AnonymousOnly, RequireRole } from '@/features/auth/components/guards';

/** Each page is its own chunk, so a visitor does not download the organizer's screens. */
const page = (load: () => Promise<{ default: ComponentType }>) => async () => ({
  Component: (await load()).default,
});

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    errorElement: <RouteError />,
    hydrateFallbackElement: <Splash />,
    children: [
      { index: true, lazy: page(() => import('@/features/events/pages/CataloguePage')) },
      { path: 'events/:id', lazy: page(() => import('@/features/events/pages/EventPage')) },
      {
        element: <AnonymousOnly />,
        children: [
          { path: 'login', lazy: page(() => import('@/features/auth/pages/LoginPage')) },
          { path: 'register', lazy: page(() => import('@/features/auth/pages/RegisterPage')) },
        ],
      },
      {
        element: <RequireRole roles={['attendee']} />,
        children: [
          {
            path: 'checkout/:eventId',
            lazy: page(() => import('@/features/orders/pages/CheckoutPage')),
          },
          {
            path: 'pay/simulated/:id',
            lazy: page(() => import('@/features/orders/pages/SimulatedPayPage')),
          },
          {
            path: 'orders/:id/status',
            lazy: page(() => import('@/features/orders/pages/OrderStatusPage')),
          },
          { path: 'my/orders', lazy: page(() => import('@/features/orders/pages/MyOrdersPage')) },
          {
            path: 'my/tickets',
            lazy: page(() => import('@/features/tickets/pages/MyTicketsPage')),
          },
          {
            path: 'my/tickets/:id',
            lazy: page(() => import('@/features/tickets/pages/TicketPage')),
          },
          { path: 'account', lazy: page(() => import('@/features/account/pages/AccountPage')) },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: 'dashboard',
    element: <RequireRole roles={['organizer', 'staff']} />,
    errorElement: <RouteError />,
    hydrateFallbackElement: <Splash />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          { path: 'verify', lazy: page(() => import('@/features/checkin/pages/VerifyPage')) },
          { path: 'account', lazy: page(() => import('@/features/account/pages/AccountPage')) },
          {
            element: <RequireRole roles={['organizer']} />,
            children: [
              {
                index: true,
                lazy: page(() => import('@/features/dashboard/pages/OverviewPage')),
              },
              {
                path: 'events',
                lazy: page(() => import('@/features/events/pages/ManageEventsPage')),
              },
              {
                path: 'events/new',
                lazy: page(() => import('@/features/events/pages/CreateEventPage')),
              },
              {
                path: 'events/:id',
                lazy: page(() => import('@/features/events/pages/ManageEventPage')),
              },
              {
                path: 'events/:id/edit',
                lazy: page(() => import('@/features/events/pages/EditEventPage')),
              },
              {
                path: 'categories',
                lazy: page(() => import('@/features/categories/pages/CategoriesPage')),
              },
              { path: 'orders', lazy: page(() => import('@/features/orders/pages/SalesPage')) },
              { path: 'staff', lazy: page(() => import('@/features/staff/pages/StaffPage')) },
            ],
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);
