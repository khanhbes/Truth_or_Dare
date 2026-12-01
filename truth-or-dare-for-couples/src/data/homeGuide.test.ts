import assert from 'node:assert/strict';
import test from 'node:test';
import { HOME_HIGHLIGHTS, HOME_TEXT } from './homeGuide';

test('three short highlights, each with its own icon', () => {
  assert.equal(HOME_HIGHLIGHTS.length, 3);
  assert.equal(new Set(HOME_HIGHLIGHTS.map((item) => item.icon)).size, 3);
  for (const item of HOME_HIGHLIGHTS) {
    assert.ok(item.label.trim(), 'a highlight has no words');
    assert.ok(item.label.length <= 14, `"${item.label}" is too long for one glance`);
  }
});

test('the highlights name where the evening goes', () => {
  const labels = HOME_HIGHLIGHTS.map((item) => item.label);
  assert.ok(labels.includes('Bộ Tư thế'), 'the Position deck is missing');
  assert.ok(labels.includes('Cởi dần'), 'the clothes are missing');
});

test('the line under the title and the 18+ note stay short and say what matters', () => {
  assert.ok(HOME_TEXT.tagline.length <= 48, 'the tagline is too long for one line on a phone');
  assert.ok(HOME_TEXT.tagline.includes('cặp đôi'));
  for (const phrase of ['người lớn', 'tự nguyện', 'dừng']) {
    assert.ok(HOME_TEXT.adult.includes(phrase), `the 18+ note is missing "${phrase}"`);
  }
  assert.equal(HOME_TEXT.start, 'Bắt đầu chơi', 'scripts/smoke-game.mjs looks for this button');
});
