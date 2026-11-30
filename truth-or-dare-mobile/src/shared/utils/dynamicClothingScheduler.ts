// Synced from truth-or-dare-for-couples/src/utils/dynamicClothingScheduler.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
import {
  CardItem,
  CardType,
  ClothingEffect,
  GameLength,
  OutfitState,
  PlayerIndex,
} from '../types';
import { getPresentGarmentSlots, getRemovableGarments } from './wardrobe';

export interface DynamicClothingScheduleItem {
  id: string;
  targetPlayerIndex: PlayerIndex;
  triggerIntimacyPercent: number;
  status: 'pending' | 'triggered' | 'completed' | 'skipped_rescheduled';
}

export interface DynamicClothingSchedulerState {
  items: DynamicClothingScheduleItem[];
  targetGarmentCounts: [number, number];
  completedRemovals: [number, number];
  lastTriggeredRound: number;
}

/** No clothing progression is scheduled before this intimacy level. */
export const CLOTHING_SCHEDULE_START_PERCENT = 20;
/** Outer layers (shirt/pants) are spread evenly across this window, so both reach underwear_only around 62–65%. */
export const OUTER_LAYER_WINDOW: readonly [number, number] = [20, 62];
/**
 * Inner layers (bra/underwear) start just before the outer ones end and run on,
 * so every garment is normally removed by a card before Tim Hồng reaches 100%
 * without bunching the removals up at the end.
 */
export const INNER_LAYER_WINDOW: readonly [number, number] = [60, 92];
/** From this intimacy level any remaining garment may be offered immediately. */
export const CLOTHING_CATCH_UP_PERCENT = 88;
/** A skipped removal comes back after roughly one more completed card. */
export const SKIPPED_REMOVAL_DELAY_PERCENT = 5;

/** A short game has about a third fewer Tim Hồng cards: removals start sooner and end sooner. */
export const SHORT_OUTER_LAYER_WINDOW: readonly [number, number] = [15, 52];
export const SHORT_INNER_LAYER_WINDOW: readonly [number, number] = [48, 86];

/** When the removals of a game come, and how hard they push. */
export interface ClothingTiming {
  /** No removal is asked for below this Tim Hồng level. */
  startPercent: number;
  outer: readonly [number, number];
  inner: readonly [number, number];
  /** From here every due removal forces a Dare, and any garment left may be asked for. */
  catchUpPercent: number;
  /** A due removal makes the next draw a Dare at once instead of letting one draw pass. */
  forceAtOnce: boolean;
}

/**
 * The timing for this game's length and gain scale (getGainScale for Tim Hồng). A game that fills
 * faster has fewer cards left at the end, so its catch-up starts about as many cards before 100%
 * as in a standard game and no due removal waits a draw. A slower game keeps the standard timing.
 */
export const getClothingTiming = (length: GameLength = 'standard', scale = 1): ClothingTiming => {
  const short = length === 'short';
  const faster = scale > 1;
  return {
    startPercent: short ? SHORT_OUTER_LAYER_WINDOW[0] : CLOTHING_SCHEDULE_START_PERCENT,
    outer: short ? SHORT_OUTER_LAYER_WINDOW : OUTER_LAYER_WINDOW,
    inner: short ? SHORT_INNER_LAYER_WINDOW : INNER_LAYER_WINDOW,
    catchUpPercent: faster
      ? Math.round(100 - (100 - CLOTHING_CATCH_UP_PERCENT) * scale)
      : CLOTHING_CATCH_UP_PERCENT,
    forceAtOnce: faster,
  };
};

/** The standard game at its own pace: what every caller gets without a timing. */
export const STANDARD_CLOTHING_TIMING: Readonly<ClothingTiming> = getClothingTiming();

const OUTER_SLOTS = new Set(['shirt', 'pants']);

/** Alternates players (random first player) so neither side is stripped twice in a row when avoidable. */
const interleaveTargets = (
  count0: number,
  count1: number,
  random: () => number,
): PlayerIndex[] => {
  const remaining: [number, number] = [count0, count1];
  const targets: PlayerIndex[] = [];
  let next: PlayerIndex = random() < 0.5 ? 0 : 1;
  while (remaining[0] + remaining[1] > 0) {
    if (remaining[next] === 0) next = next === 0 ? 1 : 0;
    targets.push(next);
    remaining[next] -= 1;
    next = next === 0 ? 1 : 0;
  }
  return targets;
};

const stratifiedPercents = (
  count: number,
  [min, max]: readonly [number, number],
  random: () => number,
): number[] => {
  if (count <= 0) return [];
  const binSize = (max - min) / count;
  return Array.from({ length: count }, (_, index) =>
    Math.max(min, Math.min(max, Math.round(min + index * binSize + random() * binSize * 0.85))),
  );
};

/**
 * Creates the Standard Journey clothing schedule.
 * One trigger per garment: outer layers are spread across OUTER_LAYER_WINDOW
 * (alternating players), inner layers across INNER_LAYER_WINDOW, which overlaps
 * it slightly, so removals are spread out instead of piling up at the end.
 */
export const createDynamicClothingSchedule = (
  outfits: readonly [OutfitState, OutfitState],
  random: () => number = Math.random,
  timing: Pick<ClothingTiming, 'outer' | 'inner'> = STANDARD_CLOTHING_TIMING,
): DynamicClothingSchedulerState => {
  const slots = outfits.map(getPresentGarmentSlots);
  const count0 = slots[0].length;
  const count1 = slots[1].length;
  const total = count0 + count1;

  if (total === 0) {
    return {
      items: [],
      targetGarmentCounts: [0, 0],
      completedRemovals: [0, 0],
      lastTriggeredRound: 0,
    };
  }

  const outerCounts = slots.map((list) => list.filter((slot) => OUTER_SLOTS.has(slot)).length);
  const innerCounts = slots.map((list, index) => list.length - outerCounts[index]);
  const outerTargets = interleaveTargets(outerCounts[0], outerCounts[1], random);
  const innerTargets = interleaveTargets(innerCounts[0], innerCounts[1], random);
  const outerPercents = stratifiedPercents(outerTargets.length, timing.outer, random);
  const innerPercents = stratifiedPercents(innerTargets.length, timing.inner, random);

  const items: DynamicClothingScheduleItem[] = [
    ...outerTargets.map((targetIndex, index) => ({ targetIndex, percent: outerPercents[index] })),
    ...innerTargets.map((targetIndex, index) => ({ targetIndex, percent: innerPercents[index] })),
  ].map(({ targetIndex, percent }, index) => ({
    id: `strip-${index}-${targetIndex}-${Math.round(random() * 10000)}`,
    targetPlayerIndex: targetIndex,
    triggerIntimacyPercent: percent,
    status: 'pending' as const,
  }));

  items.sort((a, b) => a.triggerIntimacyPercent - b.triggerIntimacyPercent);

  return {
    items,
    targetGarmentCounts: [count0, count1],
    completedRemovals: [0, 0],
    lastTriggeredRound: 0,
  };
};

/**
 * Checks if a clothing removal should trigger on the current turn.
 * Returns the target player index to strip (0 or 1), or null if no strip is due.
 */
export const getActiveClothingRemovalTarget = (
  state: DynamicClothingSchedulerState,
  intimacyPercent: number,
  outfits: readonly [OutfitState, OutfitState],
  timing: Pick<ClothingTiming, 'startPercent' | 'catchUpPercent'> = STANDARD_CLOTHING_TIMING,
): { targetIndex: PlayerIndex; itemId: string } | null => {
  const p0Removable = getRemovableGarments(outfits[0]).length > 0;
  const p1Removable = getRemovableGarments(outfits[1]).length > 0;

  if (!p0Removable && !p1Removable) {
    return null; // Both players already have 0 clothes left!
  }
  if (intimacyPercent < timing.startPercent) return null;

  // 1. Late catch-up: any garment still on near the end of Level 1 is offered immediately.
  if (intimacyPercent >= timing.catchUpPercent) {
    if (p0Removable && p1Removable) {
      // Pick player with more garments remaining
      const g0 = getPresentGarmentSlots(outfits[0]).length;
      const g1 = getPresentGarmentSlots(outfits[1]).length;
      const target = g0 >= g1 ? 0 : 1;
      const pendingItem = state.items.find(
        (it) => it.status !== 'completed' && it.targetPlayerIndex === target,
      ) ?? state.items.find((it) => it.status !== 'completed');
      return { targetIndex: target, itemId: pendingItem?.id ?? 'emergency-strip' };
    }
    if (p0Removable) {
      const pendingItem = state.items.find(
        (it) => it.status !== 'completed' && it.targetPlayerIndex === 0,
      );
      return { targetIndex: 0, itemId: pendingItem?.id ?? 'emergency-strip-0' };
    }
    if (p1Removable) {
      const pendingItem = state.items.find(
        (it) => it.status !== 'completed' && it.targetPlayerIndex === 1,
      );
      return { targetIndex: 1, itemId: pendingItem?.id ?? 'emergency-strip-1' };
    }
  }

  // 2. Normal Scheduled Milestones:
  // Find the first pending item whose triggerIntimacyPercent is <= current intimacyPercent
  for (const item of state.items) {
    if (item.status === 'pending' && intimacyPercent >= item.triggerIntimacyPercent) {
      // Check if target player still has garments to remove
      if (item.targetPlayerIndex === 0 && p0Removable) {
        return { targetIndex: 0, itemId: item.id };
      }
      if (item.targetPlayerIndex === 1 && p1Removable) {
        return { targetIndex: 1, itemId: item.id };
      }
      // If target player is already stripped, divert to the other player if they have garments
      if (item.targetPlayerIndex === 0 && p1Removable) {
        return { targetIndex: 1, itemId: item.id };
      }
      if (item.targetPlayerIndex === 1 && p0Removable) {
        return { targetIndex: 0, itemId: item.id };
      }
    }
  }

  return null;
};

/**
 * Whether the next random draw must be a Dare for a due removal.
 *
 * A due removal may let one draw pass without being attached, so a Truth can
 * still come up in between; the draw after that is forced to a Dare. From the
 * catch-up level (and for emergency strips) every due removal forces a Dare, so
 * everything is off before Tim Hồng reaches 100%. `waitedItemId` is the trigger
 * that already let one draw pass. A faster game (ClothingTiming.forceAtOnce) never waits.
 */
export const shouldForceClothingDare = (
  trigger: { itemId: string } | null,
  waitedItemId: string | null,
  intimacyPercent: number,
  timing: Pick<ClothingTiming, 'catchUpPercent' | 'forceAtOnce'> = STANDARD_CLOTHING_TIMING,
): boolean =>
  trigger !== null
  && (timing.forceAtOnce || trigger.itemId === waitedItemId || intimacyPercent >= timing.catchUpPercent);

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
 * schedule never asks for more removals than the outfits allow.
 */
export const consumeScheduledRemoval = (
  state: DynamicClothingSchedulerState,
  targetIndex: PlayerIndex,
): DynamicClothingSchedulerState => {
  const itemIndex = state.items.findIndex(
    (item) => item.status !== 'completed' && item.targetPlayerIndex === targetIndex,
  );
  const completedRemovals: [number, number] = [
    state.completedRemovals[0] + (targetIndex === 0 ? 1 : 0),
    state.completedRemovals[1] + (targetIndex === 1 ? 1 : 0),
  ];
  if (itemIndex < 0) return { ...state, completedRemovals };
  return {
    ...state,
    completedRemovals,
    items: state.items.map((item, index) =>
      index === itemIndex ? { ...item, status: 'completed' as const } : item,
    ),
  };
};

/**
 * Updates the scheduler state upon card resolution (completed or skipped).
 * If skipped, reschedules the removal opportunity to guarantee 100% strip by end of level.
 */
export const updateDynamicClothingScheduler = (
  state: DynamicClothingSchedulerState,
  itemId: string,
  targetIndex: PlayerIndex,
  result: 'completed' | 'skipped',
  currentIntimacy: number,
  round: number,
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
    };
  }

  // Result === 'skipped'
  // Reschedule the item a little later so the next card is not another removal.
  // An item already completed meanwhile (the skip penalty removed a garment from
  // the same player) stays completed; reviving it would ask for an extra removal.
  const nextItems = state.items.map((item, index) => {
    if (index === itemIndex && item.status !== 'completed') {
      return {
        ...item,
        status: 'pending' as const,
        triggerIntimacyPercent: Math.min(95, currentIntimacy + SKIPPED_REMOVAL_DELAY_PERCENT),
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
