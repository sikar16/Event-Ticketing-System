import { zodResolver } from '@hookform/resolvers/zod';
import type { ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useBlocker } from 'react-router';
import { toast } from 'sonner';

import SubmitButton from '@/components/button/SubmitButton';
import ConfirmDialog from '@/components/dialog/ConfirmDialog';
import { FormFieldHint } from '@/components/forms/form-field-parts';
import FormProvider from '@/components/forms/FormProvider';
import RHFDateTimeField from '@/components/forms/RHFDateTimeField';
import RHFTextArea from '@/components/forms/RHFTextArea';
import RHFTextField from '@/components/forms/RHFTextField';
import { useCategoriesQuery } from '@/features/categories/api/categoriesApi';
import { applyFieldErrors, getErrorMessage } from '@/lib/apiError';
import { fromLocalInput } from '@/lib/util/format';

import {
  type EventFormValues,
  eventSchema,
  SERVER_FIELDS,
  toFormValues,
  toInput,
} from '../schemas/eventSchema';
import type { EventInput, OrganizerEvent } from '../types';
import ArtField from './ArtField';
import CategoryField from './CategoryField';
import EventCard from './EventCard';

interface EventFormProps {
  event?: OrganizerEvent;
  isLoading: boolean;
  /** Throws the API error on failure, so it can be shown on the form. */
  onSave: (input: EventInput, publish: boolean) => Promise<void>;
}

export default function EventForm({ event, isLoading, onSave }: EventFormProps) {
  const methods = useForm<EventFormValues>({
    resolver: zodResolver(eventSchema),
    defaultValues: toFormValues(event),
  });
  const starts = useWatch({ control: methods.control, name: 'starts' });
  const { isDirty, isSubmitting } = methods.formState;
  const committed = event ? event.sold_count + event.reserved_count : 0;
  const isPublished = event?.status === 'published';
  const blocker = useBlocker(isDirty && !isSubmitting);

  const submit = (publish: boolean) =>
    methods.handleSubmit(async (values) => {
      try {
        await onSave(toInput(values), publish);
      } catch (error) {
        if (!applyFieldErrors(error, methods, SERVER_FIELDS)) toast.error(getErrorMessage(error));
      }
    });

  return (
    <FormProvider methods={methods} onSubmit={submit(false)}>
      <div className='grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]'>
        <div className='space-y-6'>
          <Section title='Details'>
            <RHFTextField name='title' label='Title' placeholder='Addis Jazz Night' />
            <CategoryField name='category_id' />
            <RHFTextArea
              name='description'
              label='Description'
              isRequired={false}
              rows={5}
              placeholder='What should people expect?'
            />
          </Section>
          <Section title='Tilet design'>
            <p className='-mt-2 text-sm text-muted-foreground'>
              The woven border shown on the event page and on every ticket.
            </p>
            <ArtField name='art' />
          </Section>
          <Section title='When and where'>
            <RHFTextField
              name='venue'
              label='Venue'
              placeholder='Ghion Hotel Garden, Addis Ababa'
            />
            <div className='grid gap-4 sm:grid-cols-2'>
              <RHFDateTimeField name='starts' label='Starts' defaultTime='18:00' />
              <RHFDateTimeField name='ends' label='Ends' from={starts} defaultTime='21:00' />
            </div>
            <FormFieldHint message='East Africa Time.' />
          </Section>
          <Section title='Tickets'>
            <div className='grid items-start gap-4 sm:grid-cols-2'>
              <div>
                <RHFTextField
                  name='price'
                  label='Price (ETB)'
                  inputMode='decimal'
                  placeholder='350'
                  readOnly={committed > 0}
                />
                <FormFieldHint
                  message={
                    committed > 0
                      ? 'Locked: tickets are already sold or held.'
                      : 'Use 0 for a free event.'
                  }
                />
              </div>
              <div>
                <RHFTextField
                  name='capacity'
                  label='Number of tickets'
                  inputMode='numeric'
                  placeholder='200'
                />
                {committed > 0 ? (
                  <FormFieldHint message={`At least ${committed}: already sold or held.`} />
                ) : null}
              </div>
            </div>
          </Section>
          <div className='flex flex-wrap gap-3'>
            {isPublished ? (
              <SubmitButton isLoading={isLoading}>Save changes</SubmitButton>
            ) : (
              <>
                <SubmitButton type='button' isLoading={isLoading} onClick={submit(true)}>
                  Save and publish
                </SubmitButton>
                <SubmitButton variant='outline' disabled={isLoading}>
                  Save as draft
                </SubmitButton>
              </>
            )}
          </div>
        </div>
        <Preview event={event} />
      </div>
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        onOpenChange={() => blocker.reset?.()}
        title='Leave without saving?'
        description='Your changes to this event will be lost.'
        confirmLabel='Leave'
        cancelLabel='Keep editing'
        destructive
        onConfirm={() => blocker.proceed?.()}
      />
    </FormProvider>
  );
}

/** The catalogue card, updated while typing. */
function Preview({ event }: { event?: OrganizerEvent }) {
  const values = useWatch<EventFormValues>() as EventFormValues;
  const { data: categories } = useCategoriesQuery();
  const category = categories?.find((c) => c.id === values.category_id);
  const taken = event ? event.sold_count + event.reserved_count : 0;
  return (
    <aside aria-label='Preview' className='sticky top-8 hidden xl:block'>
      <p className='mb-3 text-sm font-medium text-muted-foreground'>What visitors will see</p>
      <EventCard
        id='preview'
        title={values.title || 'Your event'}
        venue={values.venue || 'Venue'}
        startsAt={values.starts ? fromLocalInput(values.starts) : ''}
        priceCents={Math.round((Number(values.price) || 0) * 100)}
        currency='ETB'
        art={values.art}
        available={Math.max(0, (Number(values.capacity) || 100) - taken)}
        categoryName={category?.name ?? null}
        categoryIcon={category?.icon ?? null}
      />
    </aside>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className='space-y-4 surface p-5'>
      <h2 className='text-lg'>{title}</h2>
      {children}
    </section>
  );
}
