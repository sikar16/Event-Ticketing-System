import { ArrowLeft } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router';

import { cn } from '@/lib/utils';

import { parentOf } from './parentOf';

/** An installed app has no browser buttons, so pages below a tab bring their own. */
export default function BackButton({ className }: { className?: string }) {
  const { pathname, key } = useLocation();
  const navigate = useNavigate();
  const parent = parentOf(pathname);
  if (!parent) return null;
  // "Back" keeps filters and scroll. On the first page of a visit there is nothing to go back to.
  const goBack = () =>
    parent.keepsHistory && key !== 'default' ? navigate(-1) : navigate(parent.to);
  return (
    <button
      type='button'
      aria-label='Back'
      onClick={goBack}
      className={cn('-ml-2 flex size-11 items-center justify-center rounded-full', className)}
    >
      <ArrowLeft className='size-6' aria-hidden />
    </button>
  );
}
