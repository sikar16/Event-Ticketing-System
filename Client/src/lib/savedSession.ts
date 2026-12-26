import type { Ticket } from '@/features/tickets/api/ticketsApi';
import type { User } from '@/types/api';

/**
 * Who is logged in and their tickets, kept on the device so a ticket opens at the door without a
 * connection. Never the tokens. Logging out removes it.
 */
interface SavedSession {
  user: User;
  tickets?: Ticket[];
}

const KEY = 'gatepass.session';

export function readSaved(): SavedSession | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as SavedSession | null;
  } catch {
    return null;
  }
}

function write(saved: SavedSession) {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Storage can be full or refused. Only opening offline is lost.
  }
}

/** Another person's tickets are not kept. */
export function saveUser(user: User) {
  const saved = readSaved();
  write({ user, tickets: saved?.user.id === user.id ? saved.tickets : undefined });
}

export function saveTickets(userId: string, tickets: Ticket[]) {
  const saved = readSaved();
  if (saved?.user.id === userId) write({ ...saved, tickets });
}

export function clearSaved() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was stored either.
  }
}
