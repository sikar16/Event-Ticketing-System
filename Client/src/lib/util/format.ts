/** Events happen in Ethiopia, so every time is shown and entered in East Africa Time. */
export const EVENT_TIME_ZONE = 'Africa/Addis_Ababa';
const EVENT_OFFSET = '+03:00';

export function formatMoney(cents: number, currency = 'ETB'): string {
  const amount = (cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${currency} ${amount}`;
}

export function formatPrice(cents: number, currency = 'ETB'): string {
  return cents === 0 ? 'Free' : formatMoney(cents, currency);
}

function format(iso: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: EVENT_TIME_ZONE, ...options }).format(
    new Date(iso),
  );
}

export const formatDate = (iso: string) =>
  format(iso, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

export const formatTime = (iso: string) =>
  format(iso, { hour: '2-digit', minute: '2-digit', hour12: false });

export const formatDateTime = (iso: string) => `${formatDate(iso)}, ${formatTime(iso)}`;

export function formatEventTime(startsAt: string, endsAt: string): string {
  const sameDay = formatDate(startsAt) === formatDate(endsAt);
  const end = sameDay ? formatTime(endsAt) : formatDateTime(endsAt);
  return `${formatDateTime(startsAt)} – ${end} EAT`;
}

/** "Today", "Tomorrow" or "In 5 days", counted in event-time days. */
export function timeUntil(iso: string, now = new Date()): string {
  if (new Date(iso) <= now) return 'On now';
  const day = (time: string) => Date.parse(toLocalInput(time).slice(0, 10)) / 86_400_000;
  const days = day(iso) - day(now.toISOString());
  return days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`;
}

export const dayOf = (iso: string) => format(iso, { day: 'numeric' });
export const monthOf = (iso: string) => format(iso, { month: 'short' });

/** ISO time → value for a datetime-local input, in event time. */
export function toLocalInput(iso: string): string {
  const shifted = new Date(new Date(iso).getTime() + 3 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 16);
}

/** Value of a datetime-local input, read as event time → ISO time. */
export function fromLocalInput(value: string): string {
  return new Date(`${value}:00${EVENT_OFFSET}`).toISOString();
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}
