// Synced from truth-or-dare-for-couples/src/data/homeGuide.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
/**
 * The words of the first screen (web: components/IntroScreen.tsx, app: screens/IntroScreen.tsx).
 * The stage beside them (components/intro) shows the game; the words stay few: the name, one
 * line, and three things that make the evening, each with its icon. They replace the three level
 * chips, which looked like buttons, and a long sentence (GAMEPLAY_VA_LOGIC.md 3.2h).
 *
 * Shared with the app (synced to truth-or-dare-mobile/src/shared/data): edit it here.
 */
import type { GuideIcon, GuideTone } from './rulesGuide';

/** One of the three things that make the evening: an icon and two or three words. */
export interface HomeHighlight {
  icon: GuideIcon;
  tone: GuideTone;
  label: string;
}

export const HOME_HIGHLIGHTS: readonly HomeHighlight[] = [
  { icon: 'flame', tone: 'amber', label: 'Nóng dần' },
  { icon: 'shirt', tone: 'rose', label: 'Cởi dần' },
  { icon: 'sparkles', tone: 'gold', label: 'Bộ Tư thế' },
];

export const HOME_TEXT = {
  tagline: 'Dành cho cặp đôi · Sự thật hay thử thách',
  /** The list of the three highlights, for screen readers. */
  highlights: 'Điểm hấp dẫn của trò chơi',
  start: 'Bắt đầu chơi',
  /** After the 18+ mark at the foot of the screen. */
  adult: 'Dành cho hai người lớn, tự nguyện, dừng lúc nào cũng được.',
} as const;
