import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PARTNER_CARD_LIMIT,
  PARTNER_CARD_MAX_LENGTH,
  PARTNER_CARD_FORCE_MARGIN,
  PARTNER_HEATS,
  addPartnerCard,
  cardsWrittenBy,
  createPartnerCards,
  finishWriting,
  hydratePartnerCards,
  isPartnerCardId,
  markPartnerCardPlayed,
  pickDuePartnerCard,
  removePartnerCard,
  toPartnerCardItem,
  unmarkPartnerCardPlayed,
  type PartnerCardsState,
} from './partnerCards';
import { deriveDifficultyStars } from './progression';

const ready = (...cards: Array<[0 | 1, 'truth' | 'dare', 'gentle' | 'intimate' | 'passionate']>): PartnerCardsState => {
  let state = createPartnerCards();
  for (const [writer, type, heat] of cards) state = addPartnerCard(state, writer, { type, heat, text: `${type} ${heat}` });
  return finishWriting(finishWriting(state));
};

test('each writes up to three cards for the other, then the cards wait for the game', () => {
  let state = createPartnerCards();
  assert.equal(state.phase, 'writing');
  assert.equal(state.writer, 0);
  for (let index = 0; index < PARTNER_CARD_LIMIT + 2; index += 1) {
    state = addPartnerCard(state, 0, { type: 'dare', heat: 'gentle', text: `  Lá   số ${index}  ` });
  }
  assert.equal(cardsWrittenBy(state, 0).length, PARTNER_CARD_LIMIT);
  assert.ok(state.cards.every((card) => card.recipient === 1 && card.writer === 0 && isPartnerCardId(card.id)));
  assert.equal(state.cards[0].text, 'Lá số 0');
  assert.equal(new Set(state.cards.map((card) => card.id)).size, PARTNER_CARD_LIMIT);
  // An empty card is not a card.
  assert.equal(addPartnerCard(state, 1, { type: 'truth', heat: 'intimate', text: '   ' }), state);
  // A long text is cut to the limit.
  const long = addPartnerCard(state, 1, { type: 'truth', heat: 'intimate', text: 'x'.repeat(PARTNER_CARD_MAX_LENGTH + 50) });
  assert.equal(long.cards.at(-1)?.text.length, PARTNER_CARD_MAX_LENGTH);
  const fewer = removePartnerCard(state, state.cards[1].id);
  assert.equal(fewer.cards.length, PARTNER_CARD_LIMIT - 1);

  state = finishWriting(state);
  assert.equal(state.phase, 'writing');
  assert.equal(state.writer, 1);
  state = finishWriting(state);
  assert.equal(state.phase, 'ready');
  // Nothing can be added or removed once the game is on.
  assert.equal(addPartnerCard(state, 1, { type: 'dare', heat: 'gentle', text: 'muộn' }), state);
  assert.equal(removePartnerCard(state, state.cards[0].id), state);
  assert.equal(finishWriting(state), state);
});

test('a card comes only on its recipient\'s turn, inside its part of Tim Hồng', () => {
  const state = ready([0, 'dare', 'intimate']);
  const always = () => 0;
  assert.equal(pickDuePartnerCard(state, { recipient: 0, intimacyPercent: 50, random: always }), null);
  assert.equal(pickDuePartnerCard(state, { recipient: 1, intimacyPercent: 20, random: always }), null);
  assert.equal(pickDuePartnerCard(state, { recipient: 1, intimacyPercent: 40, random: always })?.heat, 'intimate');
  // 40% of the turns inside the part.
  assert.equal(pickDuePartnerCard(state, { recipient: 1, intimacyPercent: 40, random: () => 0.39 })?.heat, 'intimate');
  assert.equal(pickDuePartnerCard(state, { recipient: 1, intimacyPercent: 40, random: () => 0.41 }), null);
  // Near the end of the part it comes for sure.
  const end = PARTNER_HEATS.intimate.max - 10;
  assert.equal(pickDuePartnerCard(state, { recipient: 1, intimacyPercent: end, random: () => 0.99 })?.heat, 'intimate');
  // Never once Tim Hồng is full, never while still writing, never twice.
  assert.equal(pickDuePartnerCard(state, { recipient: 1, intimacyPercent: 100, random: always }), null);
  assert.equal(pickDuePartnerCard(createPartnerCards(), { recipient: 1, intimacyPercent: 50, random: always }), null);
  assert.equal(pickDuePartnerCard(null, { recipient: 1, intimacyPercent: 50, random: always }), null);
  const played = markPartnerCardPlayed(state, state.cards[0].id);
  assert.equal(pickDuePartnerCard(played, { recipient: 1, intimacyPercent: 60, random: always }), null);
  assert.equal(pickDuePartnerCard(unmarkPartnerCardPlayed(played, state.cards[0].id), { recipient: 1, intimacyPercent: 60, random: always })?.id, state.cards[0].id);
});

test('when a garment is due, a Truth waits and a Dare comes as usual', () => {
  const state = ready([1, 'truth', 'gentle'], [1, 'dare', 'passionate']);
  assert.equal(pickDuePartnerCard(state, { recipient: 0, intimacyPercent: 20, clothingDue: true, random: () => 0 }), null);
  assert.equal(pickDuePartnerCard(state, { recipient: 0, intimacyPercent: 20, random: () => 0 })?.type, 'truth');
  // A Truth takes the first turn no garment is due (no 40% chance): late in the game few turns are free.
  assert.equal(pickDuePartnerCard(state, { recipient: 0, intimacyPercent: 20, random: () => 0.99 })?.type, 'truth');
  // Even at the end of its part it still waits for a free turn.
  const end = PARTNER_HEATS.gentle.max - PARTNER_CARD_FORCE_MARGIN;
  assert.equal(pickDuePartnerCard(ready([1, 'truth', 'gentle']), { recipient: 0, intimacyPercent: end, clothingDue: true, random: () => 0 }), null);
  assert.equal(pickDuePartnerCard(state, { recipient: 0, intimacyPercent: 92, clothingDue: true, random: () => 0.99 })?.type, 'dare');
  // The part that ends first goes first.
  assert.equal(pickDuePartnerCard(state, { recipient: 0, intimacyPercent: 70, random: () => 0 })?.heat, 'gentle');
});

test('on the table it is a standard card with the stars of its heat', () => {
  const state = ready([0, 'truth', 'gentle'], [0, 'dare', 'intimate'], [0, 'dare', 'passionate']);
  const stars = state.cards.map((card) => deriveDifficultyStars(toPartnerCardItem(card)));
  assert.deepEqual(stars, [2, 3, 4]);
  const item = toPartnerCardItem(state.cards[0]);
  assert.equal(item.deck, 'standard');
  assert.equal(item.type, 'truth');
  assert.equal(item.level, 'gentle');
  assert.equal(item.content, 'truth gentle');
  assert.ok(isPartnerCardId(item.id));
  assert.equal(isPartnerCardId('t-g-1'), false);
});

test('a saved game keeps its cards; damaged ones are left out', () => {
  const state = markPartnerCardPlayed(ready([0, 'dare', 'gentle'], [1, 'truth', 'passionate']), 'nope');
  assert.deepEqual(hydratePartnerCards(JSON.parse(JSON.stringify(state))), state);
  assert.equal(hydratePartnerCards(null), null);
  const broken = hydratePartnerCards({
    phase: 'ready',
    writer: 7,
    cards: [
      { id: 'partner-0-1-a', writer: 0, recipient: 1, type: 'dare', heat: 'gentle', text: 'Ôm', played: true },
      { id: 'partner-0-1-a', writer: 0, recipient: 1, type: 'dare', heat: 'gentle', text: 'trùng' },
      { id: 'x-1', writer: 0, recipient: 1, type: 'dare', heat: 'gentle', text: 'không phải lá viết' },
      { id: 'partner-0-2-a', writer: 0, recipient: 0, type: 'dare', heat: 'gentle', text: 'cho chính mình' },
      { id: 'partner-0-3-a', writer: 0, recipient: 1, type: 'dare', heat: 'wild', text: 'độ nóng lạ' },
      { id: 'partner-1-1-a', writer: 1, recipient: 0, type: 'truth', heat: 'intimate', text: '   ' },
    ],
  });
  assert.equal(broken?.writer, 0);
  assert.deepEqual(broken?.cards.map((card) => card.id), ['partner-0-1-a']);
  assert.equal(broken?.cards[0].played, true);
});
