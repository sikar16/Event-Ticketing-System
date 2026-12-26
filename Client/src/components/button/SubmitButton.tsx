import { LoaderCircle } from 'lucide-react';
import type { ComponentProps } from 'react';

import { Button } from '@/components/ui/button';

type SubmitButtonProps = ComponentProps<typeof Button> & { isLoading?: boolean };

/** Shows a spinner and blocks a second click while the request runs. */
export default function SubmitButton({
  isLoading = false,
  disabled,
  children,
  size = 'lg',
  type = 'submit',
  ...props
}: SubmitButtonProps) {
  return (
    <Button
      type={type}
      size={size}
      disabled={disabled || isLoading}
      aria-busy={isLoading}
      {...props}
    >
      {isLoading ? <LoaderCircle className='animate-spin' aria-hidden /> : null}
      {children}
    </Button>
  );
}
