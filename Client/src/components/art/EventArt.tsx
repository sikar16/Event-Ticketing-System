import { resolveArt, tiletImage, type TiletView } from '@/lib/tilet/tilet';
import { cn } from '@/lib/utils';

interface EventArtProps {
  /** The design chosen by the organizer, or empty. */
  art: string;
  /** Decides the design when none was chosen: the event id. */
  seed?: string;
  /**
   * band: one full border across the width. vertical: the same, turned.
   * cloth: rows of borders on cotton, for large areas. motif: close up, for small squares.
   */
  view?: TiletView;
  className?: string;
  /** Two pages that use the same name share the artwork, so it moves between them. */
  transitionName?: string;
}

const SIZES: Record<TiletView, string> = {
  band: 'auto 100%',
  vertical: '100% auto',
  cloth: '96px auto',
  motif: '100% auto',
};

export default function EventArt({
  art,
  seed = '',
  view = 'band',
  className,
  transitionName,
}: EventArtProps) {
  return (
    <div
      aria-hidden
      className={cn('bg-center', className)}
      style={{
        backgroundImage: tiletImage(resolveArt(art, seed), view),
        backgroundSize: SIZES[view],
        viewTransitionName: transitionName,
      }}
    />
  );
}
