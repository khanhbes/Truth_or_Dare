// Synced from truth-or-dare-for-couples/src/utils/playHistory.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
/**
 * Xoay vòng: which game each card last came up in, so a card met in the last game waits a few
 * games before it is likely again. Unopened cards still come first (OPENED_CARD_WEIGHT); this
 * only adds a factor on top:
 *
 *   met in the game just before   ×0.1
 *   two games ago                 ×0.25
 *   …                             +0.15 a game
 *   seven games ago or never      ×1
 *
 * Without a history the draw is exactly what it was before (the factor is 1 everywhere).
 * Kept on the device for each player (guest or account), under PLAY_HISTORY_KEY.
 * Shared with the app (synced to truth-or-dare-mobile/src/shared/utils): edit it here.
 */
import type { CardResolutionEvent } from '../types';
import { isPartnerCardId } from './partnerCards';

export interface PlayHistory {
  /** Games recorded so far; the game being played is number gamesPlayed + 1. */
  gamesPlayed: number;
  /** Card id → the number of the last game it came up in. */
  lastPlayed: Record<string, number>;
}

export const PLAY_HISTORY_KEY = 'tod_couples_play_history';
/** The weight of a card met in the game just before. */
export const ROTATION_MIN_FACTOR = 0.1;
/** Games after which a card weighs as much as one never met. */
export const ROTATION_GAMES = 7;
/** The history keeps the most recent cards only. */
export const PLAY_HISTORY_MAX_CARDS = 3000;

export const createPlayHistory = (): PlayHistory => ({ gamesPlayed: 0, lastPlayed: {} });

/** ×0.1 for a card met in the last game, rising to ×1 after ROTATION_GAMES games. */
export const getRotationFactor = (history: PlayHistory | null | undefined, cardId: string): number => {
  const last = history?.lastPlayed[cardId];
  if (!history || !last) return 1;
  const gamesAgo = history.gamesPlayed + 1 - last;
  if (gamesAgo <= 0) return ROTATION_MIN_FACTOR;
  const step = (1 - ROTATION_MIN_FACTOR) / (ROTATION_GAMES - 1);
  return Math.min(1, ROTATION_MIN_FACTOR + step * (gamesAgo - 1));
};

/**
 * Cards that came up in a game: done, skipped, swapped, passed or the last card looked at.
 * The cards the couple wrote for each other (Biến tấu) are not in the deck, so they are left out.
 */
export const cardsOfGame = (resolutions: readonly Pick<CardResolutionEvent, 'cardId'>[]): string[] =>
  Array.from(new Set(resolutions
    .map((event) => event.cardId)
    .filter((id) => typeof id === 'string' && id.length > 0 && id.length <= 120 && !isPartnerCardId(id))));

/** A game is over: its cards were met in game number gamesPlayed + 1. */
export const recordGamePlayed = (history: PlayHistory, cardIds: readonly string[]): PlayHistory => {
  if (cardIds.length === 0) return history;
  const game = history.gamesPlayed + 1;
  const lastPlayed = { ...history.lastPlayed };
  for (const id of cardIds) lastPlayed[id] = game;
  return { gamesPlayed: game, lastPlayed: trim(lastPlayed) };
};

const trim = (lastPlayed: Record<string, number>): Record<string, number> => {
  const entries = Object.entries(lastPlayed);
  if (entries.length <= PLAY_HISTORY_MAX_CARDS) return lastPlayed;
  return Object.fromEntries(entries.sort((a, b) => b[1] - a[1]).slice(0, PLAY_HISTORY_MAX_CARDS));
};

/** Two histories of the same couple (two devices, or the server): the later game wins for each card. */
export const mergePlayHistory = (a: PlayHistory, b: PlayHistory): PlayHistory => {
  const lastPlayed = { ...a.lastPlayed };
  for (const [id, game] of Object.entries(b.lastPlayed)) lastPlayed[id] = Math.max(lastPlayed[id] ?? 0, game);
  return { gamesPlayed: Math.max(a.gamesPlayed, b.gamesPlayed), lastPlayed: trim(lastPlayed) };
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

export const hydratePlayHistory = (value: unknown): PlayHistory => {
  if (!isRecord(value)) return createPlayHistory();
  const gamesPlayed = typeof value.gamesPlayed === 'number' && Number.isFinite(value.gamesPlayed)
    ? Math.max(0, Math.floor(value.gamesPlayed))
    : 0;
  const lastPlayed: Record<string, number> = {};
  if (isRecord(value.lastPlayed)) {
    for (const [id, game] of Object.entries(value.lastPlayed)) {
      if (id.length > 0 && id.length <= 120 && typeof game === 'number' && Number.isFinite(game) && game >= 1) {
        lastPlayed[id] = Math.min(gamesPlayed, Math.floor(game));
      }
    }
  }
  return { gamesPlayed, lastPlayed: trim(Object.fromEntries(Object.entries(lastPlayed).filter(([, game]) => game >= 1))) };
};

type HistoryStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** One history per player of the device: guests share one, each account has its own. */
export const playHistoryKey = (owner: string | null | undefined): string =>
  owner ? `${PLAY_HISTORY_KEY}:${owner}` : PLAY_HISTORY_KEY;

export const loadPlayHistory = (storage: HistoryStorage | null, owner?: string | null): PlayHistory => {
  try {
    const raw = storage?.getItem(playHistoryKey(owner));
    return raw ? hydratePlayHistory(JSON.parse(raw)) : createPlayHistory();
  } catch {
    return createPlayHistory();
  }
};

export const savePlayHistory = (storage: HistoryStorage | null, history: PlayHistory, owner?: string | null): void => {
  try {
    storage?.setItem(playHistoryKey(owner), JSON.stringify(history));
  } catch {
    // Not kept: the next game simply rotates a little less.
  }
};
