import type { Html5Qrcode } from 'html5-qrcode';
import { X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';

interface TicketScannerProps {
  onScan: (value: string) => void;
  onClose: () => void;
}

/**
 * Camera scanner, ported from Debora's TicketBarcodeScanner. The scan box is square because
 * our tickets carry QR codes. It stays mounted only while the camera is open.
 */
export default function TicketScanner({ onScan, onClose }: TicketScannerProps) {
  const regionId = `scanner-${useId().replace(/\W/g, '')}`;
  const onScanRef = useRef(onScan);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(true);

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    let cancelled = false;
    let scanner: Html5Qrcode | null = null;
    let last = { value: '', at: 0 };

    const stop = async () => {
      try {
        if (scanner?.isScanning) await scanner.stop();
        scanner?.clear();
      } catch {
        /* the camera is already gone */
      }
    };

    const start = async () => {
      try {
        if (!navigator.mediaDevices) {
          throw new Error('The camera needs a secure (HTTPS) address.');
        }
        const { Html5Qrcode: Scanner } = await import('html5-qrcode');
        if (cancelled) return;
        scanner = new Scanner(regionId, { verbose: false });
        await scanner.start(
          { facingMode: 'environment' },
          {
            fps: 12,
            qrbox: (width, height) => {
              const size = Math.max(50, Math.floor(Math.min(width, height) * 0.75));
              return { width: size, height: size };
            },
          },
          (decoded) => {
            const value = decoded.trim();
            const now = Date.now();
            if (!value || (value === last.value && now - last.at < 1800)) return;
            last = { value, at: now };
            onScanRef.current(value);
          },
          () => {
            /* a frame without a code */
          },
        );
        // The page may have closed the camera while the permission prompt was open.
        if (cancelled) await stop();
      } catch (caught) {
        if (cancelled) return;
        const text = caught instanceof Error ? `${caught.name} ${caught.message}` : String(caught);
        setError(
          /NotAllowed|Permission/i.test(text)
            ? 'Camera permission was denied. Allow it in the browser settings, or type the ticket number.'
            : /secure/i.test(text)
              ? 'The camera only works on a secure (HTTPS) address. Type the ticket number instead.'
              : 'The camera could not start. Type the ticket number instead.',
        );
      } finally {
        if (!cancelled) setStarting(false);
      }
    };

    const started = start();
    return () => {
      cancelled = true;
      void started.then(stop);
    };
  }, [regionId]);

  return (
    <section className='surface p-4' aria-label='Camera scanner'>
      <div className='mb-3 flex items-center justify-between gap-3'>
        <p className='text-sm'>
          {starting ? 'Starting the camera…' : 'Point at the QR code and hold steady.'}
        </p>
        <Button variant='outline' size='lg' onClick={onClose}>
          <X aria-hidden /> Close
        </Button>
      </div>
      {error ? (
        <p role='alert' className='rounded-lg bg-warning/10 p-3 text-sm text-warning'>
          {error}
        </p>
      ) : null}
      <div id={regionId} className='mx-auto max-w-md overflow-hidden rounded-lg' />
    </section>
  );
}
