import assert from 'node:assert/strict';
import test from 'node:test';
import { WELCOME_SCENE_EVENTS, WELCOME_SLIDES, WELCOME_TEXT } from './welcomeGuide';

test('each card is a title and a few keywords, with its own picture', () => {
  assert.equal(WELCOME_SLIDES.length, 5);
  assert.deepEqual(WELCOME_SLIDES.map((slide) => slide.scene), ['hello', 'heat', 'surprise', 'finale', 'control']);
  for (const slide of WELCOME_SLIDES) {
    assert.ok(slide.title.trim());
    assert.ok(slide.title.length <= 24, `"${slide.title}" is too long for one line`);
    assert.ok(!('text' in slide), `${slide.title}: the welcome has no sentences, only keywords`);
    assert.ok(slide.chips.length >= 2 && slide.chips.length <= 3, `${slide.title} needs two or three keywords`);
    for (const chip of slide.chips) {
      assert.ok(chip.label.length <= 16, `chip "${chip.label}" is too long`);
      assert.ok(chip.label.split(/\s+/).length <= 4, `chip "${chip.label}" is more than a keyword`);
    }
  }
  assert.equal(WELCOME_SCENE_EVENTS.length, 3);
  assert.equal(WELCOME_TEXT.position(1, 5), 'Thẻ 2 trên 5');
});

test('the keywords name the fun parts and who is in charge', () => {
  const all = WELCOME_SLIDES.map((slide) => [slide.title, ...slide.chips.map((chip) => chip.label)].join(' ')).join('\n');
  for (const phrase of [
    'Sự thật', 'Thử thách', 'Tim Hồng', 'Cởi từng món', 'Theo lá bài', 'Lá bất ngờ', 'Hộp quà', 'Biến tấu',
    'Bộ Tư thế', 'Cả hai gật đầu', 'Bỏ qua', 'Tạm dừng', 'Từ dừng',
  ]) {
    assert.ok(all.includes(phrase), `the welcome is missing "${phrase}"`);
  }
});
