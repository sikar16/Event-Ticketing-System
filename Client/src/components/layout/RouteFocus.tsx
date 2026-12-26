import { ScrollRestoration, useNavigation } from 'react-router';

/** Restores scroll and shows a thin bar while the next page loads. */
export default function RouteFocus() {
  const { state } = useNavigation();
  return (
    <>
      <ScrollRestoration />
      {state !== 'idle' ? (
        <div
          role='status'
          aria-label='Loading page'
          className='fixed inset-x-0 top-0 z-50 h-0.5 animate-pulse bg-primary'
        />
      ) : null}
    </>
  );
}
