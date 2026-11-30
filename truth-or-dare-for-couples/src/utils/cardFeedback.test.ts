import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CARD_FEEDBACK_KEY,
  countCardFeedbackSince,
  getAvoidedCardIds,
  hydrateCardFeedback,
  loadCardFeedback,
  saveCardFeedback,
  toggleCardFeedback,
} from './cardFeedback';

test('the same choice twice takes it back, the other choice replaces it', () => {
  let feedback = toggleCardFeedback({}, 'a', 'not_for_us', 10);
  assert.deepEqual(feedback, { a: { kind: 'not_for_us', at: 10 } });
  feedback = toggleCardFeedback(feedback, 'a', 'broken', 20);
  assert.deepEqual(feedback, { a: { kind: 'broken', at: 20 } });
  feedback = toggleCardFeedback(feedback, 'a', 'broken', 30);
  assert.deepEqual(feedback, {});
});

test('only "not for us" cards are drawn less often', () => {
  const feedback = { a: { kind: 'not_for_us', at: 1 }, b: { kind: 'broken', at: 2 }, c: { kind: 'not_for_us', at: 3 } } as const;
  assert.deepEqual(getAvoidedCardIds(feedback).sort(), ['a', 'c']);
});

test('the summary counts what was given during the game', () => {
  const feedback = { a: { kind: 'not_for_us', at: 100 }, b: { kind: 'broken', at: 500 } } as const;
  assert.equal(countCardFeedbackSince(feedback, 200), 1);
  assert.equal(countCardFeedbackSince(feedback, null), 0);
});

test('stored feedback survives a reload; junk and broken storage do not throw', () => {
  const values = new Map<string, string>();
  const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value) };
  saveCardFeedback(storage, { a: { kind: 'broken', at: 5 } });
  assert.deepEqual(loadCardFeedback(storage), { a: { kind: 'broken', at: 5 } });
  values.set(CARD_FEEDBACK_KEY, '{"x":{"kind":"meh"},"y":{"kind":"not_for_us"},"z":7}');
  assert.deepEqual(loadCardFeedback(storage), { y: { kind: 'not_for_us', at: 0 } });
  values.set(CARD_FEEDBACK_KEY, 'not json');
  assert.deepEqual(loadCardFeedback(storage), {});
  assert.deepEqual(hydrateCardFeedback([1, 2]), {});
  const broken = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); } };
  assert.deepEqual(loadCardFeedback(broken), {});
  assert.doesNotThrow(() => saveCardFeedback(broken, {}));
});
