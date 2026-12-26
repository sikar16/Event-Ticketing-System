import { CalendarClock } from 'lucide-react';
import { useState } from 'react';
import { useController } from 'react-hook-form';

import {
  formControlInputClassName,
  FormFieldError,
  formFieldHtmlIds,
  FormFieldLabel,
  FormFieldRoot,
} from '@/components/forms/form-field-parts';
import SelectMenu from '@/components/forms/SelectMenu';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { formatDateTime, fromLocalInput, toLocalInput } from '@/lib/util/format';
import { cn } from '@/lib/utils';

interface Props {
  name: string;
  label: string;
  /** The first day that can be chosen, as "YYYY-MM-DD…". Today when empty. */
  from?: string;
  /** The time a newly chosen day starts with. */
  defaultTime: string;
}

const two = (n: number) => String(n).padStart(2, '0');
const toDay = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const toDate = (day: string) => new Date(`${day.slice(0, 10)}T00:00:00`);
const options = (count: number, step: number) =>
  Array.from({ length: count / step }, (_, i) => ({ value: two(i * step), label: two(i * step) }));
const HOURS = options(24, 1);
const MINUTES = options(60, 5);

/** Date and time in event time (East Africa), kept as "YYYY-MM-DDTHH:mm". */
export default function RHFDateTimeField({ name, label, from, defaultTime }: Props) {
  const [open, setOpen] = useState(false);
  const {
    field: { ref, value: current, onBlur, onChange },
    fieldState,
  } = useController({ name });
  const { controlId, errorId } = formFieldHtmlIds(name);
  const value: string = current;
  const day = value.slice(0, 10);
  const [hour, minute] = (value.slice(11, 16) || defaultTime).split(':');
  const first = from?.slice(0, 10) || toLocalInput(new Date().toISOString()).slice(0, 10);
  const shown = value ? formatDateTime(fromLocalInput(value)) : 'Choose date and time';
  const set = (nextDay: string, h: string, m: string) => onChange(`${nextDay}T${h}:${m}`);
  const minutes = MINUTES.some((m) => m.value === minute)
    ? MINUTES
    : [...MINUTES, { value: minute, label: minute }].sort((a, b) => a.value.localeCompare(b.value));

  return (
    <FormFieldRoot>
      <FormFieldLabel htmlFor={controlId} label={label} />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger
          id={controlId}
          ref={ref}
          onBlur={onBlur}
          aria-label={`${label}: ${shown}`}
          aria-invalid={fieldState.invalid}
          aria-describedby={fieldState.error ? errorId : undefined}
          className={cn(
            formControlInputClassName({ hasError: fieldState.invalid }),
            'flex items-center gap-3 text-left',
            !value && 'text-sm text-muted-foreground',
          )}
        >
          <CalendarClock className='size-[18px] shrink-0 text-muted-foreground' aria-hidden />
          <span className='truncate'>{shown}</span>
        </DialogTrigger>
        <DialogContent className='w-fit max-w-[calc(100%-1.5rem)] gap-0 bg-card p-0'>
          <div className='border-b px-5 py-4'>
            <DialogTitle>{label}</DialogTitle>
            <DialogDescription>{value ? shown : 'East Africa Time'}</DialogDescription>
          </div>
          <Calendar
            mode='single'
            required
            weekStartsOn={1}
            selected={day ? toDate(day) : undefined}
            defaultMonth={toDate(day || first)}
            disabled={{ before: toDate(first) }}
            onSelect={(date) => set(toDay(date), hour, minute)}
            className='mx-auto p-4 [--cell-size:--spacing(10)]'
          />
          <div className='flex items-center gap-2 border-t p-4'>
            <SelectMenu
              label='Hour'
              value={hour}
              options={HOURS}
              onChange={(h) => set(day || first, h, minute)}
              className='w-20'
            />
            <span aria-hidden>:</span>
            <SelectMenu
              label='Minute'
              value={minute}
              options={minutes}
              onChange={(m) => set(day || first, hour, m)}
              className='w-20'
            />
            <Button type='button' size='lg' className='ml-auto' onClick={() => setOpen(false)}>
              Done
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {fieldState.error ? (
        <FormFieldError id={errorId} message={fieldState.error.message ?? ''} />
      ) : null}
    </FormFieldRoot>
  );
}
