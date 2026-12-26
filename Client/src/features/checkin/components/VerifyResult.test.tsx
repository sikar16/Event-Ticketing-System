import { render, screen } from '@testing-library/react';

import type { CheckinCode, CheckinResult } from '../api/checkinApi';
import { normalizeTicketScan } from '../utils/ticketScan';
import VerifyResult from './VerifyResult';

const result = (code: CheckinCode, message: string): CheckinResult => ({
  valid: code === 'VALID',
  code,
  message,
  ticket_number: 'TK-7F3K-9Q01-2MZX-A8B1',
  ticket: null,
});

test('says yes only for a valid ticket', () => {
  render(<VerifyResult result={result('VALID', 'Ticket is valid.')} />);
  screen.getByText('Let them in');
});

test.each<[CheckinCode, string]>([
  ['ALREADY_VERIFIED', 'Already used'],
  ['NOT_FOUND', 'Ticket not found'],
  ['WRONG_EVENT', 'Wrong event'],
  ['VOID', 'Ticket is void'],
  ['UNPAID', 'Not paid'],
])('%s says why entry is refused', (code, title) => {
  render(<VerifyResult result={result(code, 'the reason')} />);
  screen.getByText(title);
  screen.getByText('the reason');
  expect(screen.queryByText('Let them in')).toBeNull();
});

test('a code is found inside a scanned link', () => {
  expect(normalizeTicketScan('https://x.test/t/tk-7f3k-9q01-2mzx-a8b1?a=1')).toBe(
    'TK-7F3K-9Q01-2MZX-A8B1',
  );
  expect(normalizeTicketScan('  abc ')).toBe('ABC');
});
