import { Camera, ScanLine, Volume2, WifiOff } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';

import StatusBadge from '@/components/badge/StatusBadge';
import SubmitButton from '@/components/button/SubmitButton';
import EmptyState from '@/components/empty/EmptyState';
import ErrorState from '@/components/empty/ErrorState';
import { formControlInputClassName } from '@/components/forms/form-field-parts';
import SelectMenu from '@/components/forms/SelectMenu';
import PageHeader from '@/components/layout/PageHeader';
import ProgressBar from '@/components/layout/ProgressBar';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { getErrorMessage } from '@/lib/apiError';
import { formatDate, formatTime } from '@/lib/util/format';

import {
  type CheckinResult,
  type DoorEvent,
  useDoorEventsQuery,
  useDoorSummaryQuery,
  useRecentCheckinsQuery,
  useVerifyTicketMutation,
} from '../api/checkinApi';
import TicketScanner from '../components/TicketScanner';
import VerifyResult from '../components/VerifyResult';
import { normalizeTicketScan } from '../utils/ticketScan';
import { playVerifySound } from '../utils/verifySound';

const EVENT_KEY = 'gatepass.door-event';

export default function VerifyPage() {
  const { data: events, error, refetch } = useDoorEventsQuery();
  const [params, setParams] = useSearchParams();
  const wanted = params.get('event') ?? localStorage.getItem(EVENT_KEY);
  const event = events?.find((e) => e.id === wanted) ?? events?.[0];

  return (
    <div className='mx-auto max-w-2xl'>
      <PageHeader
        title='Verify ticket'
        subtitle='Scan with the camera or a barcode reader, or type the number.'
        actions={
          <Button variant='outline' size='lg' onClick={() => playVerifySound('VALID')}>
            <Volume2 aria-hidden /> Test sound
          </Button>
        }
      />
      {!events && error ? <ErrorState error={error} onRetry={refetch} /> : null}
      {!events && !error ? <Skeleton className='h-80 rounded-xl' /> : null}
      {events && !event ? (
        <EmptyState
          icon={<ScanLine />}
          title='No events to check'
          description='Published events you own or are assigned to appear here.'
        />
      ) : null}
      {events && event ? (
        <div className='space-y-4'>
          <EventPicker
            events={events}
            value={event.id}
            onChange={(id) => {
              localStorage.setItem(EVENT_KEY, id);
              setParams({ event: id }, { replace: true });
            }}
          />
          {/* A new event starts with a clean slate. */}
          <Gate key={event.id} eventId={event.id} />
        </div>
      ) : null}
    </div>
  );
}

interface EventPickerProps {
  events: DoorEvent[];
  value: string;
  onChange: (id: string) => void;
}

function EventPicker({ events, value, onChange }: EventPickerProps) {
  return (
    <div className='space-y-1.5'>
      <p className='text-sm font-medium' aria-hidden>
        Event at this door
      </p>
      <SelectMenu
        label='Event at this door'
        value={value}
        onChange={onChange}
        options={events.map((e) => ({
          value: e.id,
          label: `${e.title} · ${formatDate(e.starts_at)}`,
        }))}
      />
    </div>
  );
}

function Gate({ eventId }: { eventId: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const last = useRef({ value: '', at: 0 });
  const busy = useRef(false);
  const [text, setText] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [result, setResult] = useState<CheckinResult | null>(null);
  const [failure, setFailure] = useState('');
  const [verify, { isLoading }] = useVerifyTicketMutation();

  useEffect(() => {
    // Hardware scanners type into whatever has focus, so the field takes it back every time.
    if (!cameraOpen && !isLoading) inputRef.current?.focus();
  }, [cameraOpen, isLoading, result]);

  const lookup = useCallback(
    async (raw: string) => {
      const ticketNumber = normalizeTicketScan(raw);
      const now = Date.now();
      if (!ticketNumber || busy.current) return;
      if (ticketNumber === last.current.value && now - last.current.at < 1200) return;
      last.current = { value: ticketNumber, at: now };
      busy.current = true;
      setFailure('');
      setResult(null);
      setText(ticketNumber);
      const response = await verify({ eventId, ticketNumber });
      busy.current = false;
      if (response.error) {
        // Not a refusal: we do not know. The number stays in the field for another try.
        last.current = { value: '', at: 0 };
        setFailure(getErrorMessage(response.error));
        setCameraOpen(false);
        playVerifySound('INVALID');
        return;
      }
      setResult(response.data);
      setText('');
      setCameraOpen(false);
      playVerifySound(response.data.code);
      navigator.vibrate?.(response.data.valid ? 100 : [100, 80, 100, 80, 200]);
    },
    [eventId, verify],
  );

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void lookup(text);
  };

  return (
    <>
      <DoorCounter eventId={eventId} />
      {cameraOpen ? (
        <TicketScanner onScan={lookup} onClose={() => setCameraOpen(false)} />
      ) : (
        <form onSubmit={onSubmit} className='space-y-3 surface p-4 sm:p-5'>
          <label className='block text-sm font-medium'>
            Ticket number
            <input
              ref={inputRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onFocus={(e) => e.target.select()}
              readOnly={isLoading}
              placeholder='TK-XXXX-XXXX-XXXX-XXXX'
              autoComplete='off'
              autoCapitalize='characters'
              spellCheck={false}
              className={formControlInputClassName({ className: 'mt-1.5 h-14 font-mono text-lg' })}
            />
          </label>
          <div className='grid grid-cols-2 gap-3'>
            <SubmitButton isLoading={isLoading} disabled={!text.trim()} className='h-12 text-base'>
              Verify
            </SubmitButton>
            <Button
              type='button'
              variant='outline'
              className='h-12 text-base'
              disabled={isLoading}
              onClick={() => setCameraOpen(true)}
            >
              <Camera aria-hidden /> Scan
            </Button>
          </div>
        </form>
      )}
      <div aria-live='assertive'>
        {result ? <VerifyResult result={result} /> : null}
        {failure ? (
          <div className='rounded-xl border-2 border-dashed border-warning bg-card p-5 text-center'>
            <WifiOff className='mx-auto size-8 text-warning' aria-hidden />
            <p className='mt-2 text-lg font-semibold'>Ticket not checked</p>
            <p className='text-sm text-muted-foreground'>{failure}</p>
          </div>
        ) : null}
        {!result && !failure && !cameraOpen ? (
          <p className='rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground'>
            {isLoading ? 'Checking…' : 'Waiting for a scan'}
          </p>
        ) : null}
      </div>
      <RecentScans eventId={eventId} />
    </>
  );
}

function DoorCounter({ eventId }: { eventId: string }) {
  const { data } = useDoorSummaryQuery(eventId, { pollingInterval: 15_000 });
  return (
    <div className='space-y-2 surface p-4'>
      <p className='text-sm text-muted-foreground'>
        <strong className='text-lg text-foreground tabular-nums'>{data?.checked_in ?? '–'}</strong>{' '}
        of <span className='tabular-nums'>{data?.sold ?? '–'}</span> checked in
      </p>
      <ProgressBar value={data?.checked_in ?? 0} max={data?.sold ?? 0} label='Checked in' />
    </div>
  );
}

function RecentScans({ eventId }: { eventId: string }) {
  const { data } = useRecentCheckinsQuery(eventId, { pollingInterval: 15_000 });
  if (!data || data.length === 0) return null;
  return (
    <section className='surface p-4'>
      <h2 className='mb-2 text-base'>Recent scans</h2>
      <ul className='divide-y text-sm'>
        {data.map((scan) => (
          <li key={scan.id} className='flex items-center justify-between gap-3 py-2.5'>
            <span className='min-w-0'>
              <span className='block font-medium'>{scan.guest_name ?? 'Unknown'}</span>
              <span className='block truncate font-mono text-xs text-muted-foreground'>
                {scan.ticket_number}
              </span>
            </span>
            <span className='flex shrink-0 flex-col items-end gap-1'>
              <StatusBadge status={scan.code} />
              <span className='text-xs text-muted-foreground'>
                {formatTime(scan.created_at)} · {scan.staff_name}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
