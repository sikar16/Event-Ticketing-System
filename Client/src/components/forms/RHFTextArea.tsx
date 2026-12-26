import { Controller, useFormContext } from 'react-hook-form';

import {
  formControlTextareaClassName,
  FormFieldError,
  formFieldHtmlIds,
  FormFieldLabel,
  FormFieldRoot,
} from '@/components/forms/form-field-parts';

interface RHFTextAreaProps {
  name: string;
  label: string;
  isRequired?: boolean;
  rows?: number;
}

type CombinedProps = RHFTextAreaProps & React.TextareaHTMLAttributes<HTMLTextAreaElement>;

export default function RHFTextArea({
  name,
  label,
  isRequired = true,
  rows = 3,
  ...other
}: CombinedProps) {
  const { control, clearErrors } = useFormContext();
  const { controlId, errorId } = formFieldHtmlIds(name);

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState: { error } }) => (
        <FormFieldRoot>
          {label ? (
            <FormFieldLabel htmlFor={controlId} label={label} isRequired={isRequired} />
          ) : null}

          <textarea
            id={controlId}
            rows={rows}
            aria-invalid={!!error}
            aria-describedby={error ? errorId : undefined}
            {...field}
            value={field.value ?? ''}
            onChange={(e) => {
              field.onChange(e.target.value);
              clearErrors(name);
            }}
            className={formControlTextareaClassName({
              hasError: !!error,
              className: 'field-sizing-content min-h-28 resize-none',
            })}
            {...other}
          />

          {error ? <FormFieldError id={errorId} message={error.message ?? ''} /> : null}
        </FormFieldRoot>
      )}
    />
  );
}
