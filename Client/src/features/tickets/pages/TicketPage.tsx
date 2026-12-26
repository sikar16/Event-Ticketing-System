import { ArrowLeft, Download } from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { useRef } from 'react';
import { Link, useParams } from 'react-router';
import { toast } from 'sonner';

import EventArt from '@/components/art/EventArt';
import Perforation from '@/components/art/Perforation';
import StatusBadge from '@/components/badge/StatusBadge';
import ErrorState from '@/components/empty/ErrorState';
import PageHeader from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDateTime, formatEventTime } from '@/lib/util/format';
import { cn } from '@/lib/utils';

import { useTicketQuery } from '../api/ticketsApi';
import { downloadTicket } from '../utils/downloadTicket';

export default function TicketPage() {
  const { id = '' } = useParams();
  const qr = useRef<HTMLCanvasElement>(null);
  const { data: ticket, error, refetch } = useTicketQuery(id, { refetchOnMountOrArgChange: true });

  if (!ticket && error) return <ErrorState error={error} onRetry={refetch} />;
  if (!ticket) return <Skeleton className='mx-auto h-[32rem] max-w-sm rounded-xl' />;

  const save = () => {
    try {
      if (qr.current) downloadTicket(ticket, qr.current);
    } catch {
      toast.error('Your browser could not save the image. Take a screenshot instead.');
    }
  };

  return (
    <div className='mx-auto max-w-sm'>
      <Link
        to='/my/tickets'
        className='mb-3 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary max-sm:hidden'
      >
        <ArrowLeft className='size-4' aria-hidden /> My tickets
      </Link>
      <article className='surface relative overflow-hidden text-center shadow-xl'>
        <EventArt art={ticket.event_art} seed={ticket.event_id} className='h-24 w-full' />
        <div className='px-6 pt-5'>
          <div className='[&_header]:mb-4 [&_header]:justify-center'>
            <PageHeader title={ticket.event_title} />
          </div>
          <p className='text-sm text-muted-foreground'>
            {formatEventTime(ticket.starts_at, ticket.ends_at)}
            <br />
            {ticket.venue}
          </p>
        </div>
        <Perforation className='mt-4' />
        <div className='px-6 pb-6'>
          <div
            className={cn('mb-3 flex justify-center', ticket.status !== 'valid' && 'opacity-25')}
          >
            <QRCodeCanvas
              ref={qr}
              value={ticket.code}
              size={560}
              level='M'
              marginSize={4}
              style={{ width: 260, height: 260 }}
              role='img'
              aria-label={`QR code for ticket ${ticket.code}`}
            />
          </div>
          <code className='text-lg font-semibold'>{ticket.code}</code>
          <p className='mt-1 text-sm'>{ticket.holder_name}</p>
          <div className='mt-4 flex flex-col items-center gap-1'>
            <StatusBadge status={ticket.status} />
            {ticket.checked_in_at ? (
              <p className='text-sm text-muted-foreground'>
                {formatDateTime(ticket.checked_in_at)}
              </p>
            ) : null}
          </div>
        </div>
      </article>
      {ticket.status === 'valid' ? (
        <Button variant='outline' className='mt-4 h-12 w-full' onClick={save}>
          <Download aria-hidden /> Save as image
        </Button>
      ) : null}
    </div>
  );
}
