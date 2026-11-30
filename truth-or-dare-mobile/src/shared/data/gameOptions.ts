// Synced from truth-or-dare-for-couples/src/data/gameOptions.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
import type { CardLevel, ExcludablePositionFamily, GameLength, GameLimits, GamePace, GameSettings, PlayStyle, RemixOptions } from '../types';
import {
  DIFFICULTY_BOOST_STAR_COST,
  FINAL_FLIP_TWO_STAR_COST,
  POSITION_FAMILY_STAR_COST,
  POSITION_PAIR_STAR_COST,
  REROLL_STAR_COST,
} from '../utils/rewards';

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

/** Cổ điển stays the default; Biến tấu is a branch for couples who want something new. */
export const PLAY_STYLE_TITLE = 'Kiểu chơi';
export const PLAY_STYLE_OPTIONS: readonly { value: PlayStyle; label: string; text: string }[] = [
  { value: 'classic', label: 'Cổ điển', text: 'Bản gốc: Tim Hồng, cởi đồ qua lá bài, rồi Bộ Tư thế.' },
  { value: 'remix', label: 'Biến tấu', text: 'Vẫn hành trình đó, thêm sự kiện mới và lá hai bạn tự viết cho nhau.' },
];
export const REMIX_OPTION_TEXT: Readonly<Record<keyof RemixOptions, { title: string; text: string }>> = {
  newEvents: { title: 'Sự kiện mới', text: 'Bịt mắt, Xúc xắc và Luật tạm thời thay cho hai trong ba lượt sự kiện.' },
  partnerCards: { title: 'Lá tự viết cho nhau', text: 'Trước lá đầu, mỗi người viết tối đa 3 lá cho người kia. Lá sẽ tới đúng lúc trong ván.' },
};

/** "Biến tấu", "Biến tấu · Sự kiện mới", or nothing for Cổ điển. */
export const describePlayStyle = (settings: Pick<GameSettings, 'playStyle' | 'remix'>): string => {
  if (settings.playStyle !== 'remix') return '';
  const extras = (['newEvents', 'partnerCards'] as const).filter((extra) => settings.remix?.[extra] !== false);
  return extras.length === 2 ? 'Biến tấu' : extras.length === 1 ? `Biến tấu · ${REMIX_OPTION_TEXT[extras[0]].title}` : 'Biến tấu · không thêm gì';
};

/**
 * The two words of the game a couple meets at Setup before they have played, and what the levels
 * do not change: the Position deck comes at the end whatever levels are picked (App.tsx keeps it).
 */
export const SETUP_TERMS_TEXT =
  'Mức độ chỉ chọn lá Sự thật và Thử thách. **Tim Hồng** đầy dần mỗi lá hai bạn làm xong; đầy rồi thì tới **Bộ Tư thế**, phần thân mật cuối ván, có ở mọi mức. Giới hạn ngay bên dưới.';

/** The Position families the couple can leave out, as the table names them. */
export const POSITION_FAMILY_CHOICES: readonly { family: ExcludablePositionFamily; label: string; text: string }[] = [
  { family: 'oral', label: 'Oral cùng lúc', text: 'Cả hai cùng lúc' },
  { family: 'blowjob', label: 'Oral một người', text: 'Một người cho, một người nhận' },
  { family: 'handjob', label: 'Hand', text: 'Bằng tay' },
  { family: 'other', label: 'Tư thế khác', text: 'Các tư thế còn lại' },
];

export const HAVE_SEX_LOCKED_TEXT = 'Lá cuối của ván. Hai bạn khép lại ván lúc nào cũng được.';

/** Over the family boxes, which stay open at Setup. */
export const LIMITS_HINT = 'Bỏ chọn nhóm hai bạn không muốn gặp.';

/** Said when the couple left nothing out: not "Không giới hạn", which reads as a warning. */
export const NO_LIMITS_TEXT = 'Chưa đặt giới hạn';

export const KEEP_UNDERWEAR_TITLE = 'Giữ đồ lót';
export const KEEP_UNDERWEAR_TEXT =
  'Không lá bài hay luật phạt nào đòi cởi đồ lót. Hai bạn vào Bộ Tư thế khi chỉ còn đồ lót.';

/** NO_LIMITS_TEXT, or what the couple left out: "Bỏ Oral một người, Hand · Giữ đồ lót". */
export const describeLimits = (limits?: GameLimits | null): string => {
  const excluded = POSITION_FAMILY_CHOICES.filter((choice) => limits?.excludedPositionFamilies.includes(choice.family));
  const parts = [
    ...(excluded.length ? [`Bỏ ${excluded.map((choice) => choice.label).join(', ')}`] : []),
    ...(limits?.keepUnderwear ? [KEEP_UNDERWEAR_TITLE] : []),
  ];
  return parts.length ? parts.join(' · ') : NO_LIMITS_TEXT;
};

/** Asked again before every game, at Setup or on the "as last time" card: never remembered. */
export const CONSENT_TITLE = 'Xác nhận 18+ và đồng thuận';
export const CONSENT_TEXT =
  'Cả hai đều là người trưởng thành, tự nguyện tham gia và đã thống nhất giới hạn cũng như từ dừng.';

/** Under the consent at Setup: the consent names a stop word the game never sets. */
export const STOP_WORD_TEXT = 'Từ dừng: một từ hai bạn hẹn trước, nói ra là dừng ngay, không cần giải thích. Chưa có thì dùng "Đèn đỏ".';

/** The penalty switch at Setup, shared with the app. */
export const PENALTY_CLOTHING_TITLE = 'Hỏi cởi 1 món khi bỏ lá';
export const PENALTY_CLOTHING_TEXT = 'Khi ván đã ấm lên (Tim Hồng từ 20%), người bỏ lá được chọn: không phạt, hoặc cởi 1 món của mình.';

/** Setup's folded group for the choices about this device and screen, not about the game. */
export const PRIVATE_GROUP_TITLE = 'Riêng tư trên máy này';
export const PRIVACY_DEFAULT_TITLE = 'Che nội dung lá bài';
export const PRIVACY_DEFAULT_TEXT = 'Lá bài úp cho tới khi bấm "Xem nội dung", người kia không đọc trộm được.';

/** "Che lá · Gửi số liệu": what is on in that group, or "Tắt hết". */
export const describePrivateGroup = (on: { privacyDefault: boolean; quickHide: boolean; sendMetrics: boolean }): string => {
  const parts = [
    ...(on.privacyDefault ? ['Che lá'] : []),
    ...(on.quickHide ? ['Ẩn nhanh'] : []),
    ...(on.sendMetrics ? ['Gửi số liệu'] : []),
  ];
  return parts.length ? parts.join(' · ') : 'Tắt hết';
};

const LEVEL_NAMES: Readonly<Record<CardLevel, string>> = {
  gentle: 'Nhẹ nhàng',
  intimate: 'Thân mật',
  passionate: 'Nồng nhiệt',
};

/** "Nhẹ nhàng, Thân mật · Khoảng 70 phút · Không giới hạn": a game's setup in one line. */
export const describeSetup = (settings: Pick<GameSettings, 'levels' | 'gameLength' | 'limits' | 'playStyle' | 'remix'>): string =>
  [
    describePlayStyle(settings),
    (['gentle', 'intimate', 'passionate'] as const).filter((level) => settings.levels.includes(level)).map((level) => LEVEL_NAMES[level]).join(', '),
    describeGameLength(settings.gameLength),
    describeLimits(settings.limits),
  ].filter(Boolean).join(' · ');

/** Playing again with the last setup, from the first screen or the end of a game. */
export const REPLAY_TEXT = {
  title: 'Chơi như lần trước',
  start: 'Vào bàn',
  again: 'Chơi lại như cũ',
  change: 'Đổi thiết lập',
  missing: 'Còn thiếu: xác nhận 18+.',
} as const;

/** Set when a couple starts a game from Setup: from then on the first screen offers "as last time". */
export const LAST_SETUP_KEY = 'tod_couples_last_setup';

type FlagStorage = Pick<Storage, 'getItem' | 'setItem'>;

const deviceStorage = (): FlagStorage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

export const hasLastSetup = (storage: FlagStorage | null = deviceStorage()): boolean => {
  try {
    return storage?.getItem(LAST_SETUP_KEY) === '1';
  } catch {
    return false;
  }
};

export const markLastSetup = (storage: FlagStorage | null = deviceStorage()): void => {
  try {
    storage?.setItem(LAST_SETUP_KEY, '1');
  } catch {
    // Not remembered: the couple goes through Setup next time.
  }
};

/** Under Tim Hồng on the table: what is left before the Position deck opens. */
export const describeProgressHint = (
  phase: 'standard' | 'consent' | 'position',
  percent: number,
  garmentsLeft: number,
): string => {
  if (phase === 'position') return percent >= 100 ? 'đã đầy, tới lá cuối' : 'đầy thì tới lá cuối';
  if (phase === 'consent') return 'đã đầy';
  if (percent < 100) return 'đầy thì mở Bộ Tư thế';
  return garmentsLeft > 0 ? `còn ${garmentsLeft} món nữa là mở Bộ Tư thế` : 'đã đầy';
};

/** The heat meter on the table, explained where the odds are. */
export const HEAT_HELP_TEXT = 'Lá kế tiếp nóng cỡ nào, từ 1 tới 5. Tim Hồng càng đầy, lá càng nóng.';
export const POSITION_HEAT_HELP_TEXT = 'Lá Tư thế kế tiếp nóng cỡ nào. Bộ Tư thế đầy thì tới lá cuối.';

/** What the stars a couple earns are for. */
export const STAR_HELP_TITLE = 'Sao để làm gì';
export const STAR_EARN_TEXT = 'Làm xong lá nào thì người đó nhận sao của lá ấy.';
export const STAR_USES: readonly string[] = [
  `Đổi lá đang mở · ${REROLL_STAR_COST}★`,
  `Tăng khó lượt của người kia · ${DIFFICULTY_BOOST_STAR_COST}★`,
  `Bộ Tư thế (ví chung): Rút 2 chọn 1 · ${POSITION_PAIR_STAR_COST}★, Chọn nhóm · ${POSITION_FAMILY_STAR_COST}★`,
  `Lá cuối: lật thêm lá úp · từ ${FINAL_FLIP_TWO_STAR_COST}★`,
];

/** The switch for the "Ẩn nhanh" button at Setup (off by default). */
export const QUICK_HIDE_TITLE = 'Nút Ẩn nhanh';
export const QUICK_HIDE_TEXT =
  'Thêm nút con mắt trên bàn chơi: một chạm là màn hình thành trang ghi chú và tắt tiếng.';

/** The switch for the anonymous numbers after each game (playMetrics.ts); on by default, kept on this device. */
export const PLAY_METRICS_TITLE = 'Gửi số liệu ẩn danh';
export const PLAY_METRICS_TEXT =
  'Sau mỗi ván chỉ gửi số đếm: ván dài bao lâu, lá nào được làm, bỏ qua hay đổi. Không có tên, tài khoản hay nội dung lá.';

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
