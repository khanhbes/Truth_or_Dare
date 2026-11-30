/// <reference types="@cloudflare/workers-types" />

import {
  cardsOfGame,
  createPlayHistory,
  hydratePlayHistory,
  mergePlayHistory,
  recordGamePlayed,
  type PlayHistory,
} from '../../src/utils/playHistory';

/**
 * Xoay vòng for accounts: the play history (src/utils/playHistory.ts) is kept with the account,
 * so every device of the couple rotates the same cards. Stored as couple_accounts.card_history
 * (card id → number of the last game it came up in) and couple_accounts.games_played.
 * Only the game uses it; the admin pages show games_played as a number and nothing else.
 */

export interface StoredPlayHistoryRow {
  card_history: string | null;
  games_played: number | null;
}

/** The most card ids one finished game may send. */
const MAX_GAME_CARDS = 500;

export const parseStoredPlayHistory = (row: StoredPlayHistoryRow | null): PlayHistory => {
  if (!row?.card_history) return createPlayHistory();
  try {
    return hydratePlayHistory({ gamesPlayed: Number(row.games_played) || 0, lastPlayed: JSON.parse(row.card_history) });
  } catch {
    return createPlayHistory();
  }
};

export const readStoredPlayHistory = async (db: D1Database, accountId: string): Promise<PlayHistory> =>
  parseStoredPlayHistory(await db.prepare('SELECT card_history, games_played FROM couple_accounts WHERE id = ?')
    .bind(accountId).first<StoredPlayHistoryRow>());

/** Whether a sync carries anything for the history: a device's copy, or the cards of a game just finished. */
export const carriesPlayHistory = (body: Record<string, unknown>): boolean =>
  body.playHistory !== undefined || Array.isArray(body.gameCardIds);

/**
 * The history after a sync: the device's copy is merged in (the later game of each card wins),
 * then the game it just finished is counted once, after every game the server already knows.
 */
export const applyPlayHistorySync = (stored: PlayHistory, body: Record<string, unknown>): PlayHistory => {
  let history = body.playHistory !== undefined ? mergePlayHistory(stored, hydratePlayHistory(body.playHistory)) : stored;
  const gameCardIds = Array.isArray(body.gameCardIds)
    ? cardsOfGame(body.gameCardIds
      .slice(0, MAX_GAME_CARDS)
      .filter((id): id is string => typeof id === 'string')
      .map((cardId) => ({ cardId })))
    : [];
  if (gameCardIds.length > 0) history = recordGamePlayed(history, gameCardIds);
  return history;
};

export const storedPlayHistoryValues = (history: PlayHistory): [string, number] =>
  [JSON.stringify(history.lastPlayed), history.gamesPlayed];
