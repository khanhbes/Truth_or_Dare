// Synced from truth-or-dare-for-couples/src/data/cardMarks.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
import type { CardItem } from '../types';

/*
 * The drawn marks of a card face, shared by the web (components/CardFace.tsx, game/TableCard.tsx)
 * and the app (they are copied there by scripts/sync-shared.mjs):
 * - the line glyph of a Position card that has no picture of its own, one per family;
 * - the faint mark of a Truth (a speech bubble) or a Dare (a flame) behind the words;
 * - the wave lines of the Intimate and Passionate levels.
 * Glyphs show no people and no body: they say what kind of card it is, not what to do.
 */

/** One stroke of a glyph in a 64 × 64 box. `fill` draws it solid; `opacity` softens it. */
export interface GlyphStroke {
  d: string;
  fill?: boolean;
  opacity?: number;
}

export type PositionGlyphName =
  | 'together'
  | 'giving'
  | 'touch'
  | 'connect'
  | 'connect_deep'
  | 'embrace'
  | 'rhythm'
  | 'rhythm_pair'
  | 'massage'
  | 'constellation';

/** A four-pointed sparkle centred on (x, y), r from the centre to a point. */
const sparkle = (x: number, y: number, r: number): string => {
  const k = r * 0.28;
  return `M${x} ${y - r} L${x + k} ${y - k} L${x + r} ${y} L${x + k} ${y + k} L${x} ${y + r} L${x - k} ${y + k} L${x - r} ${y} L${x - k} ${y - k} Z`;
};

/** A circle as a path (the app draws paths only). */
const ring = (x: number, y: number, r: number): string =>
  `M${x - r} ${y} A${r} ${r} 0 1 0 ${x + r} ${y} A${r} ${r} 0 1 0 ${x - r} ${y} Z`;

export const POSITION_GLYPHS: Record<PositionGlyphName, readonly GlyphStroke[]> = {
  // Oral cùng lúc: one endless loop, both at once.
  together: [
    { d: 'M32 35 C26 23 8 22 8 35 C8 48 26 47 32 35 C38 23 56 22 56 35 C56 48 38 47 32 35 Z' },
    { d: sparkle(32, 13, 6), fill: true },
  ],
  // Oral một người: a crescent holding a star, one gives to the other.
  giving: [
    { d: 'M40 15 A20 20 0 1 0 50 43 A15 15 0 1 1 40 15 Z' },
    { d: sparkle(45, 25, 5), fill: true },
  ],
  // Hand: a touch and the ripples it leaves.
  touch: [
    { d: ring(32, 36, 3), fill: true },
    { d: ring(32, 36, 10) },
    { d: ring(32, 36, 17), opacity: 0.6 },
    { d: ring(32, 36, 24), opacity: 0.3 },
  ],
  connect: [
    { d: ring(24, 34, 13) },
    { d: ring(40, 34, 13) },
  ],
  connect_deep: [
    { d: ring(26, 34, 14) },
    { d: ring(38, 34, 14) },
    { d: sparkle(32, 34, 4.5), fill: true },
  ],
  // Ôm sát: a heart drawn by two arms.
  embrace: [
    { d: 'M31 50 C15 39 11 28 16 21 C21 14 29 16 31 23' },
    { d: 'M33 23 C35 16 43 14 48 21 C53 28 49 39 33 50' },
  ],
  rhythm: [
    { d: 'M7 35 H19 L24 25 L30 45 L36 19 L41 35 H57' },
  ],
  rhythm_pair: [
    { d: 'M7 29 C15 21 23 21 32 29 C41 37 49 37 57 29' },
    { d: 'M7 39 C15 31 23 31 32 39 C41 47 49 47 57 39', opacity: 0.6 },
  ],
  // Massage: a drop of oil.
  massage: [
    { d: 'M32 12 C32 12 18 29 18 39 A14 14 0 0 0 46 39 C46 29 32 12 32 12 Z' },
    { d: 'M25 40 A7 7 0 0 0 30 46', opacity: 0.6 },
    { d: sparkle(49, 17, 4.5), fill: true },
  ],
  // Any other kind of card: a few stars joined into a small constellation.
  constellation: [
    { d: 'M14 42 L25 23 L39 31 L50 15 M39 31 L46 47', opacity: 0.55 },
    { d: ring(14, 42, 2.4), fill: true },
    { d: ring(25, 23, 2.4), fill: true },
    { d: ring(39, 31, 2.4), fill: true },
    { d: ring(46, 47, 2.4), fill: true },
    { d: sparkle(50, 15, 5), fill: true },
  ],
};

/** Words of a card's own family name (Admin can write any), lower case, to the glyph they bring. */
const LABEL_GLYPHS: readonly [RegExp, PositionGlyphName][] = [
  [/massage|mát[\s-]?xa|xoa bóp/, 'massage'],
  [/ôm/, 'embrace'],
  [/nhịp đôi|song nhịp/, 'rhythm_pair'],
  [/nhịp/, 'rhythm'],
  [/kết nối sâu/, 'connect_deep'],
  [/kết nối|gắn kết/, 'connect'],
];

/**
 * The glyph of a Position card without a picture of its own; null for Have Sex, which keeps
 * its gold ✦ (its cards have their own picture).
 */
export const positionGlyphFor = (card: Pick<CardItem, 'position'>): PositionGlyphName | null => {
  const family = card.position?.family;
  if (!family || family === 'have_sex') return null;
  if (family === 'oral') return 'together';
  if (family === 'blowjob') return 'giving';
  if (family === 'handjob') return 'touch';
  const label = card.position?.customLabel?.trim().toLocaleLowerCase('vi') ?? '';
  return LABEL_GLYPHS.find(([words]) => words.test(label))?.[1] ?? 'constellation';
};

/** The faint mark behind the words of a Truth or a Dare (64 × 64), drawn in the level's colour. */
export const TYPE_MARKS: Record<'truth' | 'dare', readonly GlyphStroke[]> = {
  truth: [
    { d: 'M13 14 H51 A7 7 0 0 1 58 21 V39 A7 7 0 0 1 51 46 H31 L20 56 V46 H13 A7 7 0 0 1 6 39 V21 A7 7 0 0 1 13 14 Z' },
    { d: ring(21, 30, 2.6), fill: true },
    { d: ring(32, 30, 2.6), fill: true },
    { d: ring(43, 30, 2.6), fill: true },
  ],
  dare: [
    { d: 'M32 6 C36 16 48 22 48 38 A16 16 0 0 1 16 38 C16 28 22 24 24 16 C27 22 28 26 32 28 C34 22 33 14 32 6 Z' },
    { d: 'M32 34 C35 38 38 40 38 45 A6 6 0 0 1 26 45 C26 41 29 39 32 34 Z' },
  ],
};

/** The blue line inside the edge of a Truth card. */
export const TRUTH_INNER_LINE = 'rgba(125, 176, 255, 0.34)';

/** How strong the faint mark is (its strokes, of the level's colour). */
export const TYPE_MARK_OPACITY = 0.1;

/** The wave lines of the Intimate and Passionate levels, in a 400 × 400 tile, strongest first. */
export const CARD_WAVES: readonly string[] = [
  'M0 200 Q100 180 200 200 Q300 220 400 200',
  'M0 220 Q100 200 200 220 Q300 240 400 220',
  'M0 240 Q100 220 200 240 Q300 260 400 240',
];

/** Their colour and strength per level, strongest wave first. */
export const CARD_WAVE_STYLE = {
  intimate: { color: '255, 214, 150', opacity: [0.11, 0.08, 0.055] },
  passionate: { color: '255, 140, 150', opacity: [0.14, 0.1, 0.07] },
} as const;
