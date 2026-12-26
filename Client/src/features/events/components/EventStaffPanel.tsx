import { UsersRound } from 'lucide-react';
import { Link } from 'react-router';
import { toast } from 'sonner';

import EmptyState from '@/components/empty/EmptyState';
import ErrorState from '@/components/empty/ErrorState';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useEventStaffQuery,
  useSetEventStaffMutation,
  useStaffQuery,
} from '@/features/staff/api/staffApi';
import { getErrorMessage } from '@/lib/apiError';

export default function EventStaffPanel({ eventId }: { eventId: string }) {
  const staff = useStaffQuery();
  const assigned = useEventStaffQuery(eventId);
  const [save, { isLoading }] = useSetEventStaffMutation();

  if (staff.error || assigned.error) {
    return (
      <ErrorState
        error={staff.error ?? assigned.error}
        onRetry={() => {
          staff.refetch();
          assigned.refetch();
        }}
      />
    );
  }
  if (!staff.data || !assigned.data) return <Skeleton className='h-40' />;
  if (staff.data.length === 0) {
    return (
      <EmptyState
        icon={<UsersRound />}
        title='No door staff yet'
        description='Create a login for each person at the door, then assign them here.'
        action={
          <Button asChild size='lg'>
            <Link to='/dashboard/staff'>Add door staff</Link>
          </Button>
        }
      />
    );
  }

  const ids = new Set(assigned.data.map((s) => s.id));
  const toggle = async (id: string, on: boolean) => {
    const next = on ? [...ids, id] : [...ids].filter((x) => x !== id);
    const result = await save({ eventId, userIds: next });
    if (result.error) toast.error(getErrorMessage(result.error));
  };

  return (
    <fieldset disabled={isLoading || assigned.isFetching}>
      <legend className='mb-3 text-sm text-muted-foreground'>
        Ticked people can check tickets for this event.
      </legend>
      <ul className='divide-y'>
        {staff.data.map((person) => (
          <li key={person.id}>
            <label className='flex min-h-14 cursor-pointer items-center gap-3 py-2'>
              <Checkbox
                className='size-5'
                checked={ids.has(person.id)}
                onCheckedChange={(on) => toggle(person.id, on === true)}
              />
              <span className='min-w-0'>
                <span className='block font-medium'>
                  {person.name}
                  {person.is_active ? '' : ' (deactivated)'}
                </span>
                <span className='block truncate text-sm text-muted-foreground'>{person.email}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
