interface EventBase {
  id: string;
  title: string;
  description: string;
  venue: string;
  starts_at: string;
  ends_at: string;
  price_cents: number;
  currency: string;
  /** "pattern-colours", or empty for an automatic design. */
  art: string;
  category_id: string | null;
  category_name: string | null;
  category_icon: string | null;
}

export interface PublicEvent extends EventBase {
  available: number;
  organizer: string;
}

export interface OrganizerEvent extends EventBase {
  capacity: number;
  sold_count: number;
  reserved_count: number;
  checked_in: number;
  status: 'draft' | 'published' | 'cancelled';
}

export interface EventInput {
  title: string;
  description: string;
  venue: string;
  starts_at: string;
  ends_at: string;
  price_cents: number;
  capacity: number;
  art: string;
  category_id: string | null;
}

export interface EventStats {
  capacity: number;
  sold: number;
  reserved: number;
  available: number;
  checked_in: number;
  revenue_cents: number;
  sales_by_day: { date: string; tickets: number }[];
  orders: { status: string; count: number }[];
}

export interface EventTicket {
  id: string;
  code: string;
  status: 'valid' | 'used' | 'void';
  holder_name: string;
  holder_email: string;
  checked_in_at: string | null;
  checked_in_by: string | null;
}

export interface ListParams {
  q?: string;
  status?: string;
  category?: string;
  page?: number;
  page_size?: number;
}

export const hasEnded = (event: { ends_at: string }) => new Date(event.ends_at) < new Date();

/** A published event that is over reads as "Ended". */
export const displayStatus = (event: OrganizerEvent) =>
  event.status === 'published' && hasEnded(event) ? 'ended' : event.status;
