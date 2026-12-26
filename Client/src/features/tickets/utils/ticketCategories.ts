import type { CategoryOption } from '@/features/categories/components/CategoryFilter';

import type { Ticket } from '../api/ticketsApi';

type Categorised = Pick<Ticket, 'category_id' | 'category_name' | 'category_icon'>;

/** The categories among someone's tickets, by name, with how many tickets each has. */
export function ticketCategories(tickets: Categorised[]): CategoryOption[] {
  const found = new Map<string, CategoryOption>();
  for (const { category_id: id, category_name: name, category_icon: icon } of tickets) {
    if (!id || !name) continue;
    const known = found.get(id);
    if (known) known.count++;
    else found.set(id, { id, name, icon, count: 1 });
  }
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name));
}
