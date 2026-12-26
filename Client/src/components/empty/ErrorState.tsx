import { CircleAlert, RotateCw } from 'lucide-react';

import EmptyState from '@/components/empty/EmptyState';
import { Button } from '@/components/ui/button';
import { toApiError } from '@/lib/apiError';

interface ErrorStateProps {
  error: unknown;
  onRetry?: () => void;
}

export default function ErrorState({ error, onRetry }: ErrorStateProps) {
  const { status, message } = toApiError(error);
  return (
    <div role='alert'>
      <EmptyState
        icon={<CircleAlert />}
        title={status === 404 ? 'We could not find this' : 'This did not load'}
        description={message}
        action={
          onRetry && status !== 404 ? (
            <Button variant='outline' size='lg' onClick={onRetry}>
              <RotateCw aria-hidden /> Try again
            </Button>
          ) : undefined
        }
      />
    </div>
  );
}
