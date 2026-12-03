import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DRAW_MODE_OPTIONS, SETUP_LEVEL_HINTS, SETUP_STEPS, SETUP_TEXT, setupStepIndex } from './setupGuide';
import {
  GAME_LENGTH_OPTIONS,
  HAVE_SEX_LOCKED_TEXT,
  CONSENT_TEXT,
  KEEP_UNDERWEAR_TEXT,
  KEEP_UNDERWEAR_TITLE,
  LIMITS_HINT,
  NO_LIMITS_TEXT,
  PENALTY_CLOTHING_TEXT,
  PENALTY_CLOTHING_TITLE,
  PLAY_METRICS_TEXT,
  PLAY_METRICS_TITLE,
  PLAY_STYLE_OPTIONS,
  PRIVACY_DEFAULT_TEXT,
  PRIVACY_DEFAULT_TITLE,
  QUICK_HIDE_TEXT,
  QUICK_HIDE_TITLE,
  REMIX_OPTION_TEXT,
  SETUP_TERMS_TEXT,
  STOP_WORD_TEXT,
  describeLimits,
} from './gameOptions';

test('Setup has five short pages, in order', () => {
  assert.deepEqual(SETUP_STEPS.map((step) => step.id), ['players', 'levels', 'limits', 'style', 'ready']);
  for (const step of SETUP_STEPS) {
    assert.ok(step.title.length <= 18, `title "${step.title}"`);
    assert.ok(step.label.length <= 12, `label "${step.label}"`);
    assert.ok(!step.lead || step.lead.length <= 40, `lead "${step.lead}"`);
  }
  assert.equal(setupStepIndex('style'), 3);
  assert.equal(SETUP_TEXT.position(1, SETUP_STEPS.length), 'Bước 2 trên 5');
});

test('the choices say what they do in a few words', () => {
  const short = [
    ...Object.values(SETUP_LEVEL_HINTS),
    ...DRAW_MODE_OPTIONS.map((option) => option.text),
    ...GAME_LENGTH_OPTIONS.map((option) => option.text),
    ...PLAY_STYLE_OPTIONS.map((option) => option.text),
    ...Object.values(REMIX_OPTION_TEXT).map((option) => option.text),
  ];
  for (const text of short) assert.ok(text.length <= 42, `"${text}" (${text.length})`);
  for (const text of [KEEP_UNDERWEAR_TEXT, PENALTY_CLOTHING_TEXT, HAVE_SEX_LOCKED_TEXT]) {
    assert.ok(text.length <= 52, `"${text}" (${text.length})`);
  }
});

test('the owner\'s Setup decisions still hold with fewer words', () => {
  // The levels never take the Position deck away (GAMEPLAY_VA_LOGIC.md 3.2f).
  assert.ok(SETUP_TERMS_TEXT.includes('**Bộ Tư thế**'));
  assert.ok(SETUP_TERMS_TEXT.includes('Mức nào cũng'));
  // No limits reads calmly, and the stop word keeps its one line with a suggestion.
  assert.equal(NO_LIMITS_TEXT, 'Chưa đặt giới hạn');
  assert.equal(describeLimits({ excludedPositionFamilies: [], keepUnderwear: false }), 'Chưa đặt giới hạn');
  assert.ok(STOP_WORD_TEXT.includes('Đèn đỏ'));
  // The penalty still waits for a warm game, and Have Sex can always end the game.
  assert.ok(PENALTY_CLOTHING_TEXT.includes('20%'));
  assert.ok(HAVE_SEX_LOCKED_TEXT.includes('lúc nào cũng được'));
});

test('few words: titles of three to five, helper lines of ten at most, the safety lines short too', () => {
  const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
  for (const title of [PENALTY_CLOTHING_TITLE, KEEP_UNDERWEAR_TITLE, QUICK_HIDE_TITLE, PLAY_METRICS_TITLE, PRIVACY_DEFAULT_TITLE]) {
    assert.ok(words(title) <= 5, `title "${title}"`);
  }
  const helpers = [
    PRIVACY_DEFAULT_TEXT, QUICK_HIDE_TEXT, KEEP_UNDERWEAR_TEXT, LIMITS_HINT, PENALTY_CLOTHING_TEXT,
    ...SETUP_STEPS.map((step) => step.lead ?? ''),
    SETUP_TEXT.keepOneLevel, SETUP_TEXT.onlyHaveSex, SETUP_TEXT.nameEmpty, SETUP_TEXT.nameSame,
  ];
  for (const text of helpers) assert.ok(words(text) <= 10, `"${text}" (${words(text)} words)`);
  // Consent, the stop word and what is sent stay whole, only shorter.
  for (const text of [CONSENT_TEXT, STOP_WORD_TEXT, PLAY_METRICS_TEXT]) assert.ok(words(text) <= 16, `"${text}" (${words(text)} words)`);
  assert.match(CONSENT_TEXT, /18/);
  assert.match(CONSENT_TEXT, /tự nguyện/);
  assert.match(CONSENT_TEXT, /từ dừng/);
  assert.match(STOP_WORD_TEXT, /dừng ngay/);
  assert.match(PLAY_METRICS_TEXT, /Không tên, tài khoản hay nội dung lá/);
});
