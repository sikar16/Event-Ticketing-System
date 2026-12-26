import { ticketCategories } from './ticketCategories';

const ticket = (id: string | null, name: string | null) => ({
  category_id: id,
  category_name: name,
  category_icon: name && 'music',
});

test('counts tickets per category, by name, and leaves out those without one', () => {
  const tickets = [ticket('2', 'Music'), ticket('1', 'Business'), ticket('2', 'Music')];
  expect(ticketCategories([...tickets, ticket(null, null)])).toEqual([
    { id: '1', name: 'Business', icon: 'music', count: 1 },
    { id: '2', name: 'Music', icon: 'music', count: 2 },
  ]);
});
