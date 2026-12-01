// Synced from truth-or-dare-for-couples/src/data/welcomeGuide.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
/**
 * The welcome a couple sees the first time they open the game: five short cards, before Setup,
 * each on what makes the game fun. It looks like "Cách chơi & luật phạt" (rulesGuide.ts): a
 * moving picture made of the table's own pieces, a title, one or two short lines, and the fun
 * parts by name as small chips. Here the pictures loop.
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
 * - surprise: Tim Hồng runs past 25 · 50 · 75 and an event pops at each mark, then the extras of
 *   Biến tấu (blindfold, dice, written cards);
 * - finale: three ticks (Tim Hồng full, nothing left on, both agree), the Position deck lights
 *   up, three cards fan out face down and the middle one lifts;
 * - control: the two of them together; Bỏ qua sends a card away, Tạm dừng shows a pause, Phòng
 *   tối dims the picture.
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
  /** `**word**` is drawn bold. */
  text: string;
  chips?: readonly WelcomeChip[];
  /** Accent of the card: its light, its title and its bold words. */
  accent: 'rose' | 'amber' | 'violet' | 'wine' | 'pearl';
}

export const WELCOME_SLIDES: readonly WelcomeSlide[] = [
  {
    scene: 'hello',
    title: 'Chào hai bạn!',
    text: 'Lần lượt rút **Sự thật** hoặc **Thử thách**. Làm xong, **Tim Hồng** đầy thêm.',
    accent: 'rose',
  },
  {
    scene: 'heat',
    title: 'Nóng dần, cởi dần',
    text: 'Lá nóng dần theo Tim Hồng. Quần áo rời đi **từng món theo lá bài**, không vội đâu.',
    accent: 'amber',
  },
  {
    scene: 'surprise',
    title: 'Luôn có bất ngờ',
    text: 'Lượt đặc biệt ở 25 · 50 · 75%. Thích lạ hơn, chọn **Biến tấu**: bịt mắt, xúc xắc, lá tự viết cho nhau.',
    chips: [
      { icon: 'heartHandshake', label: 'Đoán ý nhau', tone: 'rose' },
      { icon: 'repeat', label: 'Đổi vai', tone: 'neutral' },
      { icon: 'sparkles', label: 'Nhân đôi', tone: 'amber' },
    ],
    accent: 'violet',
  },
  {
    scene: 'finale',
    title: 'Đích đến: Bộ Tư thế',
    text: 'Tim Hồng đầy và **cả hai cùng gật đầu** thì mở. Lá cuối: chọn 1 trong 3 lá úp.',
    accent: 'wine',
  },
  {
    scene: 'control',
    title: 'Hai bạn luôn cầm lái',
    text: 'Không thích thì **bỏ qua**, không ai ép. Nghe **từ dừng** là dừng ngay.',
    chips: [
      { icon: 'skip', label: 'Bỏ qua', tone: 'sky' },
      { icon: 'pause', label: 'Tạm dừng', tone: 'sky' },
      { icon: 'moon', label: 'Phòng tối', tone: 'amber' },
    ],
    accent: 'pearl',
  },
];

/** Words drawn inside the pictures, so both sides say the same (the events come from the chips). */
export const WELCOME_SCENE_TEXT = {
  remix: 'Biến tấu',
} as const;

export const WELCOME_TEXT = {
  label: 'Lời chào',
  skip: 'Bỏ qua',
  next: 'Tiếp',
  back: 'Quay lại',
  start: 'Chơi thôi!',
  replay: 'Xem lại lời chào',
  /** The button in the corner of a picture: it stops the moving pictures, and starts them again. */
  pause: 'Dừng hình',
  play: 'Chạy hình',
  /** "Thẻ 2 trên 4", for screen readers and the dots. */
  position: (index: number, total: number) => `Thẻ ${index + 1} trên ${total}`,
} as const;

export const WELCOME_SEEN_KEY = 'tod_couples_welcome';
/** Set by the guide on the table: whoever has played a game already knows the game. */
export const TABLE_GUIDE_SEEN_KEY = 'tod_couples_table_guide';

type FlagStorage = Pick<Storage, 'getItem' | 'setItem'>;

const deviceStorage = (): FlagStorage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

/** True when the welcome should stay away: seen, already played, or no storage to remember it. */
export const hasSeenWelcome = (storage: FlagStorage | null = deviceStorage()): boolean => {
  if (!storage) return true;
  try {
    return storage.getItem(WELCOME_SEEN_KEY) === '1' || storage.getItem(TABLE_GUIDE_SEEN_KEY) === '1';
  } catch {
    // Without storage it would come back every time.
    return true;
  }
};

export const markWelcomeSeen = (storage: FlagStorage | null = deviceStorage()): void => {
  try {
    storage?.setItem(WELCOME_SEEN_KEY, '1');
  } catch {
    // Not remembered; it still closes.
  }
};
