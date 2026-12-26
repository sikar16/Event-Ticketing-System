import { useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';

import ErrorState from '@/components/empty/ErrorState';
import PageHeader from '@/components/layout/PageHeader';
import { Skeleton } from '@/components/ui/skeleton';
import { getErrorMessage } from '@/lib/apiError';

import { useMyEventQuery, usePublishEventMutation, useUpdateEventMutation } from '../api/eventsApi';
import EventForm from '../components/EventForm';

export default function EditEventPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  // Fresh counters matter here: they decide what may still change.
  const { data: event, error, refetch } = useMyEventQuery(id, { refetchOnMountOrArgChange: true });
  const [update, updating] = useUpdateEventMutation();
  const [publish, publishing] = usePublishEventMutation();

  if (!event && error) return <ErrorState error={error} onRetry={refetch} />;
  return (
    <>
      <PageHeader title='Edit event' subtitle={event?.title} />
      {event ? (
        <EventForm
          key={event.id}
          event={event}
          isLoading={updating.isLoading || publishing.isLoading}
          onSave={async (input, andPublish) => {
            await update({ id, ...input }).unwrap();
            if (andPublish) {
              try {
                await publish(id).unwrap();
                toast.success('Your event is live.');
              } catch (publishError) {
                toast.error(`Changes saved. ${getErrorMessage(publishError)}`);
              }
            } else {
              toast.success('Changes saved.');
            }
            await navigate(`/dashboard/events/${id}`);
          }}
        />
      ) : (
        <Skeleton className='h-96 max-w-2xl' />
      )}
    </>
  );
}
