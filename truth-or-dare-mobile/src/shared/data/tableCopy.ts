// Synced from truth-or-dare-for-couples/src/data/tableCopy.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
import type { CardType } from '../types';
import {
  BLINDFOLD_STAR_REWARD,
  DICE_STAR_REWARD,
  DOUBLE_MULTIPLIER,
  MATCH_QUESTION_COUNT,
  MATCH_STAR_REWARD,
  RULE_STAR_REWARD,
  RULE_TURNS,
  type GameEventKind,
} from '../utils/gameEvents';

/**
 * The short words around the cards while a game is on, the same on the web and in the app
 * (GAMEPLAY_VA_LOGIC.md, "Chữ trong ván"). One idea per sentence, twelve words at most, two
 * sentences at most; numbers go in chips (+2★, 8★) rather than in sentences. The cards' own
 * texts are not here, and neither are the screen-reader messages.
 */

export interface TableGuideStepCopy {
  title: string;
  text: string;
}

/** The three steps on the table the first time a couple plays (TableGuide). */
export const TABLE_GUIDE_STEPS: readonly [TableGuideStepCopy, TableGuideStepCopy, TableGuideStepCopy] = [
  {
    title: 'Nút vàng là việc kế tiếp',
    text: 'Rút bài, mở lá, hoàn thành đều ở đây. Lá nào không hợp thì bỏ qua.',
  },
  {
    title: 'Làm lá nào, Tim Hồng đầy thêm',
    text: 'Tim đầy và cởi hết đồ thì mở Bộ Tư thế. Mỗi lá xong còn cho sao để dùng thẻ phép.',
  },
  {
    title: 'Nghỉ lúc nào cũng được',
    text: 'Tạm dừng thì đồng hồ đứng lại. Bấm nhầm có 5 giây để hoàn tác.',
  },
];

/** The last step for a couple that turned the Ẩn nhanh button on at Setup. */
export const TABLE_GUIDE_SAFETY_WITH_HIDE: TableGuideStepCopy = {
  title: 'Nghỉ hoặc ẩn lúc nào cũng được',
  text: 'Tạm dừng thì đồng hồ đứng, Ẩn nhanh che màn hình. Bấm nhầm có 5 giây để hoàn tác.',
};

// ----- Event turns at 25, 50 and 75% -----

/** What an event turn is, under its title. */
export const eventIntroText = (kind: GameEventKind, player: string, partner: string): string => {
  switch (kind) {
    case 'match': return `${MATCH_QUESTION_COUNT} câu, mỗi người chọn bí mật. Trùng câu nào, cả hai +${MATCH_STAR_REWARD}★.`;
    case 'swap': return `${partner} xem hai lá, chọn lá cho ${player}.`;
    case 'blindfold': return `Lá kế: ${player} nhắm mắt, ${partner} đọc to. Xong +${BLINDFOLD_STAR_REWARD}★.`;
    case 'dice': return `Xúc xắc ra việc, chỗ và số giây. ${player} làm cho ${partner}, xong +${DICE_STAR_REWARD}★.`;
    case 'rule': return `Một luật nhỏ cho ${RULE_TURNS} lượt tới. Giữ được thì mỗi người +${RULE_STAR_REWARD}★.`;
    default: return `Lá xong kế tiếp: gấp ${DOUBLE_MULTIPLIER === 2 ? 'đôi' : DOUBLE_MULTIPLIER} % Tim Hồng.`;
  }
};

/** Under an event turn, the dice and a written card. */
export const EVENT_SKIP_NOTE = 'Bỏ qua không bị phạt.';

/** "Đoán ý nhau", before each player answers. */
export const matchGateText = (first: boolean, name: string, other: string): string => (first
  ? `${other} nhìn chỗ khác chút nhé.`
  : `Đáp án của ${other} đã giấu. Chọn điều ${name} đoán ${other} cũng chọn.`);

/** "Đoán ý nhau" with no answer in common. */
export const MATCH_MISS_TEXT = 'Hỏi nhau vì sao nhé, rồi chơi tiếp.';

/** "Giữ được luật chứ?" when the rule ran its turns. */
export const ruleCheckText = (rule: string): string => `“${rule}”. Cùng giữ được thì mỗi người +${RULE_STAR_REWARD}★.`;

// ----- Around the card -----

/** The line on a card that takes a garment off or swaps one ("Kèm: …"). */
export type CardClothingLine =
  | { kind: 'swap' }
  | { kind: 'both' }
  | { kind: 'self'; name: string }
  | { kind: 'other'; name: string };

export const cardClothingText = (line: CardClothingLine): string => {
  switch (line.kind) {
    case 'swap': return 'Kèm: đổi nhau 1 món';
    case 'both': return 'Kèm: mỗi người cởi 1 món';
    case 'self': return `Kèm: ${line.name} tự cởi 1 món`;
    default: return `Kèm: cởi 1 món của ${line.name}`;
  }
};

/** Under a card that is still face down; `who` is a name, or null for a card the two of them play. */
export const revealHintText = (who: string | null): string => `${who ?? 'Cả hai'} sẵn sàng thì mở.`;

/** The toast after a completed card: the Tim Hồng it gave (×2 on a doubled card) and the stars. */
export const completedToastText = (percent: number, doubled: boolean, stars: number, name: string): string =>
  [percent > 0 ? `+${percent}% Tim${doubled ? ' ×2' : ''}` : null, `+${stars}★ cho ${name}`].filter(Boolean).join(' · ');

/** Under a card the partner wrote (Biến tấu). */
export const PARTNER_CARD_NOTE = 'Lá hai bạn tự viết · bỏ qua không bị phạt';

// ----- Skipping a card -----

/** The question of the skip dialog. */
export const penaltyQuestionText = (cardType: CardType, name: string): string => (cardType === 'truth'
  ? `${name} không trả lời câu này? Cùng chọn cách tính lượt.`
  : `${name} không làm thử thách này? Cùng chọn cách tính lượt.`);

/** Why "Bỏ một món đồ" is not offered. */
export const penaltyLockedText = (minPercent: number): string =>
  `Dưới ${minPercent}% Tim, bỏ qua không phải cởi đồ. Muốn thì phạt một nụ hôn.`;
export const PENALTY_OFF_TEXT = 'Phạt cởi đồ đang tắt.';
export const penaltyNoGarmentText = (name: string): string => `${name} đã hết đồ để bỏ.`;

/** The right to say no, under every dialog that asks for something. */
export const RIGHT_TO_REFUSE_TEXT = 'Luôn được từ chối, đổi cách khác hoặc dừng.';

// ----- Garments -----

export const REMOVAL_PICK_TEXT = 'Chạm vào hình hoặc danh sách, rồi xác nhận.';
export const removalNoneText = (name: string): string => `${name} không còn món nào bỏ được.`;
export const REMOVAL_ALTERNATIVE_TEXT = 'Cùng chọn cách khác mà cả hai thấy thoải mái.';
export const DUAL_REMOVAL_TEXT = 'Hai món bỏ cùng lúc khi xác nhận.';
export const SWAP_PICK_TEXT = 'Mỗi người chọn 1 món, rồi xác nhận.';

// ----- The Position deck and the last card -----

export const POSITION_CONSENT_TEXT = 'Chỉ tiếp tục khi cả hai cùng muốn. Lá nào cũng bỏ qua được, không phạt.';
export const familyPickerText = (cost: number, balance: number): string =>
  `Lá kế thuộc nhóm hai bạn chọn. Tốn ${cost}★, ví chung có ${balance}★.`;
export const PAIR_PARTNER_DONE_TEXT = 'Chọn xong thì trả máy, lá sẽ úp trên bàn.';
export const FINAL_BLIND_TEXT = 'Giữ một lá để chọn. Có sao thì lật xem trước.';
export const finalFlipText = (left: number): string => `Chạm lật thêm ${left} lá, rồi giữ lá muốn chọn.`;

// ----- Pausing, writing, the end -----

export const PAUSE_TEXT = 'Đồng hồ đã dừng. Cứ nghỉ, uống nước, nói chuyện.';
export const partnerWriterText = (first: boolean, writer: string, reader: string, limit: number): string => (first
  ? `Tối đa ${limit} lá. ${reader} đừng nhìn nhé.`
  : `${writer} viết tối đa ${limit} lá cho ${reader}. ${reader} đừng nhìn nhé.`);
export const PARTNER_WRITER_NOTE = 'Bỏ qua không bị phạt. Lá chỉ ở máy này, hết ván là mất.';
export const CLOSING_REST_TEXT = 'Nằm sát nhau, uống chút nước, hỏi nhau thấy sao.';
export const CLOSING_PRIVACY_TEXT = 'Nhật ký chỉ ở máy này. Xóa được ở trang đầu.';
