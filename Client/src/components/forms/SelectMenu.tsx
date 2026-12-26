import { formControlInputClassName } from '@/components/forms/form-field-parts';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

export interface Option {
  value: string;
  label: string;
}

interface SelectMenuProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  className?: string;
}

// Radix keeps the empty value for "nothing chosen"; here it can be a real option such as "All".
const EMPTY = '__empty';

/** The app's dropdown. Arrow keys, typing ahead and Escape work as in a native one. */
export default function SelectMenu({
  label,
  value,
  onChange,
  options,
  className,
}: SelectMenuProps) {
  return (
    <Select value={value || EMPTY} onValueChange={(next) => onChange(next === EMPTY ? '' : next)}>
      <SelectTrigger
        aria-label={label}
        className={cn(
          formControlInputClassName({}),
          'h-12 shadow-none data-[size=default]:h-12 data-[state=open]:border-primary',
          className,
        )}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent position='popper' align='start' className='max-h-72'>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value || EMPTY}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
