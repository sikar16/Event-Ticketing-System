import { timeUntil } from './format';

const now = new Date('2026-12-25T20:30:00Z'); // 23:30 in Addis Ababa

test.each([
  ['2026-12-25T20:00:00Z', 'On now'],
  ['2026-12-25T20:45:00Z', 'Today'],
  ['2026-12-25T21:15:00Z', 'Tomorrow'], // after midnight there, still the 25th in UTC
  ['2026-12-30T12:00:00Z', 'In 5 days'],
])('%s reads as "%s"', (iso, text) => {
  expect(timeUntil(iso, now)).toBe(text);
});
