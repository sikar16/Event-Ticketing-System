import { CalendarPlus, Ticket } from 'lucide-react';
import { RadioGroup } from 'radix-ui';
import { useController } from 'react-hook-form';

const ROLES = [
  { value: 'attendee', label: 'Buy tickets', icon: Ticket },
  { value: 'organizer', label: 'Organize events', icon: CalendarPlus },
];

export default function RoleField({ name }: { name: string }) {
  const { field } = useController({ name });
  return (
    <div>
      <p className='mb-1.5 text-sm font-medium' aria-hidden>
        I want to
      </p>
      <RadioGroup.Root
        aria-label='I want to'
        value={field.value}
        onValueChange={field.onChange}
        className='grid grid-cols-2 gap-3'
      >
        {ROLES.map(({ value, label, icon: Icon }) => (
          <RadioGroup.Item
            key={value}
            value={value}
            className='flex min-h-20 flex-col items-start justify-between gap-2 rounded-lg border-2 p-3 text-left text-sm font-semibold transition-colors hover:border-ring data-[state=checked]:border-primary data-[state=checked]:bg-secondary'
          >
            <Icon className='size-5 text-primary' aria-hidden />
            {label}
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    </div>
  );
}
