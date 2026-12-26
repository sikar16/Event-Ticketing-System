import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import SubmitButton from '@/components/button/SubmitButton';
import FormProvider from '@/components/forms/FormProvider';
import RHFPasswordField from '@/components/forms/RHFPasswordField';
import RHFTextField from '@/components/forms/RHFTextField';
import PageHeader from '@/components/layout/PageHeader';
import { useChangePasswordMutation, useUpdateProfileMutation } from '@/features/auth/api/authApi';
import { nameField, newPasswordField, phoneField } from '@/features/auth/schemas/authSchemas';
import InstallHelp from '@/features/pwa/components/InstallHelp';
import { useInstallWay } from '@/features/pwa/install';
import { applyFieldErrors, getErrorMessage } from '@/lib/apiError';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { profileUpdated, sessionStarted } from '@/store/slice/authSlice';

const profileSchema = z.object({ name: nameField, phone: phoneField });
const passwordSchema = z.object({
  current_password: z.string().min(1, 'Enter your current password.'),
  new_password: newPasswordField,
});

export default function AccountPage() {
  const user = useAppSelector((s) => s.auth.user);
  const way = useInstallWay();
  return (
    <div className='mx-auto max-w-xl'>
      <PageHeader title='My account' subtitle={user?.email} />
      <div className='space-y-6'>
        <ProfileForm name={user?.name ?? ''} phone={user?.phone ?? ''} />
        <PasswordForm />
        {way ? (
          <section className='surface p-5'>
            <h2 className='text-lg'>Install the app</h2>
            <p className='mt-1 mb-4 text-sm text-muted-foreground'>
              Open GatePass from your home screen, like any other app.
            </p>
            <InstallHelp way={way} />
          </section>
        ) : null}
      </div>
    </div>
  );
}

function ProfileForm(defaults: z.infer<typeof profileSchema>) {
  const dispatch = useAppDispatch();
  const [update, { isLoading }] = useUpdateProfileMutation();
  const methods = useForm({ resolver: zodResolver(profileSchema), defaultValues: defaults });
  const onSubmit = methods.handleSubmit(async (values) => {
    const result = await update(values);
    if (result.data) {
      dispatch(profileUpdated(result.data));
      toast.success('Your details are saved.');
    } else if (!applyFieldErrors(result.error, methods)) toast.error(getErrorMessage(result.error));
  });
  return (
    <section className='surface p-5'>
      <h2 className='mb-4 text-lg'>Details</h2>
      <FormProvider methods={methods} onSubmit={onSubmit}>
        <div className='space-y-4'>
          <RHFTextField name='name' label='Full name' leftIcon='user' autoComplete='name' />
          <RHFTextField
            name='phone'
            label='Mobile number'
            isRequired={false}
            type='tel'
            leftIcon='phone'
            autoComplete='tel'
          />
          <SubmitButton isLoading={isLoading}>Save details</SubmitButton>
        </div>
      </FormProvider>
    </section>
  );
}

function PasswordForm() {
  const dispatch = useAppDispatch();
  const [change, { isLoading }] = useChangePasswordMutation();
  const methods = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: { current_password: '', new_password: '' },
  });
  const onSubmit = methods.handleSubmit(async (values) => {
    const result = await change(values);
    if (result.data) {
      dispatch(sessionStarted(result.data));
      methods.reset();
      toast.success('Password changed. Other devices are logged out.');
    } else if (!applyFieldErrors(result.error, methods)) toast.error(getErrorMessage(result.error));
  });
  return (
    <section className='surface p-5'>
      <h2 className='mb-4 text-lg'>Password</h2>
      <FormProvider methods={methods} onSubmit={onSubmit}>
        <div className='space-y-4'>
          <RHFPasswordField
            name='current_password'
            label='Current password'
            autoComplete='current-password'
          />
          <RHFPasswordField
            name='new_password'
            label='New password'
            hint='At least 8 characters.'
            autoComplete='new-password'
          />
          <SubmitButton isLoading={isLoading}>Change password</SubmitButton>
        </div>
      </FormProvider>
    </section>
  );
}
