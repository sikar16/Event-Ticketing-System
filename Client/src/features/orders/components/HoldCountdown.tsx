import { Clock } from 'lucide-react';
import { useEffect, useState } from 'react';

export default function HoldCountdown({ expiresAt }: { expiresAt: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.floor((Date.parse(expiresAt) - now) / 1000));
  return (
    <p className='flex items-center justify-center gap-2 text-sm text-muted-foreground'>
      <Clock className='size-4' aria-hidden />
      {seconds > 0 ? (
        <span>
          Your seats are held for{' '}
          <span className='font-semibold tabular-nums'>
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
          </span>
        </span>
      ) : (
        'The hold on your seats has run out.'
      )}
    </p>
  );
}
