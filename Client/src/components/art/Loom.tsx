import { useEffect, useRef } from 'react';

import { clothColour } from '@/lib/tilet/tilet';
import { cn } from '@/lib/utils';

const THREAD = 7; // CSS pixels
const ROW_MS = 260; // one pass of the shuttle
const TOTAL_MS = 1500;
const MAX_FRINGE = 5;

/** How far the loose thread of a row hangs out of the cloth's left edge. */
const fringe = (row: number) => (row % 2 ? (row * 7) % (MAX_FRINGE + 1) : 0);

/**
 * Weaves a cloth thread by thread, each row from the other side as a shuttle would. A new design
 * is woven over the old one. One canvas pixel is one thread, so this costs very little.
 */
export default function Loom({ art, className }: { art: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const colour = clothColour(art);
    const isStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;

    const drawRow = (row: number, from: number, to: number) => {
      const isBackwards = row % 2 === 1;
      const start = MAX_FRINGE - fringe(row);
      for (let i = from; i < to; i++) {
        const x = isBackwards ? canvas.width - 1 - i : i;
        if (x < start) continue;
        context.fillStyle = colour(x, row);
        context.fillRect(x, row, 1, 1);
      }
    };

    const weave = (animate: boolean) => {
      cancelAnimationFrame(frame);
      const { width, height } = canvas;
      const done = new Uint16Array(height);
      const stagger = (TOTAL_MS - ROW_MS) / height;
      const began = performance.now();
      const step = () => {
        const elapsed = animate ? performance.now() - began : TOTAL_MS;
        for (let row = 0; row < height; row++) {
          if (done[row] === width) continue;
          const progress = Math.min(1, Math.max(0, (elapsed - row * stagger) / ROW_MS));
          const reached = Math.ceil(progress * width);
          drawRow(row, done[row], reached);
          done[row] = reached;
        }
        if (elapsed < TOTAL_MS) frame = requestAnimationFrame(step);
      };
      step();
    };

    let isFirst = true;
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.ceil(entry.contentRect.width / THREAD);
      const height = Math.ceil(entry.contentRect.height / THREAD);
      const isResized = canvas.width !== width || canvas.height !== height;
      // Setting the size clears the canvas, so do it only when it changed.
      if (isResized) {
        canvas.width = width;
        canvas.height = height;
      }
      if (isFirst || isResized) weave(isFirst && !isStill);
      isFirst = false;
    });
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [art]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className={cn('block size-full [image-rendering:pixelated]', className)}
    />
  );
}
