import { formatDateTime } from '@/lib/util/format';

import type { Ticket } from '../api/ticketsApi';

/** Draws the ticket on a canvas and saves it as a PNG, for doors with no signal. */
export function downloadTicket(ticket: Ticket, qr: HTMLCanvasElement) {
  const canvas = document.createElement('canvas');
  canvas.width = 800;
  canvas.height = 1100;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 800, 1100);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0f1830';
  const line = (text: string, y: number, font: string) => {
    ctx.font = `${font} sans-serif`;
    ctx.fillText(text, 400, y, 720);
  };
  line(ticket.event_title, 110, 'bold 48px');
  line(`${formatDateTime(ticket.starts_at)} EAT`, 170, '30px');
  line(ticket.venue, 215, '30px');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qr, 120, 270, 560, 560);
  line(ticket.code, 910, 'bold 40px');
  line(ticket.holder_name, 970, '30px');
  const link = document.createElement('a');
  link.download = `${ticket.code}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
