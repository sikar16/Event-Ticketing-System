import { useNavigate } from 'react-router';
import { toast } from 'sonner';

import PageHeader from '@/components/layout/PageHeader';
import { getErrorMessage } from '@/lib/apiError';

import { useCreateEventMutation, usePublishEventMutation } from '../api/eventsApi';
import EventForm from '../components/EventForm';

export default function CreateEventPage() {
  const navigate = useNavigate();
  const [create, creating] = useCreateEventMutation();
  const [publish, publishing] = usePublishEventMutation();
  return (
    <>
      <PageHeader title='New event' subtitle='Nobody sees it until you publish.' />
      <EventForm
        isLoading={creating.isLoading || publishing.isLoading}
        onSave={async (input, andPublish) => {
          const event = await create(input).unwrap();
          if (andPublish) {
            try {
              await publish(event.id).unwrap();
              toast.success('Your event is live.');
            } catch (error) {
              // The draft exists now, so staying here would create a second one.
              toast.error(`Saved as a draft. ${getErrorMessage(error)}`);
            }
          } else {
            toast.success('Draft saved.');
          }
          await navigate(`/dashboard/events/${event.id}`);
        }}
      />
    </>
  );
}
