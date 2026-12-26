import { configureStore } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createMemoryRouter, RouterProvider } from 'react-router';

import authReducer, { sessionStarted } from '@/store/slice/authSlice';
import type { Role } from '@/types/api';

import { safeNext } from '../hooks';
import { AnonymousOnly, RequireRole } from './guards';

function open(path: string, role?: Role) {
  const store = configureStore({ reducer: { auth: authReducer } });
  if (role) {
    const user = { id: '1', name: 'Test', email: 'test@ticker.test', phone: null, role };
    store.dispatch(sessionStarted({ access_token: 't', user }));
  }
  const router = createMemoryRouter(
    [
      { path: '/', element: 'home' },
      { element: <AnonymousOnly />, children: [{ path: '/login', element: 'login form' }] },
      {
        element: <RequireRole roles={['organizer', 'staff']} />,
        children: [
          { path: '/dashboard/verify', element: 'verify screen' },
          {
            element: <RequireRole roles={['organizer']} />,
            children: [
              { path: '/dashboard', element: 'overview' },
              { path: '/dashboard/staff', element: 'staff list' },
            ],
          },
        ],
      },
    ],
    { initialEntries: [path] },
  );
  render(
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>,
  );
  return router;
}

test('a visitor is sent to log in, and back afterwards', async () => {
  const router = open('/dashboard/staff?x=1');
  await screen.findByText('login form');
  expect(router.state.location.search).toBe('?next=%2Fdashboard%2Fstaff%3Fx%3D1');
  open('/login?next=%2Fdashboard%2Fstaff', 'organizer');
  await screen.findByText('staff list');
});

test('door staff reach the verify screen and nothing else', async () => {
  open('/dashboard', 'staff');
  await screen.findByText('verify screen');
  open('/dashboard/staff', 'staff');
  await screen.findByText('This page is not for your account');
  expect(screen.queryByText('staff list')).toBeNull();
});

test('attendees cannot open the dashboard', async () => {
  open('/dashboard', 'attendee');
  await screen.findByText('home');
});

test('only paths inside the app are accepted as a return address', () => {
  expect(safeNext('/my/tickets')).toBe('/my/tickets');
  for (const bad of [null, '', 'https://evil.test', '//evil.test', '/\\evil.test']) {
    expect(safeNext(bad)).toBeNull();
  }
});
