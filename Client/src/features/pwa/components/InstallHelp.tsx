import { Download, Share } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { install, type InstallWay } from '../install';

/** The button, or on iPhones the steps, because Safari has no button for it. */
export default function InstallHelp({ way, onDone }: { way: InstallWay; onDone?: () => void }) {
  if (way === 'ios') {
    return (
      <p className='text-sm text-muted-foreground'>
        In Safari, tap <Share className='inline size-4 align-[-3px]' aria-hidden /> Share, then “Add
        to Home Screen”.
      </p>
    );
  }
  return (
    <Button
      size='lg'
      onClick={async () => {
        await install();
        onDone?.();
      }}
    >
      <Download aria-hidden /> Install
    </Button>
  );
}
