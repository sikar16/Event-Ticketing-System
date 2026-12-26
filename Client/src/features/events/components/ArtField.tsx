import { RadioGroup } from 'radix-ui';
import type { ReactNode } from 'react';
import { useController } from 'react-hook-form';

import EventArt from '@/components/art/EventArt';
import { COLOURS, PATTERNS, splitArt } from '@/lib/tilet/tilet';

const patterns = Object.entries(PATTERNS);
const colours = Object.entries(COLOURS);

/** Lets the organizer choose the woven border shown on the event's pages and tickets. */
export default function ArtField({ name }: { name: string }) {
  const { field } = useController({ name });
  const { pattern, colours: colour } = splitArt(field.value) ?? {
    pattern: 'diamond',
    colours: 'wine',
  };
  return (
    <div className='space-y-5'>
      <EventArt art={field.value} className='h-32 rounded-lg border' />
      <Choices
        label='Pattern'
        value={pattern}
        onChange={(next) => field.onChange(`${next}-${colour}`)}
        className='grid grid-cols-3 gap-2 sm:grid-cols-5'
      >
        {patterns.map(([key, { label }]) => (
          <Choice key={key} value={key} label={label}>
            <EventArt
              art={`${key}-${colour}`}
              view='motif'
              className='h-14 w-full rounded-md bg-size-[56px]!'
            />
          </Choice>
        ))}
      </Choices>
      <Choices
        label='Colours'
        value={colour}
        onChange={(next) => field.onChange(`${pattern}-${next}`)}
        className='grid grid-cols-2 gap-2 sm:grid-cols-4'
      >
        {colours.map(([key, { label, ground, a, b, c }]) => (
          <Choice key={key} value={key} label={label}>
            <span className='flex h-8 w-full overflow-hidden rounded-md border' aria-hidden>
              {[ground, a, b, c].map((shade, i) => (
                <span key={shade} style={{ background: shade, flexGrow: i === 0 ? 3 : 1 }} />
              ))}
            </span>
          </Choice>
        ))}
      </Choices>
    </div>
  );
}

interface ChoicesProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  className: string;
  children: ReactNode;
}

function Choices({ label, value, onChange, className, children }: ChoicesProps) {
  return (
    <div>
      <p className='mb-2 text-sm font-medium' aria-hidden>
        {label}
      </p>
      <RadioGroup.Root
        aria-label={label}
        value={value}
        onValueChange={onChange}
        className={className}
      >
        {children}
      </RadioGroup.Root>
    </div>
  );
}

function Choice(props: { value: string; label: string; children: ReactNode }) {
  return (
    <RadioGroup.Item
      value={props.value}
      className='flex flex-col items-center gap-1.5 rounded-lg border-2 p-1.5 text-xs font-medium transition-colors hover:border-ring data-[state=checked]:border-primary data-[state=checked]:bg-secondary'
    >
      {props.children}
      {props.label}
    </RadioGroup.Item>
  );
}
