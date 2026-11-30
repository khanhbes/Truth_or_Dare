// Synced from truth-or-dare-for-couples/src/data/gameOptions.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
import type { ExcludablePositionFamily, GameLength, GameLimits, GamePace } from '../types';

/**
 * The words for the couple's own choices: the length of the game and their limits at Setup, and
 * the pace check-in half way through Tim Hồng. Web and app read the same file.
 */

export interface GameLengthOption {
  value: GameLength;
  label: string;
  minutes: number;
  text: string;
}

export const GAME_LENGTH_OPTIONS: readonly GameLengthOption[] = [
  { value: 'standard', label: 'Vừa', minutes: 70, text: 'Nhiều lá để trò chuyện và trêu nhau, Bộ Tư thế khoảng 10 lá.' },
  { value: 'short', label: 'Ngắn', minutes: 40, text: 'Ít lá hơn, gần như lá nào cũng cởi đồ, Bộ Tư thế khoảng 4 lá.' },
];

export const getGameLengthOption = (length?: GameLength | null): GameLengthOption =>
  GAME_LENGTH_OPTIONS.find((option) => option.value === (length ?? 'standard')) ?? GAME_LENGTH_OPTIONS[0];

/** "Khoảng 70 phút", for the summary before the game starts. */
export const describeGameLength = (length?: GameLength | null): string =>
  `Khoảng ${getGameLengthOption(length).minutes} phút`;

export const LIMITS_TITLE = 'Giới hạn của hai bạn';

/** The Position families the couple can leave out, as the table names them. */
export const POSITION_FAMILY_CHOICES: readonly { family: ExcludablePositionFamily; label: string; text: string }[] = [
  { family: 'oral', label: 'Oral cùng nhau', text: 'Cả hai cùng lúc' },
  { family: 'blowjob', label: 'Oral', text: 'Một người cho, một người nhận' },
  { family: 'handjob', label: 'Hand', text: 'Bằng tay' },
  { family: 'other', label: 'Tư thế khác', text: 'Các tư thế còn lại' },
];

export const HAVE_SEX_LOCKED_TEXT = 'Lá cuối của ván, luôn có';

export const KEEP_UNDERWEAR_TITLE = 'Giữ đồ lót';
export const KEEP_UNDERWEAR_TEXT =
  'Không lá bài hay luật phạt nào đòi cởi đồ lót. Hai bạn vào Bộ Tư thế khi chỉ còn đồ lót.';

/** "Không giới hạn", or what the couple left out: "Bỏ Oral, Hand · Giữ đồ lót". */
export const describeLimits = (limits?: GameLimits | null): string => {
  const excluded = POSITION_FAMILY_CHOICES.filter((choice) => limits?.excludedPositionFamilies.includes(choice.family));
  const parts = [
    ...(excluded.length ? [`Bỏ ${excluded.map((choice) => choice.label).join(', ')}`] : []),
    ...(limits?.keepUnderwear ? [KEEP_UNDERWEAR_TITLE] : []),
  ];
  return parts.length ? parts.join(' · ') : 'Không giới hạn';
};

/** The switch for the "Ẩn nhanh" button at Setup (off by default). */
export const QUICK_HIDE_TITLE = 'Nút Ẩn nhanh';
export const QUICK_HIDE_TEXT =
  'Thêm nút con mắt trên bàn chơi: một chạm là màn hình thành trang ghi chú và tắt tiếng.';

export const PACE_CHECK_TITLE = 'Nửa chặng rồi';
export const PACE_CHECK_TEXT = 'Hai bạn muốn nửa còn lại thế nào?';
export const PACE_CHECK_FOOTNOTE = 'Chọn một lần cho cả ván. Không chắc thì giữ nhịp.';

export const PACE_OPTIONS: readonly { value: GamePace; label: string; text: string }[] = [
  { value: 'slower', label: 'Chậm lại', text: 'Lá nhẹ hơn, đi chậm hơn' },
  { value: 'steady', label: 'Giữ nhịp', text: 'Như từ đầu tới giờ' },
  { value: 'hotter', label: 'Nóng hơn', text: 'Lá nóng hơn, Bộ Tư thế gọn hơn' },
];

/** The short line on the table after the answer. */
export const PACE_NOTICE: Readonly<Record<GamePace, string>> = {
  slower: 'Đã chậm lại: lá nhẹ hơn cho nửa còn lại.',
  steady: 'Giữ nhịp như cũ.',
  hotter: 'Nóng hơn: lá nóng hơn, Bộ Tư thế gọn hơn.',
};
