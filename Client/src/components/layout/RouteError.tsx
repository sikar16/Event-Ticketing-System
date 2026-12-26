import { Compass } from 'lucide-react';
import { Link } from 'react-router';

import EmptyState from '@/components/empty/EmptyState';
import { Button } from '@/components/ui/button';

export function NotFoundPage() {
  return (
    <EmptyState
      icon={<Compass />}
      title='Page not found'
      description='The address may be wrong, or the page has moved.'
      action={
        <Button asChild size='lg'>
          <Link to='/'>Go to the home page</Link>
        </Button>
      }
    />
  );
}

/** Shown when a page crashes or its code cannot be downloaded (for example after an update). */
export default function RouteError() {
  return (
    <EmptyState
      title='This page could not be opened'
      description='Check your connection and reload the page.'
      action={
        <Button size='lg' onClick={() => window.location.reload()}>
          Reload
        </Button>
      }
    />
  );
}
