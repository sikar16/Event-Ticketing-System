import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useLocation } from 'react-router';
import { toast } from 'sonner';

import SubmitButton from '@/components/button/SubmitButton';
import FormProvider from '@/components/forms/FormProvider';
import RHFEmailField from '@/components/forms/RHFEmailField';
import RHFPasswordField from '@/components/forms/RHFPasswordField';
import RHFTextField from '@/components/forms/RHFTextField';
import { applyFieldErrors, getErrorMessage } from '@/lib/apiError';
import { useAppDispatch } from '@/store/hooks';
import { sessionStarted } from '@/store/slice/authSlice';

import { useRegisterMutation } from '../api/authApi';
import AuthCard from '../components/AuthCard';
import RoleField from '../components/RoleField';
import { registerSchema, type RegisterValues } from '../schemas/authSchemas';

export default function RegisterPage() {
  const dispatch = useAppDispatch();
  const { search } = useLocation();
  const [register, { isLoading }] = useRegisterMutation();
  const methods = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      password: '',
      role: new URLSearchParams(search).get('role') === 'organizer' ? 'organizer' : 'attendee',
    },
  });

  const onSubmit = methods.handleSubmit(async (values) => {
    const result = await register(values);
    if (result.data) dispatch(sessionStarted(result.data));
    else if (!applyFieldErrors(result.error, methods)) toast.error(getErrorMessage(result.error));
  });

  return (
    <AuthCard title='Create an account' subtitle='It takes less than a minute.'>
      <FormProvider methods={methods} onSubmit={onSubmit}>
        <div className='space-y-4'>
          <RoleField name='role' />
          <RHFTextField name='name' label='Full name' leftIcon='user' autoComplete='name' />
          <RHFEmailField name='email' label='Email' autoComplete='email' />
          <RHFTextField
            name='phone'
            label='Mobile number'
            isRequired={false}
            leftIcon='phone'
            type='tel'
            autoComplete='tel'
            placeholder='0911 234 567'
          />
          <RHFPasswordField
            name='password'
            label='Password'
            hint='At least 8 characters.'
            autoComplete='new-password'
          />
          <SubmitButton isLoading={isLoading} className='w-full'>
            Create account
          </SubmitButton>
        </div>
      </FormProvider>
      <p className='mt-6 text-center text-sm text-muted-foreground'>
        Already registered?{' '}
        <Link to={`/login${search}`} className='font-semibold text-primary underline'>
          Log in
        </Link>
      </p>
    </AuthCard>
  );
}
