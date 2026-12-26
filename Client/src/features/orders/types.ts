export type OrderStatus =
  'pending' | 'paid' | 'failed' | 'cancelled' | 'expired' | 'refund_required';

export interface Order {
  id: string;
  reference: string;
  event_id: string;
  event_title: string;
  event_art: string;
  event_starts_at: string;
  quantity: number;
  unit_price_cents: number;
  total_cents: number;
  currency: string;
  status: OrderStatus;
  payment_provider: string;
  payment_url: string | null;
  expires_at: string;
  created_at: string;
}

/** An order as the organizer sees it. */
export interface Sale {
  id: string;
  reference: string;
  event_id: string;
  event_title: string;
  buyer_name: string;
  buyer_email: string;
  quantity: number;
  total_cents: number;
  currency: string;
  status: OrderStatus;
  created_at: string;
}
