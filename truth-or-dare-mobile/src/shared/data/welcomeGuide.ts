// Synced from truth-or-dare-for-couples/src/data/welcomeGuide.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
/**
 * The welcome a couple sees each time they open the game (each page load on the web, each start
 * of the app): five short cards, before Setup, each on what makes the game fun. It looks like
 * "Cách chơi & luật phạt" (rulesGuide.ts): a moving picture made of the table's own pieces, then
 * only a title and two or three keywords as chips, no sentences. Here the pictures loop.
 * The guide on the table (TableGuide) still points at the buttons in the first game.
 *
 * Shared with the app (synced to truth-or-dare-mobile/src/shared/data): edit it here.
 */
import type { GuideIcon, GuideTone } from './rulesGuide';

/**
 * The looping picture of each card (web: components/welcome, app: components/welcome, the same
 * timing). Each side draws them from its own pieces:
 * - hello: the two of them either side of the deck; a card turns over as Sự thật, then one as
 *   Thử thách, and Tim Hồng moves up after each;
 * - heat: 🌸 → 🔥 → 💋 light up along a warm strip while his shirt, then hers, comes off (only
 *   outer garments) and the blush deepens; they dress again for the next round;
 * - surprise: Tim Hồng runs past 25 · 50 · 75 and an event pops at each mark
 *   (WELCOME_SCENE_EVENTS), then the extras of Biến tấu (blindfold, dice, written cards);
 * - finale: three ticks (Tim Hồng full, nothing left on, both agree), the Position deck lights
 *   up, three cards fan out face down and the middle one lifts;
 * - control: the two of them together; Bỏ qua sends a card away, Tạm dừng shows a pause, and on
 *   the stop word everything goes quiet and the picture dims.
 */
export type WelcomeScene = 'hello' | 'heat' | 'surprise' | 'finale' | 'control';

/** A fun part by name, drawn like the chips of the rules. */
export interface WelcomeChip {
  icon: GuideIcon;
  label: string;
  tone: GuideTone;
}

export interface WelcomeSlide {
  scene: WelcomeScene;
  title: string;
  /** The card's keywords, two or three: the only words under the title. */
  chips: readonly WelcomeChip[];
  /** Accent of the card: its light and its title. */
  accent: 'rose' | 'amber' | 'violet' | 'wine' | 'pearl';
}

export const WELCOME_SLIDES: readonly WelcomeSlide[] = [
  {
    scene: 'hello',
    title: 'Chào hai bạn!',
    chips: [
      { icon: 'message', label: 'Sự thật', tone: 'sky' },
      { icon: 'zap', label: 'Thử thách', tone: 'rose' },
      { icon: 'handHeart', label: 'Tim Hồng tăng', tone: 'amber' },
    ],
    accent: 'rose',
  },
  {
    scene: 'heat',
    title: 'Nóng dần, cởi dần',
    chips: [
      { icon: 'flame', label: 'Lá nóng dần', tone: 'amber' },
      { icon: 'shirt', label: 'Cởi từng món', tone: 'rose' },
      { icon: 'layers', label: 'Theo lá bài', tone: 'neutral' },
    ],
    accent: 'amber',
  },
  {
    scene: 'surprise',
    title: 'Luôn có bất ngờ',
    chips: [
      { icon: 'sparkles', label: 'Lá bất ngờ', tone: 'amber' },
      { icon: 'gift', label: 'Hộp quà', tone: 'rose' },
      { icon: 'dice', label: 'Biến tấu', tone: 'violet' },
    ],
    accent: 'violet',
  },
  {
    scene: 'finale',
    title: 'Đích đến: Bộ Tư thế',
    chips: [
      { icon: 'handHeart', label: 'Tim Hồng đầy', tone: 'rose' },
      { icon: 'heartHandshake', label: 'Cả hai gật đầu', tone: 'amber' },
      { icon: 'layers', label: 'Chọn 1 trong 3', tone: 'violet' },
    ],
    accent: 'wine',
  },
  {
    scene: 'control',
    title: 'Hai bạn luôn cầm lái',
    chips: [
      { icon: 'skip', label: 'Bỏ qua', tone: 'sky' },
      { icon: 'pause', label: 'Tạm dừng', tone: 'sky' },
      { icon: 'stop', label: 'Từ dừng', tone: 'rose' },
    ],
    accent: 'pearl',
  },
];

/** The events that pop at 25 · 50 · 75 in the surprise picture. */
export const WELCOME_SCENE_EVENTS: readonly WelcomeChip[] = [
  { icon: 'heartHandshake', label: 'Đoán ý nhau', tone: 'rose' },
  { icon: 'repeat', label: 'Đổi vai', tone: 'neutral' },
  { icon: 'sparkles', label: 'Nhân đôi', tone: 'amber' },
];

/** Words drawn inside the pictures, so both sides say the same. */
export const WELCOME_SCENE_TEXT = {
  remix: 'Biến tấu',
} as const;

export const WELCOME_TEXT = {
  label: 'Lời chào',
  skip: 'Bỏ qua',
  next: 'Tiếp',
  back: 'Quay lại',
  start: 'Chơi thôi!',
  /** "Thẻ 2 trên 4", for screen readers and the dots. */
  position: (index: number, total: number) => `Thẻ ${index + 1} trên ${total}`,
} as const;
