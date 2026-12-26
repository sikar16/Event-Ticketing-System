import { Plus, UsersRound } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import StatusBadge from '@/components/badge/StatusBadge';
import ConfirmDialog from '@/components/dialog/ConfirmDialog';
import EmptyState from '@/components/empty/EmptyState';
import PageHeader from '@/components/layout/PageHeader';
import DataTable, { type Column } from '@/components/table/DataTable';
import { Button } from '@/components/ui/button';
import { getErrorMessage } from '@/lib/apiError';

import { type StaffMember, useStaffQuery, useUpdateStaffMutation } from '../api/staffApi';
import StaffFormDialog from '../components/StaffFormDialog';

export default function StaffPage() {
  const query = useStaffQuery();
  const [editing, setEditing] = useState<StaffMember | 'new' | null>(null);
  const [deactivating, setDeactivating] = useState<StaffMember | null>(null);
  const [update, { isLoading }] = useUpdateStaffMutation();

  const setActive = async (person: StaffMember, active: boolean) => {
    const result = await update({ id: person.id, is_active: active });
    if (result.error) {
      toast.error(getErrorMessage(result.error));
      return;
    }
    setDeactivating(null);
    toast.success(active ? `${person.name} can log in again.` : `${person.name} is logged out.`);
  };

  const columns: Column<StaffMember>[] = [
    { header: 'Name', cell: (s) => s.name },
    { header: 'Email', cell: (s) => <span className='break-all'>{s.email}</span> },
    { header: 'Events', cell: (s) => s.event_count },
    { header: 'Status', cell: (s) => <StatusBadge status={s.is_active ? 'active' : 'inactive'} /> },
    {
      header: '',
      className: 'text-right',
      cell: (s) => (
        <span className='flex justify-end gap-2'>
          <Button variant='outline' onClick={() => setEditing(s)}>
            Edit<span className='sr-only'> {s.name}</span>
          </Button>
          {s.is_active ? (
            <Button variant='destructive' onClick={() => setDeactivating(s)}>
              Deactivate<span className='sr-only'> {s.name}</span>
            </Button>
          ) : (
            <Button variant='outline' disabled={isLoading} onClick={() => setActive(s, true)}>
              Activate<span className='sr-only'> {s.name}</span>
            </Button>
          )}
        </span>
      ),
    },
  ];
  const addButton = (
    <Button size='lg' onClick={() => setEditing('new')}>
      <Plus aria-hidden /> Add door staff
    </Button>
  );

  return (
    <>
      <PageHeader
        title='Door staff'
        subtitle='They can check tickets, only for events you assign them to.'
        actions={addButton}
      />
      <DataTable
        caption='Door staff'
        columns={columns}
        query={query}
        empty={
          <EmptyState
            icon={<UsersRound />}
            title='No door staff yet'
            description='Create a login for each person who checks tickets at the entrance.'
            action={addButton}
          />
        }
      />
      {editing ? (
        <StaffFormDialog
          person={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      ) : null}
      <ConfirmDialog
        open={deactivating !== null}
        onOpenChange={(open) => !open && setDeactivating(null)}
        title={`Deactivate ${deactivating?.name ?? ''}?`}
        description='They are logged out at once and cannot check tickets until you activate them again.'
        confirmLabel='Deactivate'
        destructive
        isLoading={isLoading}
        onConfirm={() => deactivating && setActive(deactivating, false)}
      />
    </>
  );
}
