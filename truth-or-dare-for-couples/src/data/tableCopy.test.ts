import assert from 'node:assert/strict';
import test from 'node:test';
import { MATCH_STAR_REWARD, RULE_TURNS, type GameEventKind } from '../utils/gameEvents';
import { PARTNER_CARD_LIMIT } from '../utils/partnerCards';
import { POSITION_FAMILY_STAR_COST } from '../utils/rewards';
import * as copy from './tableCopy';

const KINDS: readonly GameEventKind[] = ['match', 'swap', 'double', 'blindfold', 'dice', 'rule'];
/** Twelve characters, the longest a name can be. */
const LONG = 'Nguyễn Thảo';

/** Every text of the file, with names filled in. */
const allTexts = (name: string, other: string): string[] => [
  ...copy.TABLE_GUIDE_STEPS.flatMap((step) => [step.title, step.text]),
  copy.TABLE_GUIDE_SAFETY_WITH_HIDE.title,
  copy.TABLE_GUIDE_SAFETY_WITH_HIDE.text,
  ...KINDS.map((kind) => copy.eventIntroText(kind, name, other)),
  copy.EVENT_SKIP_NOTE,
  copy.matchGateText(true, name, other),
  copy.matchGateText(false, name, other),
  copy.MATCH_MISS_TEXT,
  copy.ruleCheckText('Mỗi lần nói “không”, hôn nhau một cái'),
  copy.cardClothingText({ kind: 'swap' }),
  copy.cardClothingText({ kind: 'both' }),
  copy.cardClothingText({ kind: 'self', name }),
  copy.cardClothingText({ kind: 'other', name: other }),
  copy.revealHintText(name),
  copy.revealHintText(null),
  copy.completedToastText(9, false, 4, name),
  copy.completedToastText(18, true, 5, name),
  copy.PARTNER_CARD_NOTE,
  copy.penaltyQuestionText('truth', name),
  copy.penaltyQuestionText('dare', name),
  copy.penaltyLockedText(20),
  copy.PENALTY_OFF_TEXT,
  copy.penaltyNoGarmentText(name),
  copy.RIGHT_TO_REFUSE_TEXT,
  copy.REMOVAL_PICK_TEXT,
  copy.removalNoneText(name),
  copy.REMOVAL_ALTERNATIVE_TEXT,
  copy.DUAL_REMOVAL_TEXT,
  copy.SWAP_PICK_TEXT,
  copy.POSITION_CONSENT_TEXT,
  copy.familyPickerText(POSITION_FAMILY_STAR_COST, 120),
  copy.PAIR_PARTNER_DONE_TEXT,
  copy.FINAL_BLIND_TEXT,
  copy.finalFlipText(2),
  copy.PAUSE_TEXT,
  copy.partnerWriterText(true, name, other, PARTNER_CARD_LIMIT),
  copy.partnerWriterText(false, name, other, PARTNER_CARD_LIMIT),
  copy.PARTNER_WRITER_NOTE,
  copy.CLOSING_REST_TEXT,
  copy.CLOSING_PRIVACY_TEXT,
];

const sentences = (text: string) => text.split(/(?<=[.?!])\s+/).filter(Boolean);
/** Words a player reads: a name counts once, a chip like "+2★" or "·" not at all. */
const words = (sentence: string, names: readonly string[]) => names
  .reduce((rest, name) => rest.split(name).join('X'), sentence)
  .split(/\s+/)
  .filter((word) => /\p{L}/u.test(word));

test('every line around the cards says one thing in a few words', () => {
  for (const [name, other] of [['Anh', 'Em'], [LONG, 'Em']] as const) {
    for (const text of allTexts(name, other)) {
      assert.ok(text.trim().length > 0);
      assert.doesNotMatch(text, /undefined|null|NaN|\$\{|\s{2}/, text);
      const parts = sentences(text);
      assert.ok(parts.length <= 2, `more than two sentences: ${text}`);
      for (const part of parts) {
        assert.ok(words(part, [name, other]).length <= 12, `too long (${words(part, [name, other]).length} words): ${part}`);
      }
    }
  }
});

test('the event turns say what they give, and the card lines who undresses', () => {
  assert.match(copy.eventIntroText('match', 'Anh', 'Em'), new RegExp(`\\+${MATCH_STAR_REWARD}★`));
  assert.match(copy.eventIntroText('rule', 'Anh', 'Em'), new RegExp(`${RULE_TURNS} lượt`));
  for (const kind of ['blindfold', 'dice'] as const) assert.match(copy.eventIntroText(kind, 'Anh', 'Em'), /\+\d+★/);
  assert.match(copy.eventIntroText('swap', 'Anh', 'Em'), /^Em .* cho Anh\.$/);
  assert.equal(copy.cardClothingText({ kind: 'self', name: 'Anh' }), 'Kèm: Anh tự cởi 1 món');
  assert.equal(copy.cardClothingText({ kind: 'other', name: 'Em' }), 'Kèm: cởi 1 món của Em');
  assert.equal(copy.revealHintText(null), 'Cả hai sẵn sàng thì mở.');
});

test('the right to skip and to stop is still said where it matters', () => {
  assert.match(copy.EVENT_SKIP_NOTE, /không bị phạt/);
  assert.match(copy.PARTNER_CARD_NOTE, /không bị phạt/);
  assert.match(copy.RIGHT_TO_REFUSE_TEXT, /từ chối.*dừng/);
  assert.match(copy.POSITION_CONSENT_TEXT, /cả hai cùng muốn/);
  assert.match(copy.POSITION_CONSENT_TEXT, /bỏ qua được, không phạt/);
});
