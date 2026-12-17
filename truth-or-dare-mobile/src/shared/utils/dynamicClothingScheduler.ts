// Synced from truth-or-dare-for-couples/src/utils/dynamicClothingScheduler.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
import {
  CardItem,
  CardType,
  ClothingEffect,
  OutfitState,
  PlayerIndex,
  ProgressionConfig,
} from '../types';
import { DEFAULT_PROGRESSION_CONFIG, DIFFICULTY_STARS, getProgressionBand } from './progression';
import { getPresentGarmentSlots, getRemovableGarments } from './wardrobe';

export interface DynamicClothingScheduleItem {
  id: string;
  targetPlayerIndex: PlayerIndex;
  /** The Tim Hồng expected on the planned card; what triggers the removal in games saved before 01/12/2026. */
  triggerIntimacyPercent: number;
  /**
   * The turn (1 = the first draw) the removal is planned on. Planned in cards, not in percents: Tim
   * Hồng runs ahead of the plan when the removals themselves add to it, and percent triggers then came
   * due all at once. Missing in older saves.
   */
  triggerRound?: number;
  status: 'pending' | 'triggered' | 'completed' | 'skipped_rescheduled';
}

export interface DynamicClothingSchedulerState {
  items: DynamicClothingScheduleItem[];
  targetGarmentCounts: [number, number];
  completedRemovals: [number, number];
  lastTriggeredRound: number;
  /**
   * The turn on which a garment last came off in Tim Hồng, whatever asked for it (the schedule, a
   * card of its own, a skip penalty). Missing in games saved before 01/12/2026.
   */
  lastRemovalRound?: number;
}

// ----- The card clock (GAMEPLAY_VA_LOGIC.md, "Lịch cởi đồ") -----

/** The first garment comes off on the 4th or the 5th card of a game (owner, 01/12/2026). */
export const FIRST_REMOVAL_CARDS: readonly [number, number] = [4, 5];
/**
 * The last planned removal leaves this many cards before Tim Hồng is expected to be full. A short game
 * with many garments gives up all but one of them first.
 */
export const REMOVAL_END_MARGIN_CARDS = 2;
/** A skipped or swapped removal comes back this many cards later. */
export const SKIPPED_REMOVAL_DELAY_CARDS = 2;
/**
 * The share of draws a couple completes: a skipped card adds nothing to Tim Hồng. From the journey
 * simulator, about 19 of 20.5 Tim Hồng draws are completed.
 */
export const EXPECTED_COMPLETION_SHARE = 1;

/**
 * Tim Hồng along the draws of a game, as expected from the progression config, the game length and
 * the couple's pace. The removals are planned on it, so they spread over the cards and not over the
 * percents: late in a game every card fills more, and a plan in percents bunched up at the end.
 */
export interface CardClock {
  /** The expected Tim Hồng before each draw: percents[k] comes before draw k + 1, percents[0] = 0, the last is 100. */
  readonly percents: readonly number[];
  /** What a card that takes a garment adds on top of its own gain (cardRemovalBonus, scaled). */
  readonly removalBonus: number;
}

/** What one draw adds to Tim Hồng on average at this level: the star mix of its band, times completion. */
const expectedDrawGain = (
  percent: number,
  config: ProgressionConfig,
  scale: number,
  bandShift: -1 | 0 | 1,
): number => {
  const band = getProgressionBand(percent, config, bandShift);
  let weights = 0;
  let gain = 0;
  for (const star of DIFFICULTY_STARS) {
    const weight = Math.max(0, band.starWeights[star] ?? 0);
    weights += weight;
    gain += weight * config.starGains[star] * scale;
  }
  const perCard = weights > 0
    ? gain / weights
    : Math.max(...DIFFICULTY_STARS.map((star) => config.starGains[star])) * scale;
  return Math.max(0.5, perCard * EXPECTED_COMPLETION_SHARE);
};

/**
 * The card clock of a game: the progression config in play (Admin may change it), the gain scale of
 * the game (surprises.getStandardGainScale: length, pace and temperament) and the pace's band shift
 * (getPaceBandShift).
 */
export const buildCardClock = (
  config: ProgressionConfig = DEFAULT_PROGRESSION_CONFIG,
  scale = 1,
  bandShift: -1 | 0 | 1 = 0,
): CardClock => {
  const percents = [0];
  let percent = 0;
  while (percent < 100 && percents.length < 400) {
    percent = Math.min(100, percent + expectedDrawGain(percent, config, scale, bandShift));
    percents.push(percent);
  }
  return { percents, removalBonus: Math.max(0, config.cardRemovalBonus * scale) };
};

/** A standard game at its own pace with the default config: what callers without a clock get. */
export const STANDARD_CARD_CLOCK: CardClock = buildCardClock();

/** Where `percent` falls on the clock, in draws: 0 before the first draw, 2.5 half way through the third. */
const clockPosition = (clock: CardClock, percent: number): number => {
  const list = clock.percents;
  if (percent <= list[0]) return 0;
  for (let index = 1; index < list.length; index += 1) {
    if (list[index] >= percent) {
      const span = list[index] - list[index - 1];
      return index - 1 + (span > 0 ? (percent - list[index - 1]) / span : 1);
    }
  }
  return list.length - 1;
};

/** The expected Tim Hồng at a (fractional) draw position. */
const clockPercent = (clock: CardClock, position: number): number => {
  const list = clock.percents;
  if (position <= 0) return list[0];
  if (position >= list.length - 1) return list[list.length - 1];
  const index = Math.floor(position);
  return list[index] + (list[index + 1] - list[index]) * (position - index);
};

/**
 * The draws expected before Tim Hồng is full, the coming one included, when `garments` more come off
 * on the way (each one adds the removal bonus).
 */
export const expectedDrawsLeft = (clock: CardClock, percent: number, garments: number): number => {
  if (percent >= 100) return 0;
  const end = clockPosition(clock, Math.max(0, 100 - garments * clock.removalBonus));
  return Math.max(0, end - clockPosition(clock, percent));
};

/**
 * Who loses the next garment: random, but neither player gets ahead of their share of the garments
 * by more than one. (It used to alternate strictly, which the couple could see coming.)
 */
const balancedTargets = (counts: readonly [number, number], random: () => number): PlayerIndex[] => {
  const total = counts[0] + counts[1];
  const taken: [number, number] = [0, 0];
  const targets: PlayerIndex[] = [];
  const players = [0, 1] as const;
  for (let step = 1; step <= total; step += 1) {
    const open = players.filter((player) => taken[player] < counts[player]);
    const balanced = open.filter((player) => players.every((index) =>
      Math.abs(taken[index] + (index === player ? 1 : 0) - (step * counts[index]) / total) <= 1));
    const options = balanced.length > 0 ? balanced : open;
    const player = options[Math.min(options.length - 1, Math.floor(random() * options.length))];
    taken[player] += 1;
    targets.push(player);
  }
  return targets;
};

/**
 * The draws (0 = the first) that carry the planned removals. The first is the 4th or 5th card; the
 * last leaves REMOVAL_END_MARGIN_CARDS before Tim Hồng is expected to be full. In between, each one
 * takes a random place in its own stretch of the cards, with a card without a removal between two of
 * them. A short game with many garments has no room for that: its removals come in twos, and the
 * twos are spread over the game instead of piling up at the end.
 */
const planRemovalDraws = (count: number, clock: CardClock, random: () => number): number[] => {
  if (count <= 0) return [];
  // Each planned removal adds its bonus, so the game is a little shorter than the bare clock.
  const drawsToFull = Math.max(1, Math.ceil(clockPosition(clock, Math.max(0, 100 - count * clock.removalBonus))));
  return spreadRemovalDraws(count, FIRST_REMOVAL_CARDS[0] - 1 + (random() < 0.5 ? 0 : 1), drawsToFull, random, FIRST_REMOVAL_CARDS[0] - 1);
};

/**
 * The rules of planRemovalDraws: `count` removals from the draw `first` on, the last one
 * REMOVAL_END_MARGIN_CARDS before `drawsToFull` (less when the game has no room for it), a card
 * without a removal between two of them, or runs (twos) spread out when there is no room. Short of
 * room, the first one may move back to `earliest`.
 */
const spreadRemovalDraws = (
  count: number,
  start: number,
  drawsToFull: number,
  random: () => number,
  earliest: number,
): number[] => {
  const needed = 2 * count - 1;
  /** The draws from `from` to the last one the plan may use. */
  const room = (from: number, margin: number) => drawsToFull - margin - from;
  let first = start;
  let margin = REMOVAL_END_MARGIN_CARDS;
  while (margin > 1 && room(first, margin) < needed) margin -= 1;
  if (room(first, margin) < needed) first = earliest;
  while (margin > 0 && room(first, margin) < count) margin -= 1;
  const slots = Math.max(count, room(first, margin));

  if (slots < needed) {
    // Runs of removals as even as the free cards allow (twos for a short game), in a random order.
    const runs = Math.min(count, slots - count + 1);
    const sizes = Array.from({ length: runs }, (_, index) => Math.floor(count / runs) + (index < count % runs ? 1 : 0));
    for (let index = sizes.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(random() * (index + 1));
      [sizes[index], sizes[swap]] = [sizes[swap], sizes[index]];
    }
    const draws: number[] = [];
    let draw = first;
    for (const size of sizes) {
      for (let step = 0; step < size; step += 1) draws.push(draw + step);
      draw += size + 1;
    }
    return draws;
  }

  const last = first + slots - 1;
  const draws = [first];
  const rest = count - 1;
  if (rest === 0) return draws;
  const low = first + 2;
  const stretch = (last - low + 1) / rest;
  const picks = Array.from({ length: rest }, (_, index) => low + Math.floor(index * stretch + random() * stretch));
  for (let index = 0; index < rest; index += 1) {
    picks[index] = Math.max(picks[index], (index === 0 ? first : picks[index - 1]) + 2);
  }
  for (let index = rest - 1; index >= 0; index -= 1) {
    picks[index] = Math.min(picks[index], index === rest - 1 ? last : picks[index + 1] - 2);
  }
  draws.push(...picks);
  return draws;
};

/**
 * Creates the clothing schedule of a game: one trigger per garment in play, planned on the card clock
 * (planRemovalDraws), in a balanced random order of players (balancedTargets). Each trigger is the
 * Tim Hồng expected just before its card, earlier removal bonuses included.
 */
export const createDynamicClothingSchedule = (
  outfits: readonly [OutfitState, OutfitState],
  random: () => number = Math.random,
  clock: CardClock = STANDARD_CARD_CLOCK,
): DynamicClothingSchedulerState => {
  const counts: [number, number] = [
    getPresentGarmentSlots(outfits[0]).length,
    getPresentGarmentSlots(outfits[1]).length,
  ];
  const total = counts[0] + counts[1];
  if (total === 0) {
    return { items: [], targetGarmentCounts: [0, 0], completedRemovals: [0, 0], lastTriggeredRound: 0 };
  }

  const targets = balancedTargets(counts, random);
  const draws = planRemovalDraws(total, clock, random);
  const items: DynamicClothingScheduleItem[] = targets.map((targetIndex, index) => {
    const expected = clockPercent(clock, draws[index]) + index * clock.removalBonus;
    return {
      id: `strip-${index}-${targetIndex}-${Math.round(random() * 10000)}`,
      targetPlayerIndex: targetIndex,
      triggerIntimacyPercent: Math.max(1, Math.min(99, Math.floor(expected))),
      triggerRound: draws[index] + 1,
      status: 'pending' as const,
    };
  });

  return {
    items,
    targetGarmentCounts: counts,
    completedRemovals: [0, 0],
    lastTriggeredRound: 0,
  };
};

/** A removal the table should ask for on this draw. */
export interface ClothingRemovalTrigger {
  targetIndex: PlayerIndex;
  itemId: string;
  /**
   * Every draw left (or nearly) needs a garment before Tim Hồng is full: the next draw is a Dare at
   * once, and anything still on may be asked for.
   */
  urgent: boolean;
}

/** How much room the game has left for the garments still on. */
const removalPressure = (
  intimacyPercent: number,
  outfits: readonly [OutfitState, OutfitState],
  clock: CardClock,
) => {
  const left: [number, number] = [getPresentGarmentSlots(outfits[0]).length, getPresentGarmentSlots(outfits[1]).length];
  const garments = left[0] + left[1];
  const drawsLeft = expectedDrawsLeft(clock, intimacyPercent, garments);
  // Fewer draws left than garments: every one of them needs a removal.
  const urgent = garments > 0 && (intimacyPercent >= 100 || drawsLeft < garments);
  // No room left for a free card between two removals.
  const tight = urgent || drawsLeft < 2 * garments - 1;
  return { left, urgent, tight };
};

/**
 * The draw right after a garment came off (from any source), while the game still has room for a
 * free card between the removals to come: no removal is asked for, and the draw leaves out the cards
 * that take a garment off by themselves (SelectJourneyCardOptions.clothingRest).
 */
export const isClothingRestDraw = (
  state: DynamicClothingSchedulerState,
  intimacyPercent: number,
  outfits: readonly [OutfitState, OutfitState],
  clock: CardClock = STANDARD_CARD_CLOCK,
  round?: number,
): boolean =>
  round !== undefined
  && state.lastRemovalRound !== undefined
  && round <= state.lastRemovalRound + 1
  && !removalPressure(intimacyPercent, outfits, clock).tight;

/**
 * The removal due on this draw, or null.
 *
 * Due: the first pending trigger whose Tim Hồng is reached. Not before the 4th card, and not on a
 * rest draw (isClothingRestDraw). When the draws left are about as many as the garments, the removal
 * is urgent. `round` is the turn number (1 = the first draw); without it the card rules are not
 * applied.
 */
export const getActiveClothingRemovalTarget = (
  state: DynamicClothingSchedulerState,
  intimacyPercent: number,
  outfits: readonly [OutfitState, OutfitState],
  clock: CardClock = STANDARD_CARD_CLOCK,
  round?: number,
): ClothingRemovalTrigger | null => {
  const removable: [boolean, boolean] = [
    getRemovableGarments(outfits[0]).length > 0,
    getRemovableGarments(outfits[1]).length > 0,
  ];
  if (!removable[0] && !removable[1]) return null;

  const { left, urgent } = removalPressure(intimacyPercent, outfits, clock);
  if (!urgent && round !== undefined && round < FIRST_REMOVAL_CARDS[0]) return null;
  if (isClothingRestDraw(state, intimacyPercent, outfits, clock, round)) return null;

  if (urgent) {
    const target: PlayerIndex = removable[0] && removable[1]
      ? (left[0] >= left[1] ? 0 : 1)
      : removable[0] ? 0 : 1;
    const item = state.items.find((it) => it.status !== 'completed' && it.targetPlayerIndex === target)
      ?? state.items.find((it) => it.status !== 'completed');
    return { targetIndex: target, itemId: item?.id ?? `emergency-strip-${target}`, urgent: true };
  }

  for (const item of state.items) {
    if (item.status !== 'pending') continue;
    // Planned in cards. Games saved before 01/12/2026 have only the percent.
    const due = item.triggerRound !== undefined && round !== undefined
      ? round >= item.triggerRound
      : intimacyPercent >= item.triggerIntimacyPercent;
    if (!due) continue;
    const other: PlayerIndex = item.targetPlayerIndex === 0 ? 1 : 0;
    // A player with nothing left to take off passes the trigger on to the other one.
    if (removable[item.targetPlayerIndex]) return { targetIndex: item.targetPlayerIndex, itemId: item.id, urgent: false };
    if (removable[other]) return { targetIndex: other, itemId: item.id, urgent: false };
  }
  return null;
};

/**
 * Whether the next random draw must be a Dare for a due removal: always, now that the plan keeps a
 * card without a removal between two of them. (A due removal used to let one draw pass for a Truth;
 * each wait pushed the next removals later, and they bunched up at the end again.)
 */
export const shouldForceClothingDare = (trigger: ClothingRemovalTrigger | null): boolean => trigger !== null;

/**
 * Why Truth cannot be picked in "choose" mode, or null when it can.
 *
 * Random mode already turns a due draw into a Dare. Without this check, picking
 * Truth every time was a way around every removal, and once Tim Hồng is full a
 * Truth no longer adds anything.
 */
export const getTruthLockReason = ({
  availableTypes,
  forceClothingDare,
  intimacyPercent,
}: {
  availableTypes: readonly CardType[];
  forceClothingDare: boolean;
  intimacyPercent: number;
}): string | null => {
  if (!availableTypes.includes('truth')) return 'Không còn lá phù hợp';
  if (!availableTypes.includes('dare')) return null;
  if (intimacyPercent >= 100) return 'Tim Hồng đã đầy, chỉ còn thử thách';
  if (forceClothingDare) return 'Lượt này đến hẹn cởi đồ';
  return null;
};

/**
 * Injects a clothing removal effect into a card dynamically if not already present.
 * The card text and hint stay untouched; the table renders the removal as a
 * dedicated banner on the card face so it is read aloud with the dare.
 */
export const injectClothingDirective = (
  card: CardItem,
  actorPlayerIndex: PlayerIndex,
  targetPlayerIndex: PlayerIndex,
): CardItem => {
  // If card already has a valid clothing effect targeting the desired recipient, keep it
  if (card.clothingEffect?.kind === 'remove_garment') {
    return card;
  }

  const clothingEffect: ClothingEffect = {
    kind: 'remove_garment',
    target: actorPlayerIndex === targetPlayerIndex ? 'self' : 'opponent',
  };

  return {
    ...card,
    clothingEffect,
  };
};

/**
 * Clothing directives are only attached to Standard Dare cards that do not
 * already carry their own clothing or gameplay effect. Truth questions never
 * receive a removal instruction.
 */
export const shouldInjectClothingDirective = (card: CardItem): boolean =>
  card.type === 'dare'
  && card.deck !== 'position'
  && !card.clothingEffect
  && !card.gameplayEffect;

/**
 * Records a garment removal that did not come from a scheduled trigger
 * (fixed clothing cards, both-removal cards or skip penalties) so the
 * schedule never asks for more removals than the outfits allow. `round` keeps
 * the next scheduled removal off the following card.
 */
export const consumeScheduledRemoval = (
  state: DynamicClothingSchedulerState,
  targetIndex: PlayerIndex,
  round?: number,
): DynamicClothingSchedulerState => {
  const itemIndex = state.items.findIndex(
    (item) => item.status !== 'completed' && item.targetPlayerIndex === targetIndex,
  );
  const completedRemovals: [number, number] = [
    state.completedRemovals[0] + (targetIndex === 0 ? 1 : 0),
    state.completedRemovals[1] + (targetIndex === 1 ? 1 : 0),
  ];
  const removedAt = round === undefined ? {} : { lastRemovalRound: round };
  if (itemIndex < 0) return { ...state, completedRemovals, ...removedAt };
  return {
    ...state,
    completedRemovals,
    ...removedAt,
    items: state.items.map((item, index) =>
      index === itemIndex ? { ...item, status: 'completed' as const } : item,
    ),
  };
};

/**
 * Updates the scheduler state upon card resolution (completed or skipped).
 * A skipped (or swapped) removal comes back SKIPPED_REMOVAL_DELAY_CARDS later on the clock, so the
 * next card is not another removal, and every garment still comes off before Tim Hồng is full.
 */
export const updateDynamicClothingScheduler = (
  state: DynamicClothingSchedulerState,
  itemId: string,
  targetIndex: PlayerIndex,
  result: 'completed' | 'skipped',
  currentIntimacy: number,
  round: number,
  clock: CardClock = STANDARD_CARD_CLOCK,
): DynamicClothingSchedulerState => {
  const itemIndex = state.items.findIndex((it) => it.id === itemId);

  if (result === 'completed') {
    const nextCompleted: [number, number] = [
      state.completedRemovals[0] + (targetIndex === 0 ? 1 : 0),
      state.completedRemovals[1] + (targetIndex === 1 ? 1 : 0),
    ];

    const nextItems = state.items.map((item, index) =>
      index === itemIndex ? { ...item, status: 'completed' as const } : item,
    );

    return {
      ...state,
      items: nextItems,
      completedRemovals: nextCompleted,
      lastTriggeredRound: round,
      lastRemovalRound: round,
    };
  }

  // An item already completed meanwhile (the skip penalty removed a garment from
  // the same player) stays completed; reviving it would ask for an extra removal.
  const later = clockPercent(clock, clockPosition(clock, currentIntimacy) + SKIPPED_REMOVAL_DELAY_CARDS);
  const nextItems = state.items.map((item, index) => {
    if (index === itemIndex && item.status !== 'completed') {
      return {
        ...item,
        status: 'pending' as const,
        triggerIntimacyPercent: Math.max(currentIntimacy + 1, Math.min(99, Math.ceil(later))),
        ...(item.triggerRound !== undefined ? { triggerRound: round + SKIPPED_REMOVAL_DELAY_CARDS } : {}),
      };
    }
    return item;
  });

  return {
    ...state,
    items: nextItems,
    lastTriggeredRound: round,
  };
};

/**
 * Draws to spare in the clothing plan, before a draw: the draws expected until Tim Hồng is full, less
 * the draws the removals still to come need with a card without a removal after each (2n - 1). At 0
 * or below, two removals already have to come close together, so nothing should hurry Tim Hồng
 * (surprises.ts: no surprise card then).
 */
export const getClothingPlanSlack = (
  state: DynamicClothingSchedulerState,
  intimacyPercent: number,
  clock: CardClock,
): number => {
  const pending = state.items.filter((item) => item.status !== 'completed').length;
  if (pending === 0) return Number.POSITIVE_INFINITY;
  return Math.floor(expectedDrawsLeft(clock, intimacyPercent, pending)) - (2 * pending - 1);
};

/**
 * Quà & bất ngờ: a surprise card took Tim Hồng past the card clock, so the game will end
 * sooner than planned. The removals still to come are spread again over the draws now expected to be
 * left, by the rules of the first plan (planRemovalDraws): the next one keeps its place (never before
 * the rest card), the others follow with a card without a removal between two of them while there is
 * room, else in twos spread out, not piled up at the end. `round` is the turn that just ended.
 * Games saved before 01/12/2026 (planned in percents) are left as they are.
 */
export const replanClothingSchedule = (
  state: DynamicClothingSchedulerState,
  intimacyPercent: number,
  clock: CardClock,
  round: number,
  random: () => number = Math.random,
): DynamicClothingSchedulerState => {
  const pending = state.items
    .filter((item) => item.status !== 'completed')
    .sort((a, b) => (a.triggerRound ?? 0) - (b.triggerRound ?? 0));
  if (pending.length === 0 || pending.some((item) => item.triggerRound === undefined)) return state;
  // In draws from 0 (turn 1 is draw 0): the next draw is `round`, the one after it when a garment
  // came off on this turn (the rest card).
  const next = round + (state.lastRemovalRound === round ? 1 : 0);
  const first = Math.max(next, (pending[0].triggerRound ?? 0) - 1);
  const drawsToFull = round + Math.max(1, Math.ceil(expectedDrawsLeft(clock, intimacyPercent, pending.length)));
  const draws = spreadRemovalDraws(pending.length, first, drawsToFull, random, first);
  const now = clockPosition(clock, intimacyPercent);
  const planned = new Map(pending.map((item, index) => [item.id, draws[index]]));
  return {
    ...state,
    items: state.items
      .map((item) => {
        const draw = planned.get(item.id);
        if (draw === undefined) return item;
        const expected = clockPercent(clock, now + (draw - round));
        return {
          ...item,
          triggerRound: draw + 1,
          triggerIntimacyPercent: Math.max(intimacyPercent + 1, Math.min(99, Math.round(expected))),
        };
      })
      .sort((a, b) => (a.triggerRound ?? 0) - (b.triggerRound ?? 0) || a.triggerIntimacyPercent - b.triggerIntimacyPercent),
  };
};

/**
 * The couple changed the pace at the check-in: the removals still to come keep their share of what is
 * left of the game, measured on the new clock. `round` is the turn the new pace starts on.
 */
export const retimeClothingSchedule = (
  state: DynamicClothingSchedulerState,
  intimacyPercent: number,
  from: CardClock,
  to: CardClock,
  round?: number,
): DynamicClothingSchedulerState => {
  const garments = state.items.filter((item) => item.status !== 'completed').length;
  const startFrom = clockPosition(from, intimacyPercent);
  const startTo = clockPosition(to, intimacyPercent);
  const lengthFrom = Math.max(1, expectedDrawsLeft(from, intimacyPercent, garments));
  const lengthTo = Math.max(1, expectedDrawsLeft(to, intimacyPercent, garments));
  const stretch = lengthTo / lengthFrom;
  return {
    ...state,
    items: state.items
      .map((item) => {
        if (item.status === 'completed') return item;
        const percent = item.triggerIntimacyPercent <= intimacyPercent
          ? item.triggerIntimacyPercent
          : Math.max(intimacyPercent + 1, Math.min(99, Math.round(clockPercent(
            to,
            startTo + ((clockPosition(from, item.triggerIntimacyPercent) - startFrom) / lengthFrom) * lengthTo,
          ))));
        const plannedRound = item.triggerRound !== undefined && round !== undefined && item.triggerRound > round
          ? { triggerRound: round + Math.max(1, Math.round((item.triggerRound - round) * stretch)) }
          : {};
        return { ...item, triggerIntimacyPercent: percent, ...plannedRound };
      })
      .sort((a, b) => (a.triggerRound ?? 0) - (b.triggerRound ?? 0) || a.triggerIntimacyPercent - b.triggerIntimacyPercent),
  };
};
