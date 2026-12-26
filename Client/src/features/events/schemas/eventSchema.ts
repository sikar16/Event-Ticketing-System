import { z } from 'zod';

import { resolveArt } from '@/lib/tilet/tilet';
import { fromLocalInput, toLocalInput } from '@/lib/util/format';

import type { EventInput, OrganizerEvent } from '../types';

const localTime = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/, 'Choose a date and time.')
  .transform((v) => v.slice(0, 16));

/** Mirrors the server's rules. Price is typed in birr and sent in cents. */
export const eventSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, 'Enter at least 3 characters.')
      .max(120, 'Use at most 120 characters.'),
    description: z.string().trim().max(5000, 'Use at most 5000 characters.'),
    venue: z.string().trim().min(2, 'Enter the venue.').max(160, 'Use at most 160 characters.'),
    art: z.string(),
    category_id: z.string(),
    starts: localTime,
    ends: localTime,
    price: z
      .string()
      .trim()
      .regex(/^\d+(\.\d{1,2})?$/, 'Enter an amount such as 350 or 99.50. Use 0 for a free event.')
      .refine((v) => Number(v) <= 1_000_000, 'The highest price is 1,000,000 ETB.'),
    capacity: z
      .string()
      .trim()
      .regex(/^\d+$/, 'Enter a whole number.')
      .refine((v) => Number(v) >= 1 && Number(v) <= 100_000, 'Enter a number from 1 to 100,000.'),
  })
  .refine((v) => v.ends > v.starts, {
    path: ['ends'],
    message: 'The end must be after the start.',
  });

export type EventFormValues = z.infer<typeof eventSchema>;

/** Server field → form field, for showing server errors in the right place. */
export const SERVER_FIELDS = {
  starts_at: 'starts',
  ends_at: 'ends',
  price_cents: 'price',
};

export function toInput(v: EventFormValues): EventInput {
  return {
    title: v.title,
    description: v.description,
    venue: v.venue,
    art: v.art,
    category_id: v.category_id || null,
    starts_at: fromLocalInput(v.starts),
    ends_at: fromLocalInput(v.ends),
    price_cents: Math.round(Number(v.price) * 100),
    capacity: Number(v.capacity),
  };
}

export function toFormValues(event?: OrganizerEvent): EventFormValues {
  if (!event) {
    return {
      title: '',
      description: '',
      venue: '',
      art: resolveArt('', String(Math.random())),
      category_id: '',
      starts: '',
      ends: '',
      price: '',
      capacity: '',
    };
  }
  return {
    title: event.title,
    description: event.description,
    venue: event.venue,
    art: resolveArt(event.art, event.id),
    category_id: event.category_id ?? '',
    starts: toLocalInput(event.starts_at),
    ends: toLocalInput(event.ends_at),
    price: String(event.price_cents / 100),
    capacity: String(event.capacity),
  };
}
