import type { Order } from './types';
import { paymentTarget } from './utils';

const order = (payment_provider: string, payment_url: string | null) =>
  ({ payment_provider, payment_url }) as Order;

test('the simulated page keeps the prepared outcome and stays in the app', () => {
  expect(
    paymentTarget(order('simulated', 'http://elsewhere:3000/pay/simulated/1?outcome=failed')),
  ).toEqual({ path: '/pay/simulated/1?outcome=failed' });
  expect(paymentTarget(order('afropay', 'https://pay.test/1'))).toEqual({
    url: 'https://pay.test/1',
  });
  expect(paymentTarget(order('afropay', null))).toBeNull();
});
