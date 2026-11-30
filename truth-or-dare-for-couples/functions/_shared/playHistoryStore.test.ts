import assert from 'node:assert/strict';
import test from 'node:test';
import { createPlayHistory } from '../../src/utils/playHistory';
import {
  applyPlayHistorySync,
  carriesPlayHistory,
  parseStoredPlayHistory,
  storedPlayHistoryValues,
} from './playHistoryStore';

test('an account without a stored history starts empty; a damaged one too', () => {
  assert.deepEqual(parseStoredPlayHistory(null), createPlayHistory());
  assert.deepEqual(parseStoredPlayHistory({ card_history: null, games_played: 3 }), createPlayHistory());
  assert.deepEqual(parseStoredPlayHistory({ card_history: '{oops', games_played: 3 }), createPlayHistory());
  assert.deepEqual(
    parseStoredPlayHistory({ card_history: '{"a":2,"b":3}', games_played: 3 }),
    { gamesPlayed: 3, lastPlayed: { a: 2, b: 3 } },
  );
});

test('a finished game is counted after every game the account already knows', () => {
  // Device A played games 1–5; device B, with an older copy, finishes a game now.
  const stored = { gamesPlayed: 5, lastPlayed: { a: 5, b: 2 } };
  const body = { playHistory: { gamesPlayed: 2, lastPlayed: { b: 2, c: 1 } }, gameCardIds: ['c', 'd', 'd', 'partner-1-1-x', 7] };
  assert.ok(carriesPlayHistory(body));
  const next = applyPlayHistorySync(stored, body);
  assert.deepEqual(next, { gamesPlayed: 6, lastPlayed: { a: 5, b: 2, c: 6, d: 6 } });
  const [json, games] = storedPlayHistoryValues(next);
  assert.deepEqual(parseStoredPlayHistory({ card_history: json, games_played: games }), next);
});

test('a sync of opened cards alone leaves the history as it is', () => {
  const body = { unlockedCardIds: ['a'] };
  assert.equal(carriesPlayHistory(body), false);
  const stored = { gamesPlayed: 2, lastPlayed: { a: 2 } };
  assert.deepEqual(applyPlayHistorySync(stored, body), stored);
  // A copy without a new game only merges.
  assert.deepEqual(
    applyPlayHistorySync(stored, { playHistory: { gamesPlayed: 3, lastPlayed: { z: 3 } } }),
    { gamesPlayed: 3, lastPlayed: { a: 2, z: 3 } },
  );
  // Garbage in the copy is ignored.
  assert.deepEqual(applyPlayHistorySync(stored, { playHistory: 'x', gameCardIds: [] }), stored);
});
