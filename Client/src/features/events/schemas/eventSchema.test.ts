import { eventSchema, toFormValues, toInput } from './eventSchema';

const valid = {
  title: 'Jazz',
  description: '',
  venue: 'Hall',
  art: 'meskel-wine',
  category_id: 'c1',
  starts: '2027-01-10T18:00',
  ends: '2027-01-10T22:00',
  price: '99.99',
  capacity: '50',
};

test('birr become cents and local times are read as East Africa Time', () => {
  const input = toInput(eventSchema.parse(valid));
  expect(input.price_cents).toBe(9999);
  expect(input.starts_at).toBe('2027-01-10T15:00:00.000Z');
});

test('an event survives the trip into the form and back', () => {
  const input = toInput(eventSchema.parse(valid));
  const event = {
    ...input,
    id: '1',
    currency: 'ETB',
    category_name: 'Music',
    category_icon: 'music',
    sold_count: 0,
    reserved_count: 0,
    checked_in: 0,
    status: 'draft' as const,
  };
  expect(toInput(eventSchema.parse(toFormValues(event)))).toEqual(input);
});

test.each([
  ['price', '-1'],
  ['price', '1.999'],
  ['price', ''],
  ['capacity', '0'],
  ['capacity', '2.5'],
  ['ends', '2027-01-10T18:00'],
  ['starts', ''],
])('rejects %s = "%s"', (field, value) => {
  expect(eventSchema.safeParse({ ...valid, [field]: value }).success).toBe(false);
});
