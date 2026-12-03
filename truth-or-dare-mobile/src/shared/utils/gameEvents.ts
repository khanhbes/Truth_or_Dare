// Synced from truth-or-dare-for-couples/src/utils/gameEvents.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
import { MATCH_QUESTIONS, type MatchQuestion } from '../data/eventQuestions';
import { EVENT_DICE, type DiceRoll } from '../data/eventDice';
import { TABLE_RULES, type TableRule } from '../data/tableRules';

/**
 * Event turns at 25, 50 and 75% Tim Hồng. They are offered before a draw and can always be refused.
 *
 * Cổ điển plays the three classic kinds once each, in an order drawn at the start:
 * - match: both pick an answer in secret; the same pick earns stars for both.
 * - swap: the partner looks at two cards and picks the one the player will do.
 * - double: the next completed card fills Tim Hồng twice as much. Never at 75%: from there
 *   it would fill the heart before the clothing schedule is through.
 *
 * Biến tấu with "Sự kiện mới" plays two of the new kinds and one classic kind, shuffled:
 * - blindfold: the player does the next card with eyes closed while the partner reads it out.
 * - dice: an action, a place and a number of seconds, rolled for the milestone.
 * - rule: a small table rule for the next turns; kept, it earns stars for both.
 * None of the new kinds changes Tim Hồng, so the length of a game stays the same.
 */
export type ClassicEventKind = 'match' | 'swap' | 'double';
export type RemixEventKind = 'blindfold' | 'dice' | 'rule';
export type GameEventKind = ClassicEventKind | RemixEventKind;
/** Which events a game plans: the classic three, or the Biến tấu mix. */
export type EventSet = 'classic' | 'remix';

export const EVENT_MILESTONES = [25, 50, 75] as const;
export const EVENT_KINDS: readonly ClassicEventKind[] = ['match', 'swap', 'double'];
export const REMIX_EVENT_KINDS: readonly RemixEventKind[] = ['blindfold', 'dice', 'rule'];
const ALL_EVENT_KINDS: readonly GameEventKind[] = [...EVENT_KINDS, ...REMIX_EVENT_KINDS];
export const MATCH_QUESTION_COUNT = 2;
/** Stars for each player and each matched answer. */
export const MATCH_STAR_REWARD = 2;
export const DOUBLE_MULTIPLIER = 2;
/** Stars for the player who did the blindfolded card. */
export const BLINDFOLD_STAR_REWARD = 1;
/** Stars for the player who did what the dice said. */
export const DICE_STAR_REWARD = 2;
/** Stars for each player when the table rule was kept. */
export const RULE_STAR_REWARD = 1;
/** Turns a table rule lasts before "Giữ được luật chứ?". */
export const RULE_TURNS = 3;

/** A table rule in force: it counts down with every finished turn. */
export interface ActiveTableRule {
  id: string;
  turnsLeft: number;
}

export interface GameEventsState {
  /** The kind that waits at each milestone. */
  plan: [GameEventKind, GameEventKind, GameEventKind];
  /** How many milestones are behind the couple, played or refused. */
  done: number;
  /** The next completed card counts double. */
  doubleNext: boolean;
  /** Questions (and table rules) already used in this game. */
  askedIds: string[];
  /** Biến tấu: the next card of the player is done blindfolded. */
  blindfoldNext: boolean;
  /** Biến tấu: the table rule in force; at 0 turns left the couple is asked if they kept it. */
  activeRule: ActiveTableRule | null;
  /**
   * Quà & bất ngờ: the Tim Hồng % at which each event comes in this game, drawn around its
   * milestone (EVENT_MARK_SPREAD). Missing (games saved before, or the switch off): the milestones.
   */
  marks?: [number, number, number];
}

export interface DueGameEvent {
  /** 0–2, the place in the plan. */
  index: number;
  kind: GameEventKind;
  /** The milestone the event belongs to: its questions, dice and rules follow it. */
  milestone: typeof EVENT_MILESTONES[number];
  /** The Tim Hồng % it came at in this game. */
  at: number;
}

/** Quà & bất ngờ: each event comes up to this many points either side of its milestone. */
export const EVENT_MARK_SPREAD = 5;

/** The Tim Hồng % of each event in this game. */
export const getEventMarks = (state: Pick<GameEventsState, 'marks'>): readonly number[] => state.marks ?? EVENT_MILESTONES;

const shuffled = <T>(items: readonly T[], random: () => number): T[] => {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.min(index, Math.floor(random() * (index + 1)));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
};

/** "double" never waits at 75%: it trades places with one of the earlier two, either equally likely. */
const keepDoubleEarly = (plan: GameEventsState['plan'], random: () => number): GameEventsState['plan'] => {
  if (plan[2] === 'double') {
    const earlier = random() < 0.5 ? 0 : 1;
    [plan[earlier], plan[2]] = [plan[2], plan[earlier]];
  }
  return plan;
};

/**
 * Cổ điển: every order of the three classic kinds in which "double" is not the last one, all
 * equally likely (the same draws as before Biến tấu existed). Biến tấu: two of the three new
 * kinds and one classic kind, shuffled.
 */
const planEvents = (random: () => number, set: EventSet): GameEventsState['plan'] => {
  if (set === 'classic') return keepDoubleEarly(shuffled(EVENT_KINDS, random) as GameEventsState['plan'], random);
  const fresh = shuffled(REMIX_EVENT_KINDS, random).slice(0, 2);
  const classic = EVENT_KINDS[Math.min(EVENT_KINDS.length - 1, Math.floor(random() * EVENT_KINDS.length))];
  return keepDoubleEarly(shuffled<GameEventKind>([...fresh, classic], random) as GameEventsState['plan'], random);
};

/**
 * A game that is already further along starts with the milestones it has passed behind it.
 * `shiftMarks` (Quà & bất ngờ) draws each event's Tim Hồng % within EVENT_MARK_SPREAD of its
 * milestone, after the plan, so the plan itself comes from the same draws as without it.
 */
export const createGameEvents = (
  intimacyPercent = 0,
  random: () => number = Math.random,
  set: EventSet = 'classic',
  shiftMarks = false,
): GameEventsState => {
  const plan = planEvents(random, set);
  const marks = shiftMarks
    ? EVENT_MILESTONES.map((milestone) =>
      milestone - EVENT_MARK_SPREAD + Math.min(2 * EVENT_MARK_SPREAD, Math.floor(random() * (2 * EVENT_MARK_SPREAD + 1)))) as [number, number, number]
    : undefined;
  return {
    plan,
    done: (marks ?? EVENT_MILESTONES).filter((mark) => intimacyPercent >= mark).length,
    doubleNext: false,
    askedIds: [],
    blindfoldNext: false,
    activeRule: null,
    ...(marks ? { marks } : {}),
  };
};

/** The event to offer now, or null. Passing two marks at once offers only the later one. */
export const getDueEvent = (state: GameEventsState, intimacyPercent: number): DueGameEvent | null => {
  if (intimacyPercent >= 100) return null;
  const marks = getEventMarks(state);
  for (let index = marks.length - 1; index >= state.done; index -= 1) {
    if (intimacyPercent >= marks[index]) {
      return { index, kind: state.plan[index], milestone: EVENT_MILESTONES[index], at: marks[index] };
    }
  }
  return null;
};

export const finishEvent = (state: GameEventsState, event: DueGameEvent): GameEventsState => ({
  ...state,
  done: Math.max(state.done, event.index + 1),
});

/** Questions of the milestone that were not asked yet; asked ones come back only when none is left. */
export const pickMatchQuestions = (
  state: GameEventsState,
  milestone: number,
  count = MATCH_QUESTION_COUNT,
  random: () => number = Math.random,
): MatchQuestion[] => {
  const pool = MATCH_QUESTIONS.filter((question) => question.milestone === milestone);
  const asked = new Set(state.askedIds);
  return [
    ...shuffled(pool.filter((question) => !asked.has(question.id)), random),
    ...shuffled(pool.filter((question) => asked.has(question.id)), random),
  ].slice(0, count);
};

/** The dice of the milestone: an action, a place and seconds, each picked on its own. */
export const rollEventDice = (milestone: number, random: () => number = Math.random): DiceRoll => {
  const dice = EVENT_DICE.find((set) => set.milestone === milestone) ?? EVENT_DICE[0];
  const pick = <T>(items: readonly T[]): T => items[Math.min(items.length - 1, Math.floor(random() * items.length))];
  return { milestone: dice.milestone, action: pick(dice.actions), place: pick(dice.places), seconds: pick(dice.seconds) };
};

/** A rule of the milestone the couple has not had in this game, while one is left. */
export const pickTableRule = (milestone: number, usedIds: readonly string[] = [], random: () => number = Math.random): TableRule => {
  const pool = TABLE_RULES.filter((rule) => rule.milestone === milestone);
  const fresh = pool.filter((rule) => !usedIds.includes(rule.id));
  const from = fresh.length > 0 ? fresh : pool.length > 0 ? pool : TABLE_RULES;
  return from[Math.min(from.length - 1, Math.floor(random() * from.length))];
};

export const startTableRule = (state: GameEventsState, rule: TableRule): GameEventsState => ({
  ...state,
  activeRule: { id: rule.id, turnsLeft: RULE_TURNS },
  askedIds: state.askedIds.includes(rule.id) ? state.askedIds : [...state.askedIds, rule.id],
});

/** A turn ended (a card done or skipped): the rule in force has one turn less. */
export const countRuleTurn = (state: GameEventsState): GameEventsState =>
  state.activeRule && state.activeRule.turnsLeft > 0
    ? { ...state, activeRule: { ...state.activeRule, turnsLeft: state.activeRule.turnsLeft - 1 } }
    : state;

/** The rule ran its turns: time to ask "Giữ được luật chứ?". */
export const isRuleCheckDue = (state: GameEventsState): boolean => state.activeRule !== null && state.activeRule.turnsLeft <= 0;

export const endTableRule = (state: GameEventsState): GameEventsState => ({ ...state, activeRule: null });

export const findTableRule = (id: string | null | undefined): TableRule | null =>
  TABLE_RULES.find((rule) => rule.id === id) ?? null;

export const fillNames = (text: string, names: readonly [string, string]): string =>
  text.replaceAll('{p1}', names[0]).replaceAll('{p2}', names[1]);

export const countMatches = (first: readonly number[], second: readonly number[]): number =>
  first.filter((answer, index) => answer === second[index]).length;

const isKind = (value: unknown): value is GameEventKind => ALL_EVENT_KINDS.includes(value as GameEventKind);

const hydrateRule = (value: unknown): ActiveTableRule | null => {
  if (typeof value !== 'object' || value === null) return null;
  const rule = value as Partial<Record<keyof ActiveTableRule, unknown>>;
  if (typeof rule.id !== 'string' || !findTableRule(rule.id)) return null;
  const turnsLeft = typeof rule.turnsLeft === 'number' && Number.isFinite(rule.turnsLeft) ? Math.floor(rule.turnsLeft) : RULE_TURNS;
  return { id: rule.id, turnsLeft: Math.max(0, Math.min(RULE_TURNS, turnsLeft)) };
};

/** Reads events from a saved game; a save without them only plays the milestones still ahead. */
export const hydrateGameEvents = (value: unknown, intimacyPercent: number): GameEventsState => {
  const fresh = createGameEvents(intimacyPercent);
  if (typeof value !== 'object' || value === null) return fresh;
  const saved = value as Partial<Record<keyof GameEventsState, unknown>>;
  if (!Array.isArray(saved.plan) || saved.plan.length !== 3 || !saved.plan.every(isKind)) return fresh;
  return {
    plan: [saved.plan[0], saved.plan[1], saved.plan[2]],
    done: typeof saved.done === 'number' && saved.done >= 0 ? Math.min(EVENT_MILESTONES.length, Math.floor(saved.done)) : fresh.done,
    doubleNext: saved.doubleNext === true,
    askedIds: Array.isArray(saved.askedIds) ? saved.askedIds.filter((id): id is string => typeof id === 'string') : [],
    blindfoldNext: saved.blindfoldNext === true,
    activeRule: hydrateRule(saved.activeRule),
    ...(hydrateMarks(saved.marks) ? { marks: hydrateMarks(saved.marks) as [number, number, number] } : {}),
  };
};

/** Three rising marks between 1 and 99, or nothing (the milestones). */
const hydrateMarks = (value: unknown): [number, number, number] | null => {
  if (!Array.isArray(value) || value.length !== 3) return null;
  if (!value.every((mark) => typeof mark === 'number' && Number.isFinite(mark) && mark > 0 && mark < 100)) return null;
  const [first, second, third] = value as number[];
  return first < second && second < third ? [first, second, third] : null;
};
