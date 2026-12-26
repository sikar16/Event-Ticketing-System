import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import SubmitButton from '@/components/button/SubmitButton';
import FormDialog from '@/components/dialog/FormDialog';
import FormProvider from '@/components/forms/FormProvider';
import RHFEmailField from '@/components/forms/RHFEmailField';
import RHFPasswordField from '@/components/forms/RHFPasswordField';
import RHFTextField from '@/components/forms/RHFTextField';
import { applyFieldErrors, getErrorMessage } from '@/lib/apiError';

import { type StaffMember, useCreateStaffMutation, useUpdateStaffMutation } from '../api/staffApi';
import { createStaffSchema, editStaffSchema, type StaffFormValues } from '../schemas/staffSchema';

interface StaffFormDialogProps {
  /** Undefined adds a new person. */
  person?: StaffMember;
  onClose: () => void;
}

export default function StaffFormDialog({ person, onClose }: StaffFormDialogProps) {
  const [create, creating] = useCreateStaffMutation();
  const [update, updating] = useUpdateStaffMutation();
  const isEditing = !!person;
  const methods = useForm<StaffFormValues>({
    resolver: zodResolver(isEditing ? editStaffSchema : createStaffSchema),
    defaultValues: {
      name: person?.name ?? '',
      email: person?.email ?? '',
      phone: person?.phone ?? '',
      password: '',
    },
  });

  const onSubmit = methods.handleSubmit(async (data) => {
    const { email, password, name, phone } = data;
    const result = isEditing
      ? await update({ id: person.id, name, phone, ...(password && password !== '' ? { password } : {}) })
      : await create({ name, email, phone, password: password || '' });
    if (result.error) {
      if (!applyFieldErrors(result.error, methods)) toast.error(getErrorMessage(result.error));
      return;
    }
    toast.success(isEditing ? 'Changes saved.' : 'Login created. Now assign them to an event.');
    onClose();
  });

  return (
    <FormDialog
      open
      onOpenChange={onClose}
      title={person ? `Edit ${person.name}` : 'Add door staff'}
      description={
        person
          ? 'Leave the password empty to keep it.'
          : 'They log in with this email and password. Share the password with them yourself.'
      }
    >
      <FormProvider methods={methods} onSubmit={onSubmit}>
        <div className='space-y-4'>
          <RHFTextField name='name' label='Full name' leftIcon='user' />
          <RHFEmailField name='email' label='Email' readOnly={Boolean(person)} />
          <RHFTextField
            name='phone'
            label='Mobile number'
            isRequired={false}
            type='tel'
            leftIcon='phone'
            placeholder='0911 234 567'
          />
          <RHFPasswordField
            name='password'
            label={person ? 'New password' : 'Password'}
            isRequired={!person}
            hint='At least 8 characters.'
            autoComplete='new-password'
          />
          <SubmitButton isLoading={creating.isLoading || updating.isLoading} className='w-full'>
            {person ? 'Save changes' : 'Create login'}
          </SubmitButton>
        </div>
      </FormProvider>
    </FormDialog>
  );
}
