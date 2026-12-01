// Synced from truth-or-dare-for-couples/src/data/setupGuide.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
/**
 * The pages of Setup (SetupScreen): five short pages instead of one long form. Each is led by a
 * picture that answers to its choices (a level left out slides away, a family left out turns
 * over), so the words can stay few. The choices keep their own words in gameOptions.ts; this
 * file has the pages, the buttons and the short hints. GAMEPLAY_VA_LOGIC.md 3.2g.
 *
 * Shared with the app (synced to truth-or-dare-mobile/src/shared/data): edit it here.
 */
import type { CardLevel, GameSettings } from '../types';
import { LIMITS_HINT } from './gameOptions';

export type SetupStepId = 'players' | 'levels' | 'limits' | 'style' | 'ready';

export interface SetupStep {
  id: SetupStepId;
  /** The heading of the page. */
  title: string;
  /** Its name in the step bar. */
  label: string;
  /** One short line under the heading. The levels page says SETUP_TERMS_TEXT instead. */
  lead?: string;
}

export const SETUP_STEPS: readonly SetupStep[] = [
  { id: 'players', title: 'Hai người chơi', label: 'Người chơi', lead: 'Chạm nhân vật để đổi trang phục.' },
  { id: 'levels', title: 'Độ nóng', label: 'Độ nóng' },
  { id: 'limits', title: 'Giới hạn', label: 'Giới hạn', lead: LIMITS_HINT },
  { id: 'style', title: 'Cách chơi', label: 'Cách chơi' },
  { id: 'ready', title: 'Sẵn sàng', label: 'Sẵn sàng', lead: 'Xác nhận 18+ là vào ván.' },
];

export const setupStepIndex = (id: SetupStepId): number => SETUP_STEPS.findIndex((step) => step.id === id);

/** The short line on each level's tile; LEVEL_INFO keeps the longer one for the rest of the game. */
export const SETUP_LEVEL_HINTS: Readonly<Record<CardLevel, string>> = {
  gentle: 'Vui, ngọt ngào',
  intimate: 'Tán tỉnh, gắn kết',
  passionate: 'Quyến rũ, nồng nàn',
};

export const GAME_LENGTH_TITLE = 'Độ dài ván';

/** Who picks Sự thật or Thử thách before each card. */
export const DRAW_MODE_TITLE = 'Rút lá';
export const DRAW_MODE_OPTIONS: readonly { value: GameSettings['drawMode']; label: string; text: string }[] = [
  { value: 'random', label: 'Ngẫu nhiên', text: 'Game chọn Sự thật hay Thử thách' },
  { value: 'choose', label: 'Tự chọn', text: 'Người rút tự chọn mỗi lượt' },
];

export const SETUP_TEXT = {
  heading: 'Thiết lập',
  steps: 'Các bước thiết lập',
  next: 'Tiếp',
  back: 'Quay lại',
  start: 'Vào bàn chơi',
  position: (index: number, total: number) => `Bước ${index + 1} trên ${total}`,
  editOutfit: 'Đổi trang phục',
  editOutfitOf: (name: string) => `Đổi trang phục của ${name}`,
  outfitDone: 'Xong',
  outfitLimit: 'Nam tối đa 3 món, nữ tối đa 4 món.',
  garments: (count: number) => `${count} món`,
  keepOneLevel: 'Cần giữ ít nhất một mức. Hãy chọn mức khác trước.',
  onlyHaveSex: 'Bộ Tư thế chỉ còn Have Sex: vào bộ là chọn lá cuối ngay.',
  positionDeck: 'Bộ Tư thế',
  nameEmpty: 'Nhập tên để hiển thị trong từng lượt.',
  nameSame: 'Hai người chơi cần hai tên khác nhau.',
  summary: 'Tóm tắt ván chơi',
  ready: 'Mọi thứ đã sẵn sàng.',
  missing: (parts: readonly string[]) => `Còn thiếu: ${parts.join(' và ')}.`,
  missingNames: 'tên người chơi',
  missingConsent: 'xác nhận 18+',
  edit: (what: string) => `Sửa ${what}`,
} as const;
