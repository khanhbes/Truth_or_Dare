import assert from 'node:assert/strict';
import test from 'node:test';
import {
  TABLE_GUIDE_SEEN_KEY,
  WELCOME_SEEN_KEY,
  WELCOME_SLIDES,
  WELCOME_TEXT,
  hasSeenWelcome,
  markWelcomeSeen,
} from './welcomeGuide';

const memoryStorage = () => {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => { items.set(key, value); },
    items,
  };
};

test('a new device sees the welcome once', () => {
  const storage = memoryStorage();
  assert.equal(hasSeenWelcome(storage), false);
  markWelcomeSeen(storage);
  assert.equal(storage.items.get(WELCOME_SEEN_KEY), '1');
  assert.equal(hasSeenWelcome(storage), true);
});

test('a couple that has played already does not get it', () => {
  const storage = memoryStorage();
  storage.setItem(TABLE_GUIDE_SEEN_KEY, '1');
  assert.equal(hasSeenWelcome(storage), true);
});

test('broken or missing storage never shows it and never throws', () => {
  const broken = {
    getItem: () => { throw new Error('blocked'); },
    setItem: () => { throw new Error('blocked'); },
  };
  assert.equal(hasSeenWelcome(broken), true);
  assert.equal(hasSeenWelcome(null), true);
  assert.doesNotThrow(() => markWelcomeSeen(broken));
  assert.doesNotThrow(() => markWelcomeSeen(null));
});

test('the cards are short, complete and balanced', () => {
  assert.equal(WELCOME_SLIDES.length, 4);
  for (const slide of WELCOME_SLIDES) {
    assert.ok(slide.title.trim() && slide.text.trim() && slide.emoji.trim());
    assert.ok(slide.text.length <= 140, `${slide.title} is too long to read at a glance`);
    assert.equal((slide.text.match(/\*\*/g) ?? []).length % 2, 0, `${slide.title} has an unclosed **`);
    assert.ok(slide.mood >= 0 && slide.mood <= 1);
  }
  assert.equal(WELCOME_TEXT.position(1, 4), 'Thẻ 2 trên 4');
});
