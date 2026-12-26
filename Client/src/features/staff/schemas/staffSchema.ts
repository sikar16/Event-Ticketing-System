import { z } from 'zod';

import {
  emailField,
  nameField,
  newPasswordField,
  phoneField,
} from '@/features/auth/schemas/authSchemas';

export const createStaffSchema = z.object({
  name: nameField,
  email: emailField,
  phone: phoneField,
  password: newPasswordField,
});

/** When editing, an empty password means "keep the current one". */
export const editStaffSchema = createStaffSchema.extend({
  password: z.union([z.literal(''), newPasswordField]),
});

export type StaffFormValues = z.infer<typeof createStaffSchema> | z.infer<typeof editStaffSchema>;
