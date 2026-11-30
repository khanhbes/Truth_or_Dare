// Synced from truth-or-dare-for-couples/src/data/welcomeGuide.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
/**
 * The welcome a couple sees the first time they open the game: four short cards, before Setup.
 * The guide on the table (TableGuide) still points at the buttons in the first game.
 *
 * Shared with the app (synced to truth-or-dare-mobile/src/shared/data): edit it here.
 */

export interface WelcomeSlide {
  emoji: string;
  title: string;
  /** `**word**` is drawn bold. */
  text: string;
  /** 0–1: how much the two figures blush and how many hearts rise. */
  mood: number;
  /** Accent of the card: the level palette, then white for the last one. */
  accent: 'rose' | 'amber' | 'wine' | 'pearl';
}

export const WELCOME_SLIDES: readonly WelcomeSlide[] = [
  {
    emoji: '💕',
    title: 'Chào hai bạn!',
    text: 'Hai người lần lượt rút lá **Sự thật** hoặc **Thử thách**. Làm xong, **Tim Hồng** đầy thêm một chút.',
    mood: 0.2,
    accent: 'rose',
  },
  {
    emoji: '🔥',
    title: 'Nóng dần lên',
    text: 'Lá nhẹ trước, nóng sau. Quần áo rời đi **từng món theo lá bài**, không vội đâu.',
    mood: 0.5,
    accent: 'amber',
  },
  {
    emoji: '✨',
    title: 'Bộ Tư thế',
    text: 'Tim Hồng đầy và **cả hai cùng gật đầu** thì mở. Cuối ván, chọn 1 trong 3 lá úp.',
    mood: 0.85,
    accent: 'wine',
  },
  {
    emoji: '🤍',
    title: 'Hai bạn luôn cầm lái',
    text: 'Không thích lá nào thì **bỏ qua**, không ai ép. Muốn nghỉ thì **Tạm dừng**; chơi buổi tối thì bật **Phòng tối** cho dịu mắt.',
    mood: 0.6,
    accent: 'pearl',
  },
];

export const WELCOME_TEXT = {
  label: 'Lời chào',
  skip: 'Bỏ qua',
  next: 'Tiếp',
  back: 'Quay lại',
  start: 'Chơi thôi!',
  replay: 'Xem lại lời chào',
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
