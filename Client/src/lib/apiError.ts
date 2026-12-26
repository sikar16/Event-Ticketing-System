import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';

import type { ApiError } from '@/types/api';

export function toApiError(error: unknown): ApiError {
  if (error && typeof error === 'object' && 'code' in error && 'message' in error) {
    return error as ApiError;
  }
  return { status: 0, code: 'UNKNOWN', message: 'Something went wrong. Please try again.' };
}

export const getErrorMessage = (error: unknown) => toApiError(error).message;

/** Puts server validation under the matching inputs. Returns false when none matched. */
export function applyFieldErrors<T extends FieldValues>(
  error: unknown,
  methods: UseFormReturn<T, unknown, never> | UseFormReturn<T>,
  rename: Record<string, string> = {},
): boolean {
  const known = Object.keys(methods.getValues());
  let matched = false;
  for (const [field, message] of Object.entries(toApiError(error).fields ?? {})) {
    const name = rename[field] ?? field;
    if (!known.includes(name)) continue;
    (methods as UseFormReturn<T>).setError(name as Path<T>, { message }, { shouldFocus: !matched });
    matched = true;
  }
  return matched;
}
