// Synced from truth-or-dare-for-couples/src/utils/partnerCards.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
/**
 * "Lá tự viết cho nhau" (Biến tấu): before the first draw each player writes up to three cards for
 * the other. A written card waits for its moment and then takes the place of one draw, on the
 * turn of the player it was written for, so a game does not grow longer:
 *
 * - its heat sets its stars and the part of Tim Hồng it belongs to (Nhẹ 2★ 0–39%,
 *   Thân mật 3★ 35–69%, Nồng nhiệt 4★ 65–99%); it counts like any card with those stars;
 * - inside that part it comes up on 40% of the recipient's turns, and near the end of the part
 *   it comes for sure;
 * - when a garment is due, a Truth waits for a later turn and a Dare carries the garment, as
 *   the deck's own cards do;
 * - it stays out of the Collection, the favourites and the anonymous numbers, and skipping it
 *   never costs a garment.
 *
 * The cards live in the saved game on the device only and are gone when the game ends.
 * Shared with the app (synced to truth-or-dare-mobile/src/shared/utils): edit it here.
 */
import type { CardItem, CardLevel, CardType, DifficultyStars, PlayerIndex } from '../types';

export type PartnerCardHeat = CardLevel;

export interface PartnerCardDraft {
  type: CardType;
  heat: PartnerCardHeat;
  text: string;
}

export interface PartnerCard extends PartnerCardDraft {
  id: string;
  writer: PlayerIndex;
  recipient: PlayerIndex;
  played: boolean;
}

export interface PartnerCardsState {
  /** 'writing' until both players wrote (or passed); then the cards wait for their moment. */
  phase: 'writing' | 'ready';
  /** Who writes now, while writing. */
  writer: PlayerIndex;
  cards: PartnerCard[];
}

export const PARTNER_CARD_LIMIT = 3;
export const PARTNER_CARD_MAX_LENGTH = 200;
/** Share of the recipient's turns inside the card's part of Tim Hồng that bring it. */
export const PARTNER_CARD_CHANCE = 0.4;
/** From this close to the end of its part, the card comes for sure. */
export const PARTNER_CARD_FORCE_MARGIN = 10;
const ID_PREFIX = 'partner-';

export const PARTNER_HEATS: Readonly<Record<PartnerCardHeat, { label: string; stars: DifficultyStars; min: number; max: number }>> = {
  gentle: { label: 'Nhẹ', stars: 2, min: 0, max: 39 },
  intimate: { label: 'Thân mật', stars: 3, min: 35, max: 69 },
  passionate: { label: 'Nồng nhiệt', stars: 4, min: 65, max: 99 },
};

export const PARTNER_TYPE_LABELS: Readonly<Record<CardType, string>> = { dare: 'Thử thách', truth: 'Sự thật' };

/** A few ideas for a stuck pen; a tap puts one in the box, to keep or rewrite. */
export const PARTNER_CARD_IDEAS: Readonly<Record<PartnerCardHeat, Readonly<Record<CardType, readonly string[]>>>> = {
  gentle: {
    dare: ['Ôm mình thật lâu, không nói gì', 'Hôn lên trán mình', 'Khen mình ba điều, nhìn vào mắt mình'],
    truth: ['Lần đầu gặp, bạn nghĩ gì về mình?', 'Khoảnh khắc nào bên mình bạn nhớ nhất?'],
  },
  intimate: {
    dare: ['Mát-xa vai cho mình một phút', 'Hôn cổ mình thật chậm', 'Thì thầm vào tai mình một điều ngọt ngào'],
    truth: ['Bạn thích mình mặc gì nhất?', 'Chạm vào đâu làm bạn rùng mình nhất?'],
  },
  passionate: {
    dare: ['Hôn mình ở chỗ bạn thích nhất', 'Thì thầm điều bạn muốn làm tối nay', 'Dẫn tay mình tới nơi bạn muốn được chạm'],
    truth: ['Điều gì ở mình làm bạn mê nhất?', 'Bạn từng nghĩ về mình lúc nào mà không dám nói?'],
  },
};

export const createPartnerCards = (): PartnerCardsState => ({ phase: 'writing', writer: 0, cards: [] });

export const isPartnerCardId = (id: string | null | undefined): boolean => typeof id === 'string' && id.startsWith(ID_PREFIX);

const otherPlayer = (index: PlayerIndex): PlayerIndex => (index === 0 ? 1 : 0);

/** The text as it will be shown: spaces tidied, at most PARTNER_CARD_MAX_LENGTH characters. */
export const cleanPartnerText = (text: string): string =>
  text.replace(/\s+/g, ' ').trim().slice(0, PARTNER_CARD_MAX_LENGTH);

/** Cards the writer has written so far. */
export const cardsWrittenBy = (state: PartnerCardsState, writer: PlayerIndex): PartnerCard[] =>
  state.cards.filter((card) => card.writer === writer);

/** Adds a card for the other player; an empty text or a full hand changes nothing. */
export const addPartnerCard = (
  state: PartnerCardsState,
  writer: PlayerIndex,
  draft: PartnerCardDraft,
  now: number = Date.now(),
): PartnerCardsState => {
  const text = cleanPartnerText(draft.text);
  if (!text || state.phase !== 'writing' || cardsWrittenBy(state, writer).length >= PARTNER_CARD_LIMIT) return state;
  const card: PartnerCard = {
    id: `${ID_PREFIX}${writer}-${cardsWrittenBy(state, writer).length + 1}-${now.toString(36)}`,
    writer,
    recipient: otherPlayer(writer),
    type: draft.type === 'truth' ? 'truth' : 'dare',
    heat: draft.heat in PARTNER_HEATS ? draft.heat : 'gentle',
    text,
    played: false,
  };
  return { ...state, cards: [...state.cards, card] };
};

export const removePartnerCard = (state: PartnerCardsState, id: string): PartnerCardsState =>
  state.phase === 'writing' ? { ...state, cards: state.cards.filter((card) => card.id !== id) } : state;

/** The writer is done (or passed): the other one writes, then the cards wait for the game. */
export const finishWriting = (state: PartnerCardsState): PartnerCardsState =>
  state.phase !== 'writing'
    ? state
    : state.writer === 0
      ? { ...state, writer: 1 }
      : { ...state, phase: 'ready' };

export interface DuePartnerCardOptions {
  recipient: PlayerIndex;
  intimacyPercent: number;
  /** A garment is due on this turn: a Truth waits. */
  clothingDue?: boolean;
  random?: () => number;
}

/** The written card that takes this draw, or null for an ordinary draw. */
export const pickDuePartnerCard = (state: PartnerCardsState | null, options: DuePartnerCardOptions): PartnerCard | null => {
  if (!state || state.phase !== 'ready' || options.intimacyPercent >= 100) return null;
  const random = options.random ?? Math.random;
  const waiting = state.cards
    .filter((card) => !card.played && card.recipient === options.recipient)
    .filter((card) => options.intimacyPercent >= PARTNER_HEATS[card.heat].min)
    .filter((card) => !(options.clothingDue && card.type === 'truth'))
    // The part that ends first goes first.
    .sort((a, b) => PARTNER_HEATS[a.heat].max - PARTNER_HEATS[b.heat].max);
  if (waiting.length === 0) return null;
  const forced = waiting.find((card) => options.intimacyPercent >= PARTNER_HEATS[card.heat].max - PARTNER_CARD_FORCE_MARGIN);
  if (forced) return forced;
  // A Truth cannot come while a garment is due, which in the upper parts is most turns: it takes the
  // first free turn instead of a 40% chance, or it would often never come (simulate-journey, B4).
  if (waiting[0].type === 'truth') return waiting[0];
  return random() < PARTNER_CARD_CHANCE ? waiting[0] : null;
};

export const markPartnerCardPlayed = (state: PartnerCardsState, id: string): PartnerCardsState => ({
  ...state,
  cards: state.cards.map((card) => (card.id === id ? { ...card, played: true } : card)),
});

/** A played card can be taken back with "Hoàn tác". */
export const unmarkPartnerCardPlayed = (state: PartnerCardsState, id: string): PartnerCardsState => ({
  ...state,
  cards: state.cards.map((card) => (card.id === id ? { ...card, played: false } : card)),
});

/** The card as the table deals it: a standard card with the stars of its heat. */
export const toPartnerCardItem = (card: PartnerCard): CardItem => ({
  id: card.id,
  type: card.type,
  level: card.heat,
  content: card.text,
  deck: 'standard',
  isCustom: true,
  timerSeconds: null,
  progression: { difficultyStars: PARTNER_HEATS[card.heat].stars },
});

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isPlayerIndex = (value: unknown): value is PlayerIndex => value === 0 || value === 1;

/** Reads the cards of a saved game; anything damaged is left out. */
export const hydratePartnerCards = (value: unknown): PartnerCardsState | null => {
  if (!isRecord(value)) return null;
  const cards = Array.isArray(value.cards) ? value.cards : [];
  const seen = new Set<string>();
  const hydrated: PartnerCard[] = [];
  for (const item of cards) {
    if (!isRecord(item) || !isPartnerCardId(item.id as string) || seen.has(item.id as string)) continue;
    const text = typeof item.text === 'string' ? cleanPartnerText(item.text) : '';
    if (!text || !isPlayerIndex(item.writer) || !isPlayerIndex(item.recipient) || item.writer === item.recipient) continue;
    const heat = typeof item.heat === 'string' && item.heat in PARTNER_HEATS ? item.heat as PartnerCardHeat : null;
    if (!heat) continue;
    seen.add(item.id as string);
    hydrated.push({
      id: item.id as string,
      writer: item.writer,
      recipient: item.recipient,
      type: item.type === 'truth' ? 'truth' : 'dare',
      heat,
      text,
      played: item.played === true,
    });
  }
  return {
    phase: value.phase === 'writing' ? 'writing' : 'ready',
    writer: isPlayerIndex(value.writer) ? value.writer : 0,
    cards: hydrated,
  };
};
