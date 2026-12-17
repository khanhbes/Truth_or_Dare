// Synced from truth-or-dare-for-couples/src/data/surpriseCopy.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
/**
 * Words of Quà & bất ngờ (utils/surprises.ts) on the table, shared by the web and the app.
 * Like tableCopy.ts: at most two sentences and twelve words each (surprises.test.ts checks it).
 * `{p}` is the player concerned, `{q}` the partner, `{n}` a number.
 *
 * Shared with the app (synced to truth-or-dare-mobile/src/shared/data): edit it here.
 */
import type { GiftKind } from '../utils/surprises';

export const SURPRISE_TEXT = {
  /** The switch in Setup. */
  switchLabel: 'Quà & bất ngờ',
  switchHint: 'Lá bất ngờ, hộp quà, vòng quay, cược sao.',
  /** Chips on a special card. */
  surpriseChip: 'Bất ngờ!',
  goldenChip: 'Lá vàng',
  surpriseNote: 'Lá bất ngờ: làm xong +{n}% Tim.',
  goldenNote: 'Lá vàng: làm xong được gấp đôi sao.',
  /** Added to the toast of a card done ("+9% Tim · +4★ cho Anh · …"). */
  surpriseSuffix: 'Bất ngờ +{n}%',
  goldenSuffix: 'Lá vàng +{n}★',
  streakSuffix: 'Chuỗi {n} +{m}★ mỗi người',
  streakRerollSuffix: 'Chuỗi {n}: đổi lá miễn phí',
  betWonSuffix: '{p} làm kịp +{n}★ từ {q}',
  betLostSuffix: '{q} lấy lại {n}★ cược',
  /** Chuỗi lửa. */
  streakChip: '🔥 {n}',
  streakLabel: 'Chuỗi {n} lá liền',
  streakStars: 'Chuỗi {n} lá · +{m}★ mỗi người',
  streakReroll: 'Chuỗi {n} lá · {p} được đổi lá miễn phí',
  /** Hộp quà. */
  giftTitle: 'Hộp quà bất ngờ',
  giftLead: 'Quà cho {p}.',
  giftOpen: 'Mở quà',
  /** Leaves the box closed: the gift is gone, so the button says so. */
  giftLater: 'Bỏ qua',
  giftTake: 'Nhận quà',
  /** Vòng quay. */
  wheelTitle: 'Vòng quay may mắn',
  wheelLead: 'Quà hoặc một việc vui nhỏ.',
  wheelSpin: 'Quay',
  wheelSkip: 'Bỏ qua',
  wheelDone: 'Xong',
  /** Đặt cược: the partner puts up stars as a prize; late or skipped, they go back (settleBet). */
  betLead: '{q} thưởng sao nếu {p} kịp?',
  betPlaced: '{q} thưởng {n}★ nếu kịp',
  betSkip: 'Không cược',
  betWon: '{p} làm kịp · +{n}★ từ {q}',
  betLost: '{q} lấy lại {n}★ cược',
  /** Phạt nhẹ, in the penalty prompt. */
  forfeitButton: 'Quay phạt nhẹ',
  forfeitHint: 'Một việc nhỏ, vui',
  forfeitDone: 'Xong, chuyển lượt',
  /** Free tokens on the spell tiles. */
  freeTile: 'Miễn phí',
  /** The Position deck opens: an unused "Chọn lá cho đối phương" becomes a free "Rút 2 chọn 1". */
  tokensForPosition: 'Phiếu chọn lá của {p} thành Rút 2 chọn 1',
} as const;

/** A gift as it is announced: `{p}` gets it. */
export const GIFT_TEXT: Readonly<Record<GiftKind, string>> = {
  stars: '+{n}★ cho {p}',
  reroll: '{p}: một lần đổi lá miễn phí',
  lighter: '{p}: thêm một lần Lá nhẹ hơn',
  pick_for_partner: '{p} chọn lá cho {q} ở lượt sau',
  pair: 'Một lần Rút 2 chọn 1 miễn phí',
};

/** Short names on the slices of the lucky wheel. */
export const GIFT_SLICE_TEXT: Readonly<Record<GiftKind, string>> = {
  stars: '+3★',
  reroll: 'Đổi lá',
  lighter: 'Lá nhẹ',
  pick_for_partner: 'Chọn lá',
  pair: 'Rút 2',
};
export const FORFEIT_SLICE_TEXT = 'Việc vui';

/**
 * Light forfeits (the wheel, "Quay phạt nhẹ"): quick, kind and playful; nothing comes off. The one
 * that pays stars is offered only when the player has them (FORFEIT_PAY_STARS_INDEX).
 */
export const LIGHT_FORFEITS: readonly string[] = [
  '{p} hôn má {q} ba giây.',
  '{p} khen {q} một câu thật lòng.',
  '{p} bóp vai cho {q} mười lăm giây.',
  '{p} ôm {q} thật chặt mười giây.',
  '{p} kể một điều thích nhất ở {q}.',
  '{p} thì thầm với {q} một câu ngọt ngào.',
  '{p} nhảy một điệu ngắn cho {q} xem.',
  '{p} hôn tay {q} thật lịch thiệp.',
  '{p} nhìn mắt {q} mười giây, không được cười.',
  '{p} gọi {q} bằng một biệt danh mới.',
  '{p} cho {q} một nụ hôn gió thật điệu.',
  '{p} trả 2★ cho {q}.',
];
/** The forfeit that pays stars, and how many. */
export const FORFEIT_PAY_STARS_INDEX = 11;
export const FORFEIT_PAY_STARS = 2;

/** Fills `{p}`, `{q}`, `{n}` and `{m}`. */
export const fillSurpriseText = (
  text: string,
  values: { p?: string; q?: string; n?: number | string; m?: number | string },
): string => text
  .split('{p}').join(values.p ?? '')
  .split('{q}').join(values.q ?? '')
  .split('{n}').join(String(values.n ?? ''))
  .split('{m}').join(String(values.m ?? ''));
