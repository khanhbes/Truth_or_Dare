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

test('the cards are short, complete and each has its own picture', () => {
  assert.equal(WELCOME_SLIDES.length, 5);
  assert.deepEqual(WELCOME_SLIDES.map((slide) => slide.scene), ['hello', 'heat', 'surprise', 'finale', 'control']);
  for (const slide of WELCOME_SLIDES) {
    assert.ok(slide.title.trim() && slide.text.trim());
    assert.ok(slide.title.length <= 24, `"${slide.title}" is too long for one line`);
    assert.ok(slide.text.length <= 120, `${slide.title} is too long to read at a glance`);
    assert.equal((slide.text.match(/\*\*/g) ?? []).length % 2, 0, `${slide.title} has an unclosed **`);
    assert.ok((slide.chips?.length ?? 0) <= 3, `${slide.title} has too many chips`);
    for (const chip of slide.chips ?? []) assert.ok(chip.label.length <= 16, `chip "${chip.label}" is too long`);
  }
  assert.equal(WELCOME_TEXT.position(1, 5), 'Thẻ 2 trên 5');
});

test('the fun parts are named: surprises, Biến tấu, the Position deck, and who is in charge', () => {
  const all = WELCOME_SLIDES.map((slide) => [slide.title, slide.text, ...(slide.chips ?? []).map((chip) => chip.label)].join(' ')).join('\n');
  for (const phrase of ['Sự thật', 'Thử thách', 'Tim Hồng', 'từng món theo lá bài', 'Biến tấu', 'lá tự viết cho nhau', 'Đoán ý nhau', 'Bộ Tư thế', 'cả hai cùng gật đầu', 'bỏ qua', 'từ dừng']) {
    assert.ok(all.includes(phrase), `the welcome is missing "${phrase}"`);
  }
});
