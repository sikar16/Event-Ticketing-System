interface Parent {
  to: string;
  /** False after a payment or a form: going back in history would open that again. */
  keepsHistory: boolean;
}

/** The page above this one, or null for the pages the tabs and the menu open. */
export function parentOf(pathname: string): Parent | null {
  const [first, second, third, fourth] = pathname.split('/').filter(Boolean);
  if (first === 'dashboard' && second === 'events' && third) {
    return { to: fourth ? `/dashboard/events/${third}` : '/dashboard/events', keepsHistory: false };
  }
  if (first === 'orders' || first === 'pay') return { to: '/my/orders', keepsHistory: false };
  if (first === 'my' && second === 'tickets' && third) {
    return { to: '/my/tickets', keepsHistory: true };
  }
  if (first === 'checkout') return { to: `/events/${second}`, keepsHistory: true };
  if (first === 'events' || first === 'login' || first === 'register') {
    return { to: '/', keepsHistory: true };
  }
  return null;
}
