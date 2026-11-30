// Synced from truth-or-dare-for-couples/src/utils/playMetrics.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
/**
 * The anonymous report a finished game sends to the admin's "Số liệu" page.
 *
 * It says how the game went (length, play style, how it ended, minutes in
 * steps of 5) and, for each card that came up, only counts: shown, done,
 * skipped, swapped, liked, "not for us", "broken". No names, no account, no
 * card text. The couple can switch sending off in Setup.
 *
 * The same parser checks the report on the server (functions/api).
 * Shared with the app (synced to truth-or-dare-mobile/src/shared/utils): edit it here.
 */

import type { CardResolutionEvent, GameEndReason, GameLength, PlayStyle } from '../types';
import type { CardFeedback } from './cardFeedback';

export type { PlayStyle };
export type PlayReportEnd = GameEndReason | 'abandoned';

export interface PlayReportCard {
  id: string;
  shown: 0 | 1;
  completed: 0 | 1;
  skipped: 0 | 1;
  rerolled: 0 | 1;
  liked: 0 | 1;
  notForUs: 0 | 1;
  broken: 0 | 1;
}

export interface PlayReport {
  v: 1;
  playStyle: PlayStyle;
  gameLength: GameLength;
  endReason: PlayReportEnd;
  /** Rounded to 5 minutes, at most 600. */
  minutes: number;
  cards: PlayReportCard[];
}

export const PLAY_REPORT_LIMITS = { maxCards: 300, maxMinutes: 600 } as const;
export const PLAY_METRICS_OPT_OUT_KEY = 'tod_couples_metrics_off';
const CARD_ID = /^[A-Za-z0-9:._-]{1,120}$/;
const END_REASONS: readonly PlayReportEnd[] = ['have_sex', 'pink_complete', 'no_cards', 'manual', 'abandoned'];
const FLAGS = ['shown', 'completed', 'skipped', 'rerolled', 'liked', 'notForUs', 'broken'] as const;

export const roundMinutes = (minutes: number): number =>
  Math.max(0, Math.min(PLAY_REPORT_LIMITS.maxMinutes, Math.round((Number.isFinite(minutes) ? minutes : 0) / 5) * 5));

export interface PlayReportInput {
  playStyle?: PlayStyle;
  gameLength?: GameLength;
  endReason: PlayReportEnd;
  startedAt: number;
  endedAt: number;
  resolutions: readonly Pick<CardResolutionEvent, 'cardId' | 'status'>[];
  /** Cards whose text was shown. */
  shownCardIds?: readonly string[];
  favoriteCardIds?: readonly string[];
  feedback?: CardFeedback;
  /** Feedback given since this moment counts (the start of the game). */
  feedbackSince?: number;
  /** Cards that must never leave the device (the couple's own). */
  isPrivateCard?: (cardId: string) => boolean;
}

export const buildPlayReport = (input: PlayReportInput): PlayReport => {
  const cards = new Map<string, PlayReportCard>();
  const entry = (id: string): PlayReportCard | null => {
    if (!CARD_ID.test(id) || input.isPrivateCard?.(id)) return null;
    let card = cards.get(id);
    if (!card && cards.size < PLAY_REPORT_LIMITS.maxCards) {
      card = { id, shown: 0, completed: 0, skipped: 0, rerolled: 0, liked: 0, notForUs: 0, broken: 0 };
      cards.set(id, card);
    }
    return card ?? null;
  };
  for (const id of input.shownCardIds ?? []) {
    const card = entry(id);
    if (card) card.shown = 1;
  }
  for (const { cardId, status } of input.resolutions) {
    const card = entry(cardId);
    if (!card) continue;
    card.shown = 1;
    if (status === 'completed' || status === 'passed' || status === 'final_viewed') card.completed = 1;
    else if (status === 'skipped') card.skipped = 1;
    else if (status === 'rerolled') card.rerolled = 1;
  }
  const seen = new Set(cards.keys());
  for (const id of input.favoriteCardIds ?? []) {
    if (seen.has(id)) cards.get(id)!.liked = 1;
  }
  const since = input.feedbackSince ?? input.startedAt;
  for (const [id, given] of Object.entries(input.feedback ?? {})) {
    if (given.at < since) continue;
    const card = entry(id);
    if (!card) continue;
    if (given.kind === 'not_for_us') card.notForUs = 1;
    else if (given.kind === 'broken') card.broken = 1;
  }
  return {
    v: 1,
    playStyle: input.playStyle ?? 'classic',
    gameLength: input.gameLength ?? 'standard',
    endReason: input.endReason,
    minutes: roundMinutes((input.endedAt - input.startedAt) / 60_000),
    cards: [...cards.values()],
  };
};

const bit = (value: unknown): 0 | 1 => (value === 1 || value === true ? 1 : 0);

/** The server's check: anything malformed is dropped, never stored. */
export const parsePlayReport = (value: unknown): PlayReport | null => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  if (raw.v !== 1) return null;
  const playStyle: PlayStyle = raw.playStyle === 'remix' ? 'remix' : raw.playStyle === 'classic' ? 'classic' : 'classic';
  const gameLength: GameLength = raw.gameLength === 'short' ? 'short' : 'standard';
  if (!END_REASONS.includes(raw.endReason as PlayReportEnd)) return null;
  if (typeof raw.minutes !== 'number' || !Number.isFinite(raw.minutes)) return null;
  if (!Array.isArray(raw.cards) || raw.cards.length > PLAY_REPORT_LIMITS.maxCards) return null;
  const merged = new Map<string, PlayReportCard>();
  for (const item of raw.cards) {
    if (!item || typeof item !== 'object') return null;
    const card = item as Record<string, unknown>;
    if (typeof card.id !== 'string' || !CARD_ID.test(card.id)) return null;
    const current = merged.get(card.id) ?? { id: card.id, shown: 0, completed: 0, skipped: 0, rerolled: 0, liked: 0, notForUs: 0, broken: 0 };
    for (const flag of FLAGS) current[flag] = (current[flag] | bit(card[flag])) as 0 | 1;
    merged.set(card.id, current);
  }
  return {
    v: 1,
    playStyle,
    gameLength,
    endReason: raw.endReason as PlayReportEnd,
    minutes: roundMinutes(raw.minutes),
    cards: [...merged.values()],
  };
};

export const isPlayMetricsOff = (storage: Pick<Storage, 'getItem'> | null): boolean => {
  try {
    return storage?.getItem(PLAY_METRICS_OPT_OUT_KEY) === '1';
  } catch {
    return false;
  }
};

export const setPlayMetricsOff = (storage: Pick<Storage, 'setItem' | 'removeItem'> | null, off: boolean): void => {
  try {
    if (off) storage?.setItem(PLAY_METRICS_OPT_OUT_KEY, '1');
    else storage?.removeItem(PLAY_METRICS_OPT_OUT_KEY);
  } catch {
    // Not kept: sending stays as it was.
  }
};
