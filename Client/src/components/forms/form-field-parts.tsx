import type { ReactNode } from 'react';

import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

type FormFieldLabelProps = {
  htmlFor?: string;
  label: string;
  isRequired?: boolean;
  className?: string;
  /** When `isRequired` but false, omit the asterisk (field still validates as required). */
  showRequiredMarker?: boolean;
  /** When optional but false, omit the “(optional)” hint. */
  showOptionalHint?: boolean;
  onClick?: () => void;
};

const OPTIONAL_FALLBACK = '(optional)';

/** Labels and required/optional markers aligned with `globals.css` theme tokens. */
export function FormFieldLabel({
  htmlFor,
  label,
  isRequired = true,
  className,
  showRequiredMarker = true,
  showOptionalHint = true,
  onClick,
}: FormFieldLabelProps) {
  const optionalText = OPTIONAL_FALLBACK;

  return (
    <Label
      htmlFor={htmlFor}
      className={cn(
        'block font-medium leading-snug text-foreground',
        'text-[length:var(--form-label-text)]',
        className,
      )}
      onClick={onClick}
    >
      {label}
      {isRequired ? (
        showRequiredMarker ? (
          <span className='ml-0.5 text-destructive' aria-hidden='true'>
            *
          </span>
        ) : null
      ) : showOptionalHint ? (
        <span className='ml-1 text-xs font-normal text-muted-foreground'>{optionalText}</span>
      ) : null}
    </Label>
  );
}

type FormFieldErrorProps = {
  id: string;
  message: string;
  className?: string;
};

export function FormFieldError({ id, message, className }: FormFieldErrorProps) {
  return (
    <p
      id={id}
      className={cn(
        'mt-1 flex items-start gap-1.5 break-words text-xs text-destructive sm:mt-1.5',
        className,
      )}
      role='alert'
    >
      <span className='mt-1.5 size-1 shrink-0 rounded-full bg-destructive' aria-hidden='true' />
      {message}
    </p>
  );
}

export function FormFieldHint({ message, className }: { message: string; className?: string }) {
  return <p className={cn('mt-1 text-xs text-muted-foreground sm:mt-1.5', className)}>{message}</p>;
}

/** Default vertical spacing for label + control + error (matches `RHFTextField`). */
export const formFieldRootClassName = 'w-full min-w-0 space-y-[length:var(--form-field-gap)]';

export function FormFieldRoot({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <div className={cn(formFieldRootClassName, className)}>{children}</div>;
}

/** Stable ids for `aria-describedby` / `htmlFor` (handles nested field names). */
export function formFieldHtmlIds(fieldName: string) {
  const base = fieldName.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-');
  const controlId = `field-${base}`;
  const errorId = `${controlId}-error`;
  return { controlId, errorId };
}

const formControlBaseClassName =
  'w-full min-w-0 min-h-[length:var(--form-control-min-h)] border bg-card font-normal text-foreground transition-all duration-200 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/12';

const formControlSizeClassName =
  'rounded-[length:var(--form-control-radius)] px-[length:var(--form-control-px)] py-[length:var(--form-control-py)] text-[length:var(--form-control-text)] leading-normal';

const formControlPlaceholderClassName = 'placeholder:text-text-main-gray placeholder:text-sm';

/** Plain inputs (text, email, tel, time, etc.) */
export function formControlInputClassName(opts: {
  hasError?: boolean;
  hasLeftIcon?: boolean;
  hasRightIcon?: boolean;
  className?: string;
}) {
  return cn(
    formControlBaseClassName,
    formControlSizeClassName,
    formControlPlaceholderClassName,
    opts.hasError ? 'border-destructive' : 'border-input',
    opts.hasLeftIcon
      ? 'py-[length:var(--form-control-py)] pl-9 pr-[length:var(--form-control-px)] sm:pl-12'
      : null,
    opts.hasRightIcon
      ? 'py-[length:var(--form-control-py)] pl-[length:var(--form-control-px)] pr-9 sm:pr-12'
      : null,
    opts.className,
  );
}

export function formControlTextareaClassName(opts: { hasError?: boolean; className?: string }) {
  return cn(
    'min-h-[5.5rem] w-full min-w-0 resize-y sm:min-h-[6.5rem]',
    formControlBaseClassName,
    formControlSizeClassName,
    formControlPlaceholderClassName,
    opts.hasError ? 'border-destructive' : 'border-input',
    opts.className,
  );
}

/** Bordered row for password, phone, composite controls */
export function formControlShellClassName(opts: { hasError?: boolean; className?: string }) {
  return cn(
    'flex min-h-[length:var(--form-control-min-h)] min-w-0 items-center gap-[length:var(--form-shell-gap)] rounded-[length:var(--form-control-radius)] border bg-card px-[length:var(--form-shell-px)] py-[length:var(--form-shell-py)] transition-all focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/12',
    opts.hasError ? 'border-destructive' : 'border-input',
    opts.className,
  );
}

export const formControlShellInputClassName =
  'min-w-0 flex-1 border-0 bg-transparent py-1 text-[length:var(--form-control-text)] font-normal text-foreground outline-none placeholder:text-text-main-gray placeholder:text-sm';

export const formControlLeftIconClassName =
  'pointer-events-none absolute left-3 top-1/2 size-[length:var(--form-icon-size)] -translate-y-1/2 text-muted-foreground sm:left-4';

export const formControlInlineIconClassName =
  'size-[length:var(--form-icon-size)] shrink-0 text-text-main-gray';

export const formControlToggleIconClassName = 'size-[length:var(--form-icon-size)]';
