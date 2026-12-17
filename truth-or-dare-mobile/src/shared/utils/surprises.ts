// Synced from truth-or-dare-for-couples/src/utils/surprises.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
import type { CardItem, GameLength, GamePace, PlayerIndex, PlayerRewardState } from '../types';
import { getCardDeck, getGainScale } from './progression';

/**
 * Quà & bất ngờ (GameSettings.surprises, on unless the couple turns it off in Setup), in Cổ điển and
 * Biến tấu alike: what makes one game unlike the last.
 * - A temperament drawn at the start and never shown (calm, normal, fiery) sets how fast Tim Hồng
 *   fills (TEMPERAMENT_GAIN_SCALE) and how often the surprises below come, so some games warm up
 *   faster than others and run a few minutes shorter.
 * - Lá bất ngờ: now and then before SURPRISE_MAX_PERCENT Tim Hồng, a card one star above what the
 *   clothes allow, chosen only among cards that take nothing off and ask for no outfit
 *   (progression.ts, selectSurpriseJourneyCard), and only while the clothing plan has room to spare.
 *   Done, it adds SURPRISE_HEART_BONUS.
 * - Lá vàng: now and then a drawn card is golden: done, its stars count GOLDEN_STAR_MULTIPLIER times.
 *   It leaves Tim Hồng alone: a faster Tim Hồng piles the garments up at the end.
 * - Hộp quà: now and then before a draw, a gift for the player whose turn it is.
 * - Vòng quay: once a game, somewhere between 30 and 70% Tim Hồng, a gift or a small playful forfeit.
 * - Chuỗi lửa: cards done in a row; STREAK_STARS_AT in a row gives both players stars, STREAK_REROLL_AT
 *   a free card swap; a skipped card starts a new chain.
 * - Đặt cược: before a timed Dare starts, the partner may bet 1–3★ that it gets done in time.
 * - Phạt nhẹ: when a card is skipped, a small forfeit may be spun instead of the other choices.
 * Nothing here takes clothes off outside the clothing schedule and the penalty rules, nothing
 * changes which cards an outfit allows, and all of it can be refused.
 *
 * Shared with the app (synced to truth-or-dare-mobile/src/shared/utils): edit it here.
 */

export type GameTemperament = 'calm' | 'normal' | 'fiery';

export interface TemperamentRates {
  /** Chance that a draw that may be a surprise card is one. */
  surprise: number;
  /** Chance that a drawn card is golden. */
  golden: number;
  /** Chance that a gift box waits before the next draw, when one may come. */
  gift: number;
}

/**
 * Tuned with scripts/simulate-journey.ts: about one surprise card, one golden card and one or two
 * gift boxes a game. Only a few early draws may be a surprise (none while a garment is due or while
 * the clothing plan has less than SURPRISE_MIN_SLACK draws to spare), so the chance on such a draw
 * is high; a golden card may be any card, about one draw in fifteen.
 */
export const TEMPERAMENT_RATES: Readonly<Record<GameTemperament, TemperamentRates>> = {
  calm: { surprise: 0.28, golden: 0.05, gift: 0.06 },
  normal: { surprise: 0.5, golden: 0.067, gift: 0.08 },
  fiery: { surprise: 0.72, golden: 0.08, gift: 0.11 },
};

/**
 * How fast Tim Hồng fills in a game of each temperament (the Tim Hồng deck only; the Position deck
 * keeps its own pace): a calm game runs a few minutes longer, a fiery one a few minutes shorter.
 * It multiplies the length and pace scale (getStandardGainScale) and is rounded to whole points per
 * card like them. A short game keeps one speed: it needs every draw for the garments.
 */
export const TEMPERAMENT_GAIN_SCALE: Readonly<Record<GameTemperament, number>> = {
  calm: 0.88,
  normal: 1,
  fiery: 1.15,
};

/** The temperament's Tim Hồng scale; 1 when the surprises are off. */
export const getTemperamentGainScale = (
  state: Pick<SurpriseState, 'temperament'> | null | undefined,
  on: boolean,
): number => (on && state ? TEMPERAMENT_GAIN_SCALE[state.temperament] : 1);

/**
 * How much each Tim Hồng card fills in this game: its length and pace (progression.getGainScale)
 * and, in a game of normal length with the surprises on, its temperament. The card clock of the
 * clothing plan uses the same.
 */
export const getStandardGainScale = (
  length: GameLength | null | undefined,
  pace: GamePace | null | undefined,
  state: Pick<SurpriseState, 'temperament'> | null | undefined,
  on: boolean,
): number => getGainScale(length, pace) * getTemperamentGainScale(state, on && length !== 'short');

/** Lá bất ngờ: Tim Hồng bonus for a surprise card done, on top of its stars. */
export const SURPRISE_HEART_BONUS = 2;
/** Surprise cards come only before this Tim Hồng %: later, many stars are the rule anyway. */
export const SURPRISE_MAX_PERCENT = 60;
/** The first draw that may be a surprise (1-based). */
export const SURPRISE_FIRST_DRAW = 3;
export const SURPRISE_MAX_PER_GAME = 2;
/** Draws at least between two surprise cards. */
export const SURPRISE_MIN_GAP = 4;
/**
 * Draws the clothing plan must have to spare for a surprise card: it costs about one draw, and with
 * less room the garments would come off back to back. In practice the surprise cards come early
 * (half of them before 10% Tim Hồng) and hardly ever in a short game, where every draw is needed.
 */
export const SURPRISE_MIN_SLACK = 3;

/** Lá vàng: done, the card's stars count this many times. */
export const GOLDEN_STAR_MULTIPLIER = 2;
/** The stars a golden card done gives on top of its own. */
export const goldenExtraStars = (cardStars: number): number =>
  Math.max(1, Math.round(cardStars * (GOLDEN_STAR_MULTIPLIER - 1)));

export const GIFT_MAX_PER_GAME = 2;
/** Turns (in either deck) at least between two gift boxes. */
export const GIFT_MIN_GAP = 5;
/** The first turn a gift box may come before (1-based, either deck). */
export const GIFT_FIRST_DRAW = 3;
export const GIFT_STARS = 3;

/** The lucky wheel waits at a Tim Hồng % drawn in this range at the start of the game. */
export const WHEEL_RANGE = [30, 70] as const;

/** Chuỗi lửa: each chain pays once at each mark; only a skipped card starts a new chain. */
export const STREAK_STARS_AT = 3;
export const STREAK_STARS = 2;
export const STREAK_REROLL_AT = 5;

export const BET_CHOICES = [1, 2, 3] as const;

export type GiftKind = 'stars' | 'reroll' | 'lighter' | 'pick_for_partner' | 'pair';

/** Gifts waiting to be used, per player. */
export interface GiftTokens {
  /** A free "Đổi lá" (on the table or in the Position deck). */
  reroll: number;
  /** A free "Rút 2 chọn 1" in the Position deck. */
  pair: number;
  /** At the partner's next draw, this player picks one of two cards for them. */
  pickForPartner: number;
}

export interface StarBet {
  cardId: string;
  bettor: PlayerIndex;
  stars: number;
}

export type BonusCardKind = 'surprise' | 'golden';

export interface SurpriseState {
  temperament: GameTemperament;
  /** Tim Hồng draws dealt so far in this game. */
  draws: number;
  surpriseCards: number;
  lastSurpriseDraw: number | null;
  goldenCards: number;
  /** The card on the table is a surprise or a golden card. */
  bonus: { cardId: string; kind: BonusCardKind } | null;
  /**
   * Turns ended so far, in either deck (a card done, skipped or passed). The gift boxes count in
   * turns: the Tim Hồng draws stop at the Position deck, where boxes come too.
   */
  turns: number;
  giftBoxes: number;
  /** The turn (1-based) a gift box came before. */
  lastGiftTurn: number | null;
  /** A gift box waits before the next draw (decided when the turn before ended). */
  giftDue: boolean;
  /** Tim Hồng % from which the lucky wheel waits before a draw; null once it was offered. */
  wheelAt: number | null;
  /** Cards done in a row in the current chain. */
  streak: number;
  bestStreak: number;
  tokens: [GiftTokens, GiftTokens];
  bet: StarBet | null;
  /** Light forfeits met in this game (indexes of LIGHT_FORFEITS), so they do not repeat. */
  forfeitsUsed: number[];
}

const noTokens = (): GiftTokens => ({ reroll: 0, pair: 0, pickForPartner: 0 });

/** calm 25%, normal 50%, fiery 25%. */
export const pickTemperament = (random: () => number = Math.random): GameTemperament => {
  const roll = random();
  return roll < 0.25 ? 'calm' : roll < 0.75 ? 'normal' : 'fiery';
};

export const createSurpriseState = (random: () => number = Math.random): SurpriseState => {
  const temperament = pickTemperament(random);
  const [low, high] = WHEEL_RANGE;
  return {
    temperament,
    draws: 0,
    surpriseCards: 0,
    lastSurpriseDraw: null,
    goldenCards: 0,
    bonus: null,
    turns: 0,
    giftBoxes: 0,
    lastGiftTurn: null,
    giftDue: false,
    wheelAt: low + Math.min(high - low, Math.floor(random() * (high - low + 1))),
    streak: 0,
    bestStreak: 0,
    tokens: [noTokens(), noTokens()],
    bet: null,
    forfeitsUsed: [],
  };
};

export interface SurpriseDrawContext {
  intimacyPercent: number;
  /**
   * A garment is due on this draw: the card must be a Dare that takes it off. (The draw right after
   * a removal may be a surprise card: it takes nothing off either.)
   */
  clothingDue: boolean;
  /**
   * Draws to spare in the clothing plan (dynamicClothingScheduler.ts, getClothingPlanSlack): a
   * surprise card hurries Tim Hồng, so it comes only while the garments still have room.
   */
  clothingSlack: number;
  /** A "Tăng khó" is waiting for this draw. */
  boostPending: boolean;
}

/** Whether this Tim Hồng draw may be a surprise card, before chance decides. */
export const maySurpriseDraw = (state: SurpriseState, context: SurpriseDrawContext): boolean => {
  const draw = state.draws + 1;
  return context.intimacyPercent < SURPRISE_MAX_PERCENT
    && draw >= SURPRISE_FIRST_DRAW
    && state.surpriseCards < SURPRISE_MAX_PER_GAME
    && (state.lastSurpriseDraw === null || draw - state.lastSurpriseDraw >= SURPRISE_MIN_GAP)
    && !context.clothingDue
    && context.clothingSlack >= SURPRISE_MIN_SLACK
    && !context.boostPending;
};

export const rollSurpriseDraw = (
  state: SurpriseState,
  context: SurpriseDrawContext,
  random: () => number = Math.random,
): boolean => maySurpriseDraw(state, context) && random() < TEMPERAMENT_RATES[state.temperament].surprise;

/**
 * A drawn card that may turn golden: a deck card of the Tim Hồng part, not a surprise card, and not
 * a card with a gameplay effect ("Chuyển lượt" gives no stars, so its gold would be lost).
 */
export const rollGoldenCard = (
  state: SurpriseState,
  card: CardItem,
  random: () => number = Math.random,
): boolean => getCardDeck(card) !== 'position' && !card.gameplayEffect
  && random() < TEMPERAMENT_RATES[state.temperament].golden;

/** A Tim Hồng card was dealt (a written card too): count it, and mark it when it is special. */
export const recordSurpriseDraw = (state: SurpriseState, card: CardItem, kind: BonusCardKind | null): SurpriseState => {
  const draw = state.draws + 1;
  return {
    ...state,
    draws: draw,
    surpriseCards: state.surpriseCards + (kind === 'surprise' ? 1 : 0),
    lastSurpriseDraw: kind === 'surprise' ? draw : state.lastSurpriseDraw,
    goldenCards: state.goldenCards + (kind === 'golden' ? 1 : 0),
    bonus: kind ? { cardId: card.id, kind } : null,
    bet: null,
  };
};

/** The special kind of the card on the table, if any. */
export const getBonusKind = (state: SurpriseState, card: CardItem | null): BonusCardKind | null =>
  card && state.bonus?.cardId === card.id ? state.bonus.kind : null;

export interface TurnEnd {
  state: SurpriseState;
  /** STREAK_STARS for both players, STREAK_REROLL_AT a free swap for the player, or nothing. */
  streakReward: 'stars' | 'reroll' | null;
}

/**
 * A turn of the game ended (a card done or skipped, in either deck): the chain grows or breaks,
 * and chance decides whether a gift box waits before the next draw.
 */
export const endSurpriseTurn = (
  state: SurpriseState,
  completed: boolean,
  random: () => number = Math.random,
): TurnEnd => {
  const streak = completed ? state.streak + 1 : 0;
  const streakReward = streak === STREAK_STARS_AT ? 'stars' : streak === STREAK_REROLL_AT ? 'reroll' : null;
  const turns = state.turns + 1;
  /** The turn the next draw opens. */
  const nextTurn = turns + 1;
  const giftMay = state.giftBoxes < GIFT_MAX_PER_GAME
    && nextTurn >= GIFT_FIRST_DRAW
    && (state.lastGiftTurn === null || nextTurn - state.lastGiftTurn >= GIFT_MIN_GAP);
  return {
    streakReward,
    state: {
      ...state,
      turns,
      streak,
      bestStreak: Math.max(state.bestStreak, streak),
      bonus: null,
      bet: null,
      giftDue: state.giftDue || (giftMay && random() < TEMPERAMENT_RATES[state.temperament].gift),
    },
  };
};

/**
 * A "Chuyển lượt" card: the turn passes without a card done or skipped. It counts as a turn, and
 * the chain and the gift boxes are left as they are.
 */
export const passSurpriseTurn = (state: SurpriseState): SurpriseState => ({
  ...state,
  turns: state.turns + 1,
  bonus: null,
  bet: null,
});

/** A gift box was opened (or left closed): it is behind the couple. */
export const finishGiftBox = (state: SurpriseState): SurpriseState => ({
  ...state,
  giftDue: false,
  giftBoxes: state.giftBoxes + 1,
  lastGiftTurn: state.turns + 1,
});

/**
 * The Position deck opens: a "Chọn lá cho đối phương" not used yet has no use there, so it becomes
 * a free "Rút 2 chọn 1" of the same player. Returns the state and how many were turned.
 */
export const convertTokensForPosition = (state: SurpriseState): { state: SurpriseState; converted: [number, number] } => {
  const converted: [number, number] = [state.tokens[0].pickForPartner, state.tokens[1].pickForPartner];
  if (converted[0] + converted[1] === 0) return { state, converted };
  const tokens = state.tokens.map((current) => ({
    ...current,
    pair: current.pair + current.pickForPartner,
    pickForPartner: 0,
  })) as [GiftTokens, GiftTokens];
  return { state: { ...state, tokens }, converted };
};

const STANDARD_GIFTS: readonly (readonly [GiftKind, number])[] = [['stars', 3], ['reroll', 2], ['lighter', 2], ['pick_for_partner', 2]];
const POSITION_GIFTS: readonly (readonly [GiftKind, number])[] = [['stars', 3], ['reroll', 2], ['pair', 2]];

/**
 * The gift in the box, by weight. "Thêm Lá nhẹ hơn" comes only to a player who has used theirs;
 * in the Position deck the gifts are those that help there.
 */
export const pickGift = (
  phase: 'standard' | 'position',
  random: () => number = Math.random,
  options: { lighterUsed?: boolean } = {},
): GiftKind => {
  const table = (phase === 'position' ? POSITION_GIFTS : STANDARD_GIFTS)
    .filter(([kind]) => kind !== 'lighter' || options.lighterUsed);
  const total = table.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = random() * total;
  for (const [kind, weight] of table) {
    roll -= weight;
    if (roll < 0) return kind;
  }
  return table[table.length - 1][0];
};

/** Gives a token gift to a player ("stars" and "lighter" are given on the spot, not kept). */
export const addGiftToken = (state: SurpriseState, player: PlayerIndex, gift: GiftKind): SurpriseState => {
  const key: keyof GiftTokens | null = gift === 'reroll' ? 'reroll' : gift === 'pair' ? 'pair' : gift === 'pick_for_partner' ? 'pickForPartner' : null;
  if (!key) return state;
  const tokens = state.tokens.map((current, index) => (index === player ? { ...current, [key]: current[key] + 1 } : current)) as [GiftTokens, GiftTokens];
  return { ...state, tokens };
};

/** Uses one token; returns null when the player has none of that kind. */
export const spendGiftToken = (state: SurpriseState, player: PlayerIndex, key: keyof GiftTokens): SurpriseState | null => {
  if (state.tokens[player][key] <= 0) return null;
  const tokens = state.tokens.map((current, index) => (index === player ? { ...current, [key]: current[key] - 1 } : current)) as [GiftTokens, GiftTokens];
  return { ...state, tokens };
};

/** The holder of a token of this kind: the given player first, then the partner (the Position deck shares). */
export const findTokenHolder = (state: SurpriseState, first: PlayerIndex, key: keyof GiftTokens): PlayerIndex | null => {
  const partner: PlayerIndex = first === 0 ? 1 : 0;
  if (state.tokens[first][key] > 0) return first;
  if (state.tokens[partner][key] > 0) return partner;
  return null;
};

export const isWheelDue = (state: SurpriseState, intimacyPercent: number): boolean =>
  state.wheelAt !== null && intimacyPercent >= state.wheelAt && intimacyPercent < 100;

export const finishWheel = (state: SurpriseState): SurpriseState => ({ ...state, wheelAt: null });

/** A slice of the lucky wheel: a gift for the player whose turn it is, or a forfeit for one of the two. */
export type WheelSlice = { kind: 'gift'; gift: GiftKind } | { kind: 'forfeit' };

/** Eight slices, gifts and forfeits in turn. */
export const WHEEL_SLICES: readonly WheelSlice[] = [
  { kind: 'gift', gift: 'stars' },
  { kind: 'forfeit' },
  { kind: 'gift', gift: 'reroll' },
  { kind: 'forfeit' },
  { kind: 'gift', gift: 'pick_for_partner' },
  { kind: 'forfeit' },
  { kind: 'gift', gift: 'stars' },
  { kind: 'forfeit' },
];

export interface WheelSpin {
  index: number;
  slice: WheelSlice;
  /** Who does the forfeit (a forfeit slice) or gets the gift (the player whose turn it is). */
  player: PlayerIndex;
}

export const spinWheel = (currentPlayer: PlayerIndex, random: () => number = Math.random): WheelSpin => {
  const index = Math.min(WHEEL_SLICES.length - 1, Math.floor(random() * WHEEL_SLICES.length));
  const slice = WHEEL_SLICES[index];
  const player: PlayerIndex = slice.kind === 'forfeit' ? (random() < 0.5 ? 0 : 1) : currentPlayer;
  return { index, slice, player };
};

/** A bet may be offered on a timed Dare of the Tim Hồng deck, before its countdown starts. */
export const canOfferBet = (
  card: CardItem | null,
  options: { timerStarted: boolean; bettorBalance: number },
): boolean => Boolean(card)
  && getCardDeck(card as CardItem) !== 'position'
  && card!.type === 'dare'
  && Boolean(card!.timerSeconds)
  && !options.timerStarted
  && options.bettorBalance >= BET_CHOICES[0];

export const placeBet = (state: SurpriseState, bet: StarBet): SurpriseState => ({ ...state, bet });

/**
 * Settles a bet: the partner puts up stars as a prize for a timed Dare done in time. Done in time,
 * the player gets the stake; late or skipped, it goes back to the bettor. The stake was taken from
 * the bettor when the bet was placed (takeStars), so a bet never makes stars from nothing and a
 * skip never pays.
 */
export const settleBet = (bet: StarBet, madeIt: boolean): { bettorGets: number; playerGets: number } =>
  (madeIt ? { bettorGets: 0, playerGets: bet.stars } : { bettorGets: bet.stars, playerGets: 0 });

/** Takes stars from one wallet (a bet's stake); null when the wallet cannot cover it. */
export const takeStars = (
  rewards: readonly [PlayerRewardState, PlayerRewardState],
  player: PlayerIndex,
  stars: number,
): [PlayerRewardState, PlayerRewardState] | null => {
  const amount = Math.max(0, Math.floor(stars));
  if (rewards[player].starBalance < amount) return null;
  return rewards.map((reward, index) => (index === player ? { ...reward, starBalance: reward.starBalance - amount } : reward)) as [PlayerRewardState, PlayerRewardState];
};

/** Gives stars back to a wallet (a bet's stake): they were the player's already, so they are not "earned". */
export const returnStars = (
  rewards: readonly [PlayerRewardState, PlayerRewardState],
  player: PlayerIndex,
  stars: number,
): [PlayerRewardState, PlayerRewardState] => {
  const amount = Math.max(0, Math.floor(stars));
  return rewards.map((reward, index) => (index === player ? { ...reward, starBalance: reward.starBalance + amount } : reward)) as [PlayerRewardState, PlayerRewardState];
};

/** A small forfeit, picked at random from those not met in this game while some are left. */
export const pickForfeitIndex = (count: number, used: readonly number[], random: () => number = Math.random): number => {
  const left = Array.from({ length: count }, (_, index) => index).filter((index) => !used.includes(index));
  const pool = left.length > 0 ? left : Array.from({ length: count }, (_, index) => index);
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
};

const isTemperament = (value: unknown): value is GameTemperament => value === 'calm' || value === 'normal' || value === 'fiery';
const count = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0);
const drawOrNull = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : null);
const player = (value: unknown): PlayerIndex | null => (value === 0 || value === 1 ? value : null);
const indexes = (value: unknown): number[] => (Array.isArray(value)
  ? value.filter((item): item is number => typeof item === 'number' && Number.isInteger(item) && item >= 0)
  : []);

const hydrateTokens = (value: unknown): GiftTokens => {
  const tokens = (value && typeof value === 'object' ? value : {}) as Partial<Record<keyof GiftTokens, unknown>>;
  return { reroll: count(tokens.reroll), pair: count(tokens.pair), pickForPartner: count(tokens.pickForPartner) };
};

/**
 * Reads the surprises of a saved game. A game saved before they existed gets a fresh state with
 * its draws counted from the cards it has used, and no wheel (it may be far along already).
 */
export const hydrateSurpriseState = (value: unknown, usedDraws = 0, random: () => number = Math.random): SurpriseState => {
  if (!value || typeof value !== 'object') {
    return { ...createSurpriseState(random), draws: usedDraws, turns: usedDraws, wheelAt: null };
  }
  const saved = value as Partial<Record<keyof SurpriseState, unknown>>;
  const bonus = saved.bonus && typeof saved.bonus === 'object' ? saved.bonus as { cardId?: unknown; kind?: unknown } : null;
  const bet = saved.bet && typeof saved.bet === 'object' ? saved.bet as { cardId?: unknown; bettor?: unknown; stars?: unknown } : null;
  const tokens = Array.isArray(saved.tokens) ? saved.tokens : [];
  return {
    temperament: isTemperament(saved.temperament) ? saved.temperament : 'normal',
    draws: count(saved.draws),
    surpriseCards: count(saved.surpriseCards),
    lastSurpriseDraw: drawOrNull(saved.lastSurpriseDraw),
    goldenCards: count(saved.goldenCards),
    bonus: bonus && typeof bonus.cardId === 'string' && (bonus.kind === 'surprise' || bonus.kind === 'golden')
      ? { cardId: bonus.cardId, kind: bonus.kind }
      : null,
    // Saved before 17/12: the turns were the Tim Hồng draws, and the last box was counted in them.
    turns: saved.turns === undefined ? count(saved.draws) : count(saved.turns),
    giftBoxes: count(saved.giftBoxes),
    lastGiftTurn: drawOrNull(saved.lastGiftTurn ?? (saved as { lastGiftDraw?: unknown }).lastGiftDraw),
    giftDue: saved.giftDue === true,
    wheelAt: typeof saved.wheelAt === 'number' && saved.wheelAt >= 0 && saved.wheelAt <= 100 ? saved.wheelAt : null,
    streak: count(saved.streak),
    bestStreak: count(saved.bestStreak),
    tokens: [hydrateTokens(tokens[0]), hydrateTokens(tokens[1])],
    bet: bet && typeof bet.cardId === 'string' && player(bet.bettor) !== null && count(bet.stars) > 0
      ? { cardId: bet.cardId, bettor: player(bet.bettor) as PlayerIndex, stars: count(bet.stars) }
      : null,
    forfeitsUsed: indexes(saved.forfeitsUsed),
  };
};
