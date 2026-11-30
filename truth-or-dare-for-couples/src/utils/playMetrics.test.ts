import assert from 'node:assert/strict';
import test from 'node:test';
import { buildPlayReport, isPlayMetricsOff, parsePlayReport, roundMinutes, setPlayMetricsOff } from './playMetrics';

const START = Date.parse('2026-12-01T13:00:00.000Z');

test('a report holds only counts per card, never names or text', () => {
  const report = buildPlayReport({
    playStyle: 'classic',
    gameLength: 'standard',
    endReason: 'have_sex',
    startedAt: START,
    endedAt: START + 68 * 60_000,
    shownCardIds: ['g-t-1', 'g-d-2', 'p-oral-1'],
    resolutions: [
      { cardId: 'g-t-1', status: 'completed' },
      { cardId: 'g-d-2', status: 'skipped' },
      { cardId: 'g-d-3', status: 'rerolled' },
      { cardId: 'p-oral-1', status: 'completed' },
      { cardId: 'hs-1', status: 'final_viewed' },
    ],
    favoriteCardIds: ['g-t-1', 'never-drawn'],
    feedback: {
      'g-d-2': { kind: 'not_for_us', at: START + 10 * 60_000 },
      'g-d-3': { kind: 'broken', at: START + 20 * 60_000 },
      'old-card': { kind: 'not_for_us', at: START - 1 },
    },
  });
  assert.equal(report.minutes, 70);
  assert.equal(report.endReason, 'have_sex');
  const byId = Object.fromEntries(report.cards.map((card) => [card.id, card]));
  assert.equal(byId['g-t-1'].completed, 1);
  assert.equal(byId['g-t-1'].liked, 1);
  assert.equal(byId['g-d-2'].skipped, 1);
  assert.equal(byId['g-d-2'].notForUs, 1);
  assert.equal(byId['g-d-3'].rerolled, 1);
  assert.equal(byId['g-d-3'].broken, 1);
  assert.equal(byId['hs-1'].completed, 1);
  assert.equal(byId['never-drawn'], undefined, 'a heart on a card not drawn this game is not counted');
  assert.equal(byId['old-card'], undefined, 'feedback from before the game is not counted');
  assert.deepEqual(Object.keys(byId['g-t-1']).sort(), ['broken', 'completed', 'id', 'liked', 'notForUs', 'rerolled', 'shown', 'skipped']);
});

test('the couple\'s own cards never leave the device', () => {
  const report = buildPlayReport({
    endReason: 'manual',
    startedAt: START,
    endedAt: START,
    resolutions: [{ cardId: 'acct-mine', status: 'completed' }, { cardId: 'g-t-1', status: 'completed' }],
    isPrivateCard: (id) => id.startsWith('acct-'),
  });
  assert.deepEqual(report.cards.map((card) => card.id), ['g-t-1']);
  assert.equal(report.playStyle, 'classic');
  assert.equal(report.gameLength, 'standard');
});

test('the server parser keeps good reports and drops anything else', () => {
  const good = buildPlayReport({ endReason: 'pink_complete', startedAt: START, endedAt: START + 41 * 60_000, resolutions: [{ cardId: 'g-t-1', status: 'completed' }] });
  assert.deepEqual(parsePlayReport(JSON.parse(JSON.stringify(good))), good);
  assert.equal(parsePlayReport(null), null);
  assert.equal(parsePlayReport({ ...good, v: 2 }), null);
  assert.equal(parsePlayReport({ ...good, endReason: 'boom' }), null);
  assert.equal(parsePlayReport({ ...good, cards: [{ id: '<script>' }] }), null);
  assert.equal(parsePlayReport({ ...good, cards: Array.from({ length: 301 }, (_, index) => ({ id: `c-${index}` })) }), null);
  const merged = parsePlayReport({ ...good, cards: [{ id: 'a', shown: 1 }, { id: 'a', skipped: true, liked: 7 }] });
  assert.deepEqual(merged?.cards, [{ id: 'a', shown: 1, completed: 0, skipped: 1, rerolled: 0, liked: 0, notForUs: 0, broken: 0 }]);
  assert.equal(parsePlayReport({ ...good, minutes: 9999 })?.minutes, 600);
});

test('minutes round to steps of 5', () => {
  assert.equal(roundMinutes(67.4), 65);
  assert.equal(roundMinutes(67.6), 70);
  assert.equal(roundMinutes(-3), 0);
  assert.equal(roundMinutes(Number.NaN), 0);
});

test('the couple can switch sending off', () => {
  const store = new Map<string, string>();
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value); },
    removeItem: (key: string) => { store.delete(key); },
  };
  assert.equal(isPlayMetricsOff(storage), false);
  setPlayMetricsOff(storage, true);
  assert.equal(isPlayMetricsOff(storage), true);
  setPlayMetricsOff(storage, false);
  assert.equal(isPlayMetricsOff(storage), false);
  assert.equal(isPlayMetricsOff(null), false);
});
