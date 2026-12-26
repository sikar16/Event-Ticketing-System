import { z } from 'zod';

export const nameField = z
  .string()
  .trim()
  .min(2, 'Enter at least 2 characters.')
  .max(80, 'Use at most 80 characters.');
export const emailField = z.email('Enter a valid email address.');
export const newPasswordField = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(72, 'Use at most 72 characters.');
export const phoneField = z
  .string()
  .trim()
  .refine(
    (v) => v === '' || /^(?:\+?251|0)?[79]\d{8}$/.test(v.replace(/[\s()-]/g, '')),
    'Enter an Ethiopian mobile number, such as 0911 234 567.',
  );

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'Enter your password.'),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  name: nameField,
  email: emailField,
  phone: phoneField,
  password: newPasswordField,
  role: z.enum(['attendee', 'organizer']),
});
export type RegisterValues = z.infer<typeof registerSchema>;
