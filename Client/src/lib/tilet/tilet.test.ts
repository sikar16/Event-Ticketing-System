import { clothColour, COLOURS, PATTERNS, resolveArt, splitArt, tiletImage } from './tilet';

test('a chosen design is kept, and an unknown one falls back to a steady choice', () => {
  expect(resolveArt('meskel-wine', 'event-1')).toBe('meskel-wine');
  expect(splitArt(resolveArt('', 'event-1'))).not.toBeNull();
  expect(resolveArt('nope-wine', 'event-1')).toBe(resolveArt('', 'event-1'));
  expect(splitArt('constructor-wine')).toBeNull();
});

test('every pattern draws differently in every colour', () => {
  const all = Object.keys(PATTERNS).flatMap((p) =>
    Object.keys(COLOURS).map((c) => tiletImage(`${p}-${c}`, 'band')),
  );
  expect(new Set(all).size).toBe(all.length);
});

test('the cloth repeats without a seam', () => {
  const colour = clothColour('star-gold');
  for (let y = 0; y < 33; y++) expect(colour(3, y)).toBe(colour(3 + 16, y + 33));
});
