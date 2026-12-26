/**
 * Turns scanner, camera or typed input into a ticket number (structure from Debora's
 * ticketScan). The server does the full clean-up; this only handles pasted links and spaces,
 * so the repeat guard compares like with like.
 */
export function normalizeTicketScan(raw: string): string {
  const text = raw.trim().toUpperCase();
  const code = text.match(/TK(?:-[0-9A-Z]{4}){4}/);
  return code ? code[0] : text.replace(/\s+/g, ' ');
}
