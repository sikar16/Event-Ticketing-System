import { parentOf } from './parentOf';

test.each([
  ['/', undefined],
  ['/my/tickets', undefined],
  ['/dashboard/events', undefined],
  ['/events/1', '/'],
  ['/checkout/1', '/events/1'],
  ['/my/tickets/1', '/my/tickets'],
  ['/orders/1/status', '/my/orders'],
  ['/dashboard/events/new', '/dashboard/events'],
  ['/dashboard/events/1/edit', '/dashboard/events/1'],
])('%s goes back to %s', (path, parent) => {
  expect(parentOf(path)?.to).toBe(parent);
});
