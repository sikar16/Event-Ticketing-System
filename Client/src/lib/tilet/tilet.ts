/**
 * Tilet: the woven border of a Habesha dress. Every design is drawn thread by thread on a small
 * grid, as on a loom: white cotton, a stitched edge, small triangles, then the band itself.
 */

type Thread = 'ground' | 'a' | 'b' | 'c';
export type TiletView = 'band' | 'vertical' | 'cloth' | 'motif';

const COTTON = ['#fdfaf3', '#f5efe2'];

export const COLOURS = {
  wine: { label: 'Wine', ground: '#7d1531', a: '#eebb4d', b: '#fff6e5', c: '#e2673f' },
  royal: { label: 'Royal blue', ground: '#1f3fb0', a: '#f4c247', b: '#ffffff', c: '#8fb4ff' },
  emerald: { label: 'Emerald', ground: '#0c6351', a: '#f4c247', b: '#fff6e5', c: '#ea7a50' },
  gold: { label: 'Gold', ground: '#d2961c', a: '#6f1029', b: '#fff6e5', c: '#17345f' },
  black: { label: 'Black', ground: '#17171d', a: '#e8b843', b: '#fff6e5', c: '#cc3a31' },
  violet: { label: 'Violet', ground: '#4c2a80', a: '#f4bf4f', b: '#ffffff', c: '#ec7aa8' },
  tricolour: {
    label: 'Green, gold, red',
    ground: '#17753c',
    a: '#f7cb34',
    b: '#fff6e5',
    c: '#cf2e2c',
  },
};
export type Colours = keyof typeof COLOURS;

/** A motif gives the thread at a distance (0 to 8) from its centre, so it is always symmetric. */
type Motif = (dx: number, dy: number) => Thread;

const meskel: Motif = (dx, dy) => {
  if (dx + dy <= 1) return 'c';
  if ((dx <= 1 && dy <= 6) || (dy <= 1 && dx <= 6)) return 'a';
  if ((dy >= 5 && dy <= 6 && dx <= 3) || (dx >= 5 && dx <= 6 && dy <= 3)) return 'a';
  if (dx === dy && dx >= 3 && dx <= 4) return 'b';
  if (dx + dy >= 15) return 'b';
  if (dx + dy === 13) return 'c';
  return 'ground';
};

const diamond: Motif = (dx, dy) => {
  const d = dx + dy;
  if (d <= 1) return 'b';
  if (d <= 3) return 'c';
  if (d === 5) return 'b';
  if (d === 7 || d === 8) return 'a';
  if (d === 11) return 'c';
  if (d >= 14) return 'a';
  return 'ground';
};

const zigzag: Motif = (dx, dy) => {
  const d = (dx + 8 - dy) % 8;
  if (d <= 1) return 'a';
  if (d === 3) return 'b';
  if (d === 5 || d === 6) return 'c';
  return 'ground';
};

const hourglass: Motif = (dx, dy) => {
  if (dx + dy <= 1) return 'b';
  const step = Math.floor(dx / 2) - Math.floor(dy / 2);
  if (step === 0) return 'b';
  if (step < 0) return dy >= 7 ? 'c' : 'a';
  return dx >= 7 ? 'c' : 'ground';
};

const star: Motif = (dx, dy) => {
  const far = Math.max(dx, dy);
  const near = Math.min(dx, dy);
  if (far + near <= 1) return 'c';
  if (far <= 2) return 'b';
  if (far <= 4) return near <= 4 ? 'a' : 'ground';
  if (far <= 7 && near <= 7 - far) return 'a';
  if (far === 7 && near >= 6) return 'c';
  if (far === 8 && near === 8) return 'b';
  return 'ground';
};

export const PATTERNS = {
  meskel: { label: 'Meskel cross', motif: meskel },
  diamond: { label: 'Diamonds', motif: diamond },
  zigzag: { label: 'Zigzag', motif: zigzag },
  hourglass: { label: 'Hourglass', motif: hourglass },
  star: { label: 'Star', motif: star },
};
export type Pattern = keyof typeof PATTERNS;

const WIDTH = 16; // one repeat
const EDGE = 8; // cotton, stitches and triangles above and below the band
const BAND = 17;

const keys = <T extends object>(o: T) => Object.keys(o) as (keyof T)[];

function hash(text: string): number {
  let h = 0;
  for (const char of text) h = (h * 31 + char.charCodeAt(0)) >>> 0;
  return h;
}

export function splitArt(art: string): { pattern: Pattern; colours: Colours } | null {
  const [pattern, colours] = art.split('-');
  return Object.hasOwn(PATTERNS, pattern) && Object.hasOwn(COLOURS, colours ?? '')
    ? { pattern: pattern as Pattern, colours: colours as Colours }
    : null;
}

/** The chosen design, or one that always stays the same for this event when none was chosen. */
export function resolveArt(art: string, seed: string): string {
  if (splitArt(art)) return art;
  const h = hash(seed);
  const patterns = keys(PATTERNS);
  const colours = keys(COLOURS);
  return `${patterns[h % patterns.length]}-${colours[(h >>> 8) % colours.length]}`;
}

/** The edge at `row` threads from the outside (0 to 7). */
function edgeThread(row: number, x: number): Thread | null {
  const fromPeak = Math.abs((x % 8) - 4);
  if (row === 1) return 'c';
  if (row === 2) return x % 2 === 0 ? 'ground' : null;
  if (row >= 4 && row <= 6) return fromPeak <= row - 4 ? 'ground' : null;
  if (row === 7) return 'a';
  return null;
}

/** The colour of the thread at (x, y), and how many rows there are before the design repeats. */
function threads(art: string, edge: number) {
  const { pattern, colours } = splitArt(art) ?? { pattern: 'diamond', colours: 'wine' };
  const { motif } = PATTERNS[pattern];
  const palette = COLOURS[colours];
  const height = edge === 0 ? BAND - 1 : BAND + edge * 2;
  const colourAt = (x: number, y: number) => {
    const inBand = y - edge;
    const thread =
      inBand >= 0 && inBand < BAND
        ? motif(Math.abs(8 - x), Math.abs(8 - inBand))
        : edgeThread(Math.min(y, height - 1 - y), x);
    return thread ? palette[thread] : COTTON[y % 2];
  };
  return { height, colourAt };
}

/** Thread colours of a cloth that repeats in both directions. */
export function clothColour(art: string): (x: number, y: number) => string {
  const { height, colourAt } = threads(art, EDGE);
  return (x, y) => colourAt(x % WIDTH, y % height);
}

function draw(art: string, view: TiletView): string {
  const { height, colourAt } = threads(art, view === 'motif' ? 0 : EDGE);
  const rects: string[] = [];
  for (let y = 0; y < height; y++) {
    // One rectangle per run of the same colour keeps the image small.
    for (let x = 0; x < WIDTH;) {
      const start = x;
      const colour = colourAt(x, y);
      while (x < WIDTH && colourAt(x, y) === colour) x++;
      rects.push(
        view === 'vertical'
          ? `<rect x='${y}' y='${start}' width='1' height='${x - start}' fill='${colour}'/>`
          : `<rect x='${start}' y='${y}' width='${x - start}' height='1' fill='${colour}'/>`,
      );
    }
  }
  const [w, h] = view === 'vertical' ? [height, WIDTH] : [WIDTH, height];
  return `<svg xmlns='http://www.w3.org/2000/svg' width='${w * 8}' height='${h * 8}' viewBox='0 0 ${w} ${h}' shape-rendering='crispEdges'>${rects.join('')}</svg>`;
}

const cache = new Map<string, string>();

export function tiletImage(art: string, view: TiletView): string {
  const key = `${art}/${view}`;
  let url = cache.get(key);
  if (!url) {
    url = `url("data:image/svg+xml,${encodeURIComponent(draw(art, view))}")`;
    cache.set(key, url);
  }
  return url;
}
