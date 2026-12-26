import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useLocation } from 'react-router';

import SubmitButton from '@/components/button/SubmitButton';
import FormProvider from '@/components/forms/FormProvider';
import RHFEmailField from '@/components/forms/RHFEmailField';
import RHFPasswordField from '@/components/forms/RHFPasswordField';
import { getErrorMessage } from '@/lib/apiError';
import { useAppDispatch } from '@/store/hooks';
import { sessionStarted } from '@/store/slice/authSlice';

import { useLoginMutation } from '../api/authApi';
import AuthCard from '../components/AuthCard';
import { loginSchema, type LoginValues } from '../schemas/authSchemas';

export default function LoginPage() {
  const dispatch = useAppDispatch();
  const { search } = useLocation();
  const [login, { isLoading, error }] = useLoginMutation();
  const methods = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = methods.handleSubmit(async (values) => {
    const result = await login(values);
    if (result.data) dispatch(sessionStarted(result.data));
  });

  return (
    <AuthCard title='Log in' subtitle='Attendees, organizers and door staff all log in here.'>
      <FormProvider methods={methods} onSubmit={onSubmit}>
        <div className='space-y-4'>
          <RHFEmailField name='email' label='Email' autoComplete='email' />
          <RHFPasswordField name='password' label='Password' autoComplete='current-password' />
          {error ? (
            <p role='alert' className='text-sm text-destructive'>
              {getErrorMessage(error)}
            </p>
          ) : null}
          <SubmitButton isLoading={isLoading} className='w-full'>
            Log in
          </SubmitButton>
        </div>
      </FormProvider>
      <p className='mt-6 text-center text-sm text-muted-foreground'>
        New here?{' '}
        <Link to={`/register${search}`} className='font-semibold text-primary underline'>
          Create an account
        </Link>
      </p>
    </AuthCard>
  );
}
