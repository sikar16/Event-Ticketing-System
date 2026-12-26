import type { Order } from './types';

/** Where a pending order is paid: our own test page, or the gateway's page. */
export function paymentTarget(order: Order): { path: string } | { url: string } | null {
  if (!order.payment_url) return null;
  if (order.payment_provider !== 'simulated') return { url: order.payment_url };
  // Stay inside the app, on whatever address it was opened from.
  const { pathname, search } = new URL(order.payment_url);
  return { path: pathname + search };
}
