import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PLAY_HISTORY_KEY,
  PLAY_HISTORY_MAX_CARDS,
  ROTATION_GAMES,
  ROTATION_MIN_FACTOR,
  cardsOfGame,
  createPlayHistory,
  getRotationFactor,
  hydratePlayHistory,
  loadPlayHistory,
  mergePlayHistory,
  playHistoryKey,
  recordGamePlayed,
  savePlayHistory,
} from './playHistory';

const memoryStorage = () => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
  };
};

test('a card met in the last game weighs 0.1, then a little more each game, 1 after seven games', () => {
  let history = recordGamePlayed(createPlayHistory(), ['a']);
  assert.equal(getRotationFactor(history, 'a'), ROTATION_MIN_FACTOR);
  assert.equal(getRotationFactor(history, 'never'), 1);
  const factors: number[] = [];
  for (let game = 2; game <= ROTATION_GAMES + 1; game += 1) {
    history = recordGamePlayed(history, ['other']);
    factors.push(Number(getRotationFactor(history, 'a').toFixed(2)));
  }
  assert.deepEqual(factors, [0.25, 0.4, 0.55, 0.7, 0.85, 1, 1]);
  // No history: the draw is what it always was.
  assert.equal(getRotationFactor(null, 'a'), 1);
  assert.equal(getRotationFactor(undefined, 'a'), 1);
});

test('a game is recorded once with its cards; a game without cards changes nothing', () => {
  const empty = createPlayHistory();
  assert.equal(recordGamePlayed(empty, []), empty);
  const first = recordGamePlayed(empty, ['a', 'b']);
  assert.deepEqual(first, { gamesPlayed: 1, lastPlayed: { a: 1, b: 1 } });
  const second = recordGamePlayed(first, ['b', 'c']);
  assert.deepEqual(second, { gamesPlayed: 2, lastPlayed: { a: 1, b: 2, c: 2 } });
});

test('the cards of a game: each once, without the cards the couple wrote', () => {
  assert.deepEqual(cardsOfGame([
    { cardId: 'a' }, { cardId: 'b' }, { cardId: 'a' }, { cardId: 'partner-0-1-x' }, { cardId: '' },
  ]), ['a', 'b']);
});

test('two copies of a history keep the later game of each card', () => {
  const a = { gamesPlayed: 4, lastPlayed: { x: 4, y: 1 } };
  const b = { gamesPlayed: 6, lastPlayed: { x: 2, z: 6 } };
  assert.deepEqual(mergePlayHistory(a, b), { gamesPlayed: 6, lastPlayed: { x: 4, y: 1, z: 6 } });
});

test('a damaged history is read as far as it is sound, and stays small', () => {
  assert.deepEqual(hydratePlayHistory(null), createPlayHistory());
  assert.deepEqual(hydratePlayHistory({ gamesPlayed: 'x', lastPlayed: [] }), createPlayHistory());
  assert.deepEqual(
    hydratePlayHistory({ gamesPlayed: 3.7, lastPlayed: { a: 2, b: 9, c: -1, d: 'x', '': 1 } }),
    // A game later than the count is the last game; nonsense is left out.
    { gamesPlayed: 3, lastPlayed: { a: 2, b: 3 } },
  );
  let big = createPlayHistory();
  for (let game = 0; game < 4; game += 1) {
    big = recordGamePlayed(big, Array.from({ length: 1000 }, (_, index) => `g${game}-${index}`));
  }
  assert.equal(Object.keys(big.lastPlayed).length, PLAY_HISTORY_MAX_CARDS);
  // The oldest game goes first.
  assert.equal(big.lastPlayed['g0-0'], undefined);
  assert.equal(big.lastPlayed['g3-0'], 4);
});

test('each player of the device has a history: guests share one, each account has its own', () => {
  const storage = memoryStorage();
  savePlayHistory(storage, recordGamePlayed(createPlayHistory(), ['a']));
  savePlayHistory(storage, recordGamePlayed(createPlayHistory(), ['b']), 'acc-1');
  assert.deepEqual(Array.from(storage.data.keys()), [PLAY_HISTORY_KEY, playHistoryKey('acc-1')]);
  assert.deepEqual(loadPlayHistory(storage).lastPlayed, { a: 1 });
  assert.deepEqual(loadPlayHistory(storage, 'acc-1').lastPlayed, { b: 1 });
  assert.deepEqual(loadPlayHistory(storage, 'acc-2'), createPlayHistory());
  storage.data.set(PLAY_HISTORY_KEY, '{broken');
  assert.deepEqual(loadPlayHistory(storage), createPlayHistory());
  assert.deepEqual(loadPlayHistory(null), createPlayHistory());
  const failing = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
  assert.deepEqual(loadPlayHistory(failing), createPlayHistory());
  assert.doesNotThrow(() => savePlayHistory(failing, createPlayHistory()));
});
