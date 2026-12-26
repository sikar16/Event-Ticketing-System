import { Eye, EyeOff, Lock } from 'lucide-react';
import { useState } from 'react';
import { Controller, useFormContext } from 'react-hook-form';

import {
  formControlInlineIconClassName,
  formControlShellClassName,
  formControlShellInputClassName,
  formControlToggleIconClassName,
  FormFieldError,
  FormFieldHint,
  formFieldHtmlIds,
  FormFieldLabel,
  FormFieldRoot,
} from '@/components/forms/form-field-parts';

interface RHFPasswordFieldProps {
  name: string;
  label: string;
  isRequired?: boolean;
  hint?: string;
  showLeftIcon?: boolean;
  showRequiredMarker?: boolean;
  shellClassName?: string;
  labelClassName?: string;
}

const RHFPasswordField = ({
  name,
  label,
  isRequired = true,
  hint,
  showLeftIcon = true,
  showRequiredMarker = true,
  shellClassName,
  labelClassName,
  ...other
}: RHFPasswordFieldProps & React.InputHTMLAttributes<HTMLInputElement>) => {
  const { control, clearErrors } = useFormContext();
  const [showPassword, setShowPassword] = useState(false);
  const { controlId, errorId } = formFieldHtmlIds(name);

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState: { error } }) => (
        <FormFieldRoot>
          <FormFieldLabel
            htmlFor={controlId}
            label={label}
            isRequired={isRequired}
            showRequiredMarker={showRequiredMarker}
            className={labelClassName}
          />

          <div
            className={formControlShellClassName({ hasError: !!error, className: shellClassName })}
          >
            {showLeftIcon ? <Lock className={formControlInlineIconClassName} aria-hidden /> : null}

            <input
              id={controlId}
              type={showPassword ? 'text' : 'password'}
              placeholder='Enter Password'
              aria-invalid={!!error}
              aria-describedby={error ? errorId : undefined}
              className={formControlShellInputClassName}
              {...field}
              value={field.value ?? ''}
              onChange={(e) => {
                field.onChange(e.target.value);
                clearErrors(name);
              }}
              {...other}
            />

            <button
              type='button'
              onClick={() => setShowPassword((p) => !p)}
              className='-my-1 -mr-2.5 flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-foreground'
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? (
                <EyeOff className={formControlToggleIconClassName} aria-hidden />
              ) : (
                <Eye className={formControlToggleIconClassName} aria-hidden />
              )}
            </button>
          </div>

          {error ? (
            <FormFieldError id={errorId} message={error.message ?? ''} />
          ) : hint ? (
            <FormFieldHint message={hint} />
          ) : null}
        </FormFieldRoot>
      )}
    />
  );
};

export default RHFPasswordField;
