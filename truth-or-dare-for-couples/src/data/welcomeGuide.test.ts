import assert from 'node:assert/strict';
import test from 'node:test';
import { WELCOME_SLIDES, WELCOME_TEXT } from './welcomeGuide';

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
