import { useState } from 'react';

import type { EventStats } from '../types';

const MAX_DAYS = 30;

/** Fills the gaps, so a day without sales is a visible zero and not missing. */
function fillDays(days: EventStats['sales_by_day']) {
  if (days.length === 0) return [];
  const byDate = new Map(days.map((d) => [d.date, d.tickets]));
  const last = Date.parse(days[days.length - 1].date);
  const first = Math.max(Date.parse(days[0].date), last - (MAX_DAYS - 1) * 86_400_000);
  const out = [];
  for (let t = first; t <= last; t += 86_400_000) {
    const date = new Date(t).toISOString().slice(0, 10);
    out.push({ date, tickets: byDate.get(date) ?? 0 });
  }
  return out;
}

const label = (date: string) =>
  new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export default function SalesByDay({ days }: { days: EventStats['sales_by_day'] }) {
  const [active, setActive] = useState<number | null>(null);
  const data = fillDays(days);
  if (data.length === 0) {
    return <p className='py-8 text-center text-sm text-muted-foreground'>No sales yet.</p>;
  }
  const max = Math.max(...data.map((d) => d.tickets));
  const best = data.findIndex((d) => d.tickets === max);
  const shown = data[active ?? best];
  return (
    <figure>
      <p className='mb-3 text-sm text-muted-foreground' aria-hidden>
        <strong className='text-foreground'>{shown.tickets}</strong> sold on {label(shown.date)}
        {active === null ? ' (best day)' : ''}
      </p>
      <div
        className='flex h-40 items-end gap-0.5 border-b'
        aria-hidden
        onPointerLeave={() => setActive(null)}
      >
        {data.map((d, i) => (
          <div
            key={d.date}
            className='flex h-full flex-1 items-end justify-center'
            onPointerEnter={() => setActive(i)}
          >
            <div
              className='w-full max-w-6 rounded-t bg-chart transition-opacity'
              style={{
                height: `${(d.tickets / max) * 100}%`,
                opacity: active === null || active === i ? 1 : 0.45,
              }}
            />
          </div>
        ))}
      </div>
      <figcaption className='mt-2 flex justify-between text-xs text-muted-foreground' aria-hidden>
        <span>{label(data[0].date)}</span>
        {data.length > 1 ? <span>{label(data[data.length - 1].date)}</span> : null}
      </figcaption>
      <table className='sr-only'>
        <caption>Tickets sold per day</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.date}>
              <th scope='row'>{label(d.date)}</th>
              <td>{d.tickets}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
