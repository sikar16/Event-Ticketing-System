import type { Ticket } from '@/features/tickets/api/ticketsApi';
import type { User } from '@/types/api';

import { clearSaved, readSaved, saveTickets, saveUser } from './savedSession';

const hana = { id: '1', name: 'Hana' } as User;
const abel = { id: '2', name: 'Abel' } as User;
const tickets = [{ id: 't1' }] as Ticket[];

beforeEach(() => localStorage.clear());

test('keeps the tickets of the same person', () => {
  saveUser(hana);
  saveTickets('1', tickets);
  saveUser({ ...hana, name: 'Hana G' });
  expect(readSaved()).toEqual({ user: { id: '1', name: 'Hana G' }, tickets });
});

test('never shows them to someone else, or after logging out', () => {
  saveUser(hana);
  saveTickets('1', tickets);
  saveUser(abel);
  expect(readSaved()?.tickets).toBeUndefined();
  saveTickets('1', tickets); // A slow answer for the person before.
  expect(readSaved()?.tickets).toBeUndefined();
  clearSaved();
  expect(readSaved()).toBeNull();
});
