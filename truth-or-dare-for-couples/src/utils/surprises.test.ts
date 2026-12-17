import assert from 'node:assert/strict';
import test from 'node:test';
import type { CardItem, OutfitState } from '../types';
import { INITIAL_CARDS } from '../data/cards';
import { EXPANSION_CARDS } from '../data/expansionCards';
import {
  FORFEIT_PAY_STARS_INDEX,
  GIFT_SLICE_TEXT,
  GIFT_TEXT,
  LIGHT_FORFEITS,
  SURPRISE_TEXT,
  fillSurpriseText,
} from '../data/surpriseCopy';
import { createGameEvents, EVENT_MARK_SPREAD, EVENT_MILESTONES, getDueEvent, hydrateGameEvents } from './gameEvents';
import { createOutfitState, DEFAULT_GAME_SETTINGS } from './wardrobe';
import { deriveDifficultyStars, getGainScale, getIntimacyStarCap, selectSurpriseJourneyCard, DEFAULT_PROGRESSION_CONFIG } from './progression';
import { buildCardClock } from './dynamicClothingScheduler';
import { createRewardStates, giftStarsTo } from './rewards';
import {
  addGiftToken,
  canOfferBet,
  createSurpriseState,
  endSurpriseTurn,
  findTokenHolder,
  finishGiftBox,
  convertTokensForPosition,
  passSurpriseTurn,
  rollGoldenCard,
  getStandardGainScale,
  getTemperamentGainScale,
  GIFT_MAX_PER_GAME,
  GIFT_MIN_GAP,
  GOLDEN_STAR_MULTIPLIER,
  goldenExtraStars,
  hydrateSurpriseState,
  isWheelDue,
  maySurpriseDraw,
  pickForfeitIndex,
  pickGift,
  pickTemperament,
  recordSurpriseDraw,
  settleBet,
  spinWheel,
  STREAK_REROLL_AT,
  STREAK_STARS_AT,
  SURPRISE_FIRST_DRAW,
  SURPRISE_MAX_PER_GAME,
  SURPRISE_MAX_PERCENT,
  SURPRISE_MIN_SLACK,
  takeStars,
  spendGiftToken,
  TEMPERAMENT_GAIN_SCALE,
  WHEEL_RANGE,
  WHEEL_SLICES,
  type GiftKind,
} from './surprises';

const sequence = (...values: number[]) => {
  let index = 0;
  return () => values[Math.min(index++, values.length - 1)];
};
const card = (id: string, extra: Partial<CardItem> = {}): CardItem => ({
  id, type: 'dare', level: 'gentle', content: id, ...extra,
} as CardItem);
const dressed = (): [OutfitState, OutfitState] => [
  createOutfitState(DEFAULT_GAME_SETTINGS.outfits[0], 0),
  createOutfitState(DEFAULT_GAME_SETTINGS.outfits[1], 1),
];
const freeDraw = { intimacyPercent: 20, clothingDue: false, clothingSlack: 5, boostPending: false };

test('a game draws a temperament: calm a quarter, normal half, fiery a quarter', () => {
  assert.equal(pickTemperament(() => 0.1), 'calm');
  assert.equal(pickTemperament(() => 0.5), 'normal');
  assert.equal(pickTemperament(() => 0.9), 'fiery');
  const state = createSurpriseState(sequence(0.5, 0.99));
  assert.equal(state.wheelAt, WHEEL_RANGE[1]);
  assert.equal(createSurpriseState(sequence(0.5, 0)).wheelAt, WHEEL_RANGE[0]);
});

test('the temperament sets how fast Tim Hồng fills in a game of normal length, and the card clock follows', () => {
  const calm = { temperament: 'calm' as const };
  const fiery = { temperament: 'fiery' as const };
  assert.ok(TEMPERAMENT_GAIN_SCALE.calm < 1 && TEMPERAMENT_GAIN_SCALE.normal === 1 && TEMPERAMENT_GAIN_SCALE.fiery > 1);
  assert.equal(getTemperamentGainScale(fiery, true), TEMPERAMENT_GAIN_SCALE.fiery);
  // Off, or no state yet: one speed.
  assert.equal(getTemperamentGainScale(fiery, false), 1);
  assert.equal(getTemperamentGainScale(null, true), 1);
  // On top of the length and the pace.
  assert.equal(getStandardGainScale('standard', 'slower', calm, true), getGainScale('standard', 'slower') * TEMPERAMENT_GAIN_SCALE.calm);
  assert.equal(getStandardGainScale('standard', null, fiery, false), getGainScale('standard', null));
  // A short game keeps one speed: it needs every draw for the garments.
  assert.equal(getStandardGainScale('short', null, fiery, true), getGainScale('short', null));
  assert.equal(getStandardGainScale('short', null, calm, true), getGainScale('short', null));
  // A calm game expects more draws than a fiery one.
  const draws = (state: typeof calm | typeof fiery) =>
    buildCardClock(DEFAULT_PROGRESSION_CONFIG, getStandardGainScale('standard', null, state, true)).percents.length;
  assert.ok(draws(calm) > draws(fiery) + 2, `calm ${draws(calm)} vs fiery ${draws(fiery)}`);
});

test('surprise cards: not on the first draws, not past 60%, not when a garment is due, at most two', () => {
  let state = createSurpriseState(() => 0.5);
  assert.equal(maySurpriseDraw(state, freeDraw), false, 'first draw');
  state = { ...state, draws: SURPRISE_FIRST_DRAW - 1 };
  assert.equal(maySurpriseDraw(state, freeDraw), true);
  assert.equal(maySurpriseDraw(state, { ...freeDraw, intimacyPercent: SURPRISE_MAX_PERCENT }), false);
  assert.equal(maySurpriseDraw(state, { ...freeDraw, clothingDue: true }), false);
  assert.equal(maySurpriseDraw(state, { ...freeDraw, clothingSlack: SURPRISE_MIN_SLACK - 1 }), false, 'the garments have no room to spare');
  assert.equal(maySurpriseDraw(state, { ...freeDraw, clothingSlack: SURPRISE_MIN_SLACK }), true);
  assert.equal(maySurpriseDraw(state, { ...freeDraw, boostPending: true }), false);
  state = recordSurpriseDraw(state, card('a'), 'surprise');
  assert.equal(maySurpriseDraw(state, freeDraw), false, 'too soon after the last one');
  state = { ...state, draws: state.draws + 5, surpriseCards: SURPRISE_MAX_PER_GAME };
  assert.equal(maySurpriseDraw(state, freeDraw), false, 'two already');
});

test('a surprise card is one star over the cap, takes nothing off and asks for no outfit', () => {
  const outfits = dressed();
  const cap = getIntimacyStarCap(10, outfits);
  const cards = [...INITIAL_CARDS, ...EXPANSION_CARDS];
  for (let round = 0; round < 40; round += 1) {
    const result = selectSurpriseJourneyCard({
      cards,
      actorIndex: 0,
      outfits,
      usedCardIds: [],
      levels: ['gentle', 'intimate', 'passionate'],
      intimacyPercent: 10,
      config: DEFAULT_PROGRESSION_CONFIG,
      random: Math.random,
    });
    assert.ok(result?.card, 'a card');
    const chosen = result.card as CardItem;
    assert.equal(deriveDifficultyStars(chosen), cap + 1);
    assert.equal(chosen.clothingEffect, undefined);
    assert.ok(!chosen.progression?.actorStages?.length && !chosen.progression?.partnerStages?.length);
    assert.notEqual(chosen.gameplayEffect?.kind, 'pass_turn');
  }
  // Nothing qualifies: the draw goes on as usual.
  assert.equal(selectSurpriseJourneyCard({
    cards: [card('x', { progression: { difficultyStars: 4, actorStages: ['empty'] } as CardItem['progression'] })],
    actorIndex: 0, outfits, usedCardIds: [], levels: ['gentle', 'intimate', 'passionate'], intimacyPercent: 10, config: DEFAULT_PROGRESSION_CONFIG,
  }), null);
});

test('golden and surprise marks belong to the card on the table and end with the turn', () => {
  let state = recordSurpriseDraw(createSurpriseState(() => 0.5), card('g'), 'golden');
  assert.deepEqual(state.bonus, { cardId: 'g', kind: 'golden' });
  assert.equal(state.goldenCards, 1);
  state = endSurpriseTurn(state, true, () => 0.99).state;
  assert.equal(state.bonus, null);
});

test('a "Chuyển lượt" card is never golden: it gives no stars', () => {
  const state = createSurpriseState(() => 0.5);
  assert.equal(rollGoldenCard(state, card('d'), () => 0), true);
  assert.equal(rollGoldenCard(state, card('p', { gameplayEffect: { kind: 'pass_turn' } }), () => 0), false);
});

test('a golden card done pays its stars twice, and nothing more', () => {
  assert.equal(GOLDEN_STAR_MULTIPLIER, 2);
  for (const stars of [1, 2, 3, 4, 5]) assert.equal(stars + goldenExtraStars(stars), stars * 2);
});

test('a chain of cards done pays stars at three and a free swap at five, once per chain', () => {
  let state = createSurpriseState(() => 0.5);
  const rewards: (string | null)[] = [];
  for (let turn = 0; turn < STREAK_REROLL_AT * 2; turn += 1) {
    const end = endSurpriseTurn(state, true, () => 0.99);
    rewards.push(end.streakReward);
    state = end.state;
  }
  assert.equal(rewards[STREAK_STARS_AT - 1], 'stars');
  assert.equal(rewards[STREAK_REROLL_AT - 1], 'reroll');
  assert.equal(rewards.filter(Boolean).length, 2, 'a long chain pays each mark once');
  assert.equal(state.streak, STREAK_REROLL_AT * 2);
  assert.equal(state.bestStreak, STREAK_REROLL_AT * 2);
  state = endSurpriseTurn(state, false, () => 0.99).state;
  assert.equal(state.streak, 0, 'a skip breaks the chain');
  assert.equal(state.bestStreak, STREAK_REROLL_AT * 2);
  // A new chain pays again.
  const again: (string | null)[] = [];
  for (let turn = 0; turn < STREAK_STARS_AT; turn += 1) {
    const end = endSurpriseTurn(state, true, () => 0.99);
    again.push(end.streakReward);
    state = end.state;
  }
  assert.equal(again[STREAK_STARS_AT - 1], 'stars');
});

test('gift boxes: by chance after a turn, apart from each other, at most two a game', () => {
  let state = { ...createSurpriseState(() => 0.5), turns: 4 };
  state = endSurpriseTurn(state, true, () => 0).state;
  assert.equal(state.giftDue, true);
  state = finishGiftBox(state);
  assert.equal(state.giftDue, false);
  state = endSurpriseTurn(state, true, () => 0).state;
  assert.equal(state.giftDue, false, 'too soon after the last box');
  state = { ...state, giftBoxes: GIFT_MAX_PER_GAME, lastGiftTurn: null, turns: 40 };
  assert.equal(endSurpriseTurn(state, true, () => 0).state.giftDue, false, 'two already');
});

test('gift boxes count turns in the Position deck too, where no Tim Hồng card is drawn', () => {
  // The Tim Hồng part ended at 20 draws; the first box came in the Position deck.
  let state = finishGiftBox({ ...createSurpriseState(() => 0.5), draws: 20, turns: 22 });
  for (let turn = 1; turn < GIFT_MIN_GAP; turn += 1) {
    state = endSurpriseTurn(state, true, () => 0).state;
    assert.equal(state.giftDue, false, `turn ${turn} after the box`);
  }
  state = endSurpriseTurn(state, true, () => 0).state;
  assert.equal(state.giftDue, true, 'five turns later a second box may come');
  assert.equal(state.draws, 20, 'the Position turns are no Tim Hồng draws');
  // "Chuyển lượt" counts as a turn and leaves the chain alone.
  const passed = passSurpriseTurn({ ...state, streak: 2 });
  assert.equal(passed.turns, state.turns + 1);
  assert.equal(passed.streak, 2);
});

test('the Position deck turns an unused "Chọn lá cho đối phương" into a free "Rút 2 chọn 1"', () => {
  const none = createSurpriseState(() => 0.5);
  assert.equal(convertTokensForPosition(none).state, none);
  const state = addGiftToken(addGiftToken(addGiftToken(none, 1, 'pick_for_partner'), 1, 'pair'), 0, 'reroll');
  const { state: next, converted } = convertTokensForPosition(state);
  assert.deepEqual(converted, [0, 1]);
  assert.deepEqual(next.tokens, [{ reroll: 1, pair: 0, pickForPartner: 0 }, { reroll: 0, pair: 2, pickForPartner: 0 }]);
});

test('gifts fit the deck, and "Lá nhẹ hơn" only comes to a player who used theirs', () => {
  const standard = new Set<GiftKind>();
  const position = new Set<GiftKind>();
  for (let roll = 0; roll < 1; roll += 0.01) {
    standard.add(pickGift('standard', () => roll, { lighterUsed: false }));
    position.add(pickGift('position', () => roll));
  }
  assert.deepEqual([...standard].sort(), ['pick_for_partner', 'reroll', 'stars']);
  assert.deepEqual([...position].sort(), ['pair', 'reroll', 'stars']);
  assert.ok(pickGift('standard', () => 0.55, { lighterUsed: true }));
  let state = addGiftToken(createSurpriseState(() => 0.5), 1, 'reroll');
  assert.equal(findTokenHolder(state, 0, 'reroll'), 1, 'the Position deck shares');
  state = spendGiftToken(state, 1, 'reroll') ?? state;
  assert.equal(spendGiftToken(state, 1, 'reroll'), null);
});

test('the wheel waits from its mark until it is spun, and gives a gift or a forfeit', () => {
  const state = { ...createSurpriseState(() => 0.5), wheelAt: 40 };
  assert.equal(isWheelDue(state, 39), false);
  assert.equal(isWheelDue(state, 40), true);
  assert.equal(isWheelDue({ ...state, wheelAt: null }, 80), false);
  assert.equal(WHEEL_SLICES.length, 8);
  const spin = spinWheel(1, sequence(0.99, 0.2));
  assert.equal(spin.slice.kind, 'forfeit');
  assert.equal(spin.player, 0);
  assert.equal(spinWheel(1, () => 0).player, 1, 'a gift goes to the player whose turn it is');
});

test('bets: only on a timed Dare before its countdown; the stake is a prize, never new stars', () => {
  assert.equal(canOfferBet(card('d', { timerSeconds: 30 }), { timerStarted: false, bettorBalance: 3 }), true);
  assert.equal(canOfferBet(card('d', { timerSeconds: 30 }), { timerStarted: true, bettorBalance: 3 }), false);
  assert.equal(canOfferBet(card('t', { type: 'truth', timerSeconds: 30 }), { timerStarted: false, bettorBalance: 3 }), false);
  assert.equal(canOfferBet(card('d'), { timerStarted: false, bettorBalance: 3 }), false);
  assert.equal(canOfferBet(card('d', { timerSeconds: 30 }), { timerStarted: false, bettorBalance: 0 }), false);
  const bet = { cardId: 'd', bettor: 1 as const, stars: 2 };
  // Done in time: the player gets the stake. Late or skipped: it goes back to the bettor.
  assert.deepEqual(settleBet(bet, true), { bettorGets: 0, playerGets: 2 });
  assert.deepEqual(settleBet(bet, false), { bettorGets: 2, playerGets: 0 });
  for (const madeIt of [true, false]) {
    const outcome = settleBet(bet, madeIt);
    assert.equal(outcome.bettorGets + outcome.playerGets, bet.stars, 'no stars from nothing');
  }
  const rewards = giftStarsTo(createRewardStates(), 1, 3);
  assert.equal(takeStars(rewards, 1, 4), null);
  assert.equal(takeStars(rewards, 1, 2)?.[1].starBalance, 1);
});

test('shifted event marks stay near their milestones; without the switch they are the milestones', () => {
  for (let roll = 0; roll < 1; roll += 0.05) {
    const state = createGameEvents(0, () => roll, 'classic', true);
    assert.ok(state.marks);
    state.marks.forEach((mark, index) => assert.ok(Math.abs(mark - EVENT_MILESTONES[index]) <= EVENT_MARK_SPREAD));
  }
  const plain = createGameEvents(0, sequence(0.1, 0.6, 0.3), 'classic');
  assert.equal(plain.marks, undefined);
  // The plan comes from the same draws with or without the shift.
  assert.deepEqual(createGameEvents(0, sequence(0.1, 0.6, 0.3), 'classic', true).plan, plain.plan);
  const shifted = { ...plain, marks: [21, 47, 78] as [number, number, number] };
  assert.equal(getDueEvent(shifted, 20), null);
  assert.deepEqual(getDueEvent(shifted, 21), { index: 0, kind: plain.plan[0], milestone: 25, at: 21 });
  assert.deepEqual(hydrateGameEvents(JSON.parse(JSON.stringify(shifted)), 30).marks, [21, 47, 78]);
  assert.equal(hydrateGameEvents({ ...shifted, marks: [50, 40, 60] }, 30).marks, undefined);
});

test('a game saved before the surprises counts its draws and gets no wheel', () => {
  const state = hydrateSurpriseState(undefined, 7, () => 0.5);
  assert.equal(state.draws, 7);
  assert.equal(state.turns, 7);
  assert.equal(state.wheelAt, null);
  // Saved before 17/12: turns from the draws, the last box from lastGiftDraw, no forfeits met.
  const before = JSON.parse(JSON.stringify({ ...createSurpriseState(() => 0.5), draws: 9, lastGiftDraw: 6 }));
  delete before.turns;
  delete before.lastGiftTurn;
  delete before.forfeitsUsed;
  const read = hydrateSurpriseState(before);
  assert.equal(read.turns, 9);
  assert.equal(read.lastGiftTurn, 6);
  assert.deepEqual(read.forfeitsUsed, []);
  assert.deepEqual(hydrateSurpriseState({ ...before, forfeitsUsed: [3, 'x', -1, 5] }).forfeitsUsed, [3, 5]);
  const saved = recordSurpriseDraw(addGiftToken(createSurpriseState(() => 0.5), 0, 'pick_for_partner'), card('s'), 'surprise');
  assert.deepEqual(hydrateSurpriseState(JSON.parse(JSON.stringify(saved))), saved);
});

test('forfeits are picked fresh while some are left', () => {
  const used = [0, 1, 2];
  for (let roll = 0; roll < 1; roll += 0.1) assert.ok(!used.includes(pickForfeitIndex(LIGHT_FORFEITS.length, used, () => roll)));
  assert.ok(LIGHT_FORFEITS[FORFEIT_PAY_STARS_INDEX].includes('★'));
});

/** Words a player reads: a name counts once, a chip like "+2★" or "·" not at all. */
const words = (sentence: string, names: readonly string[]) => names
  .reduce((rest, name) => rest.split(name).join('X'), sentence)
  .split(/\s+/)
  .filter((word) => /\p{L}/u.test(word));

test('every line of the surprises says one thing in a few words', () => {
  const texts = [
    ...Object.values(SURPRISE_TEXT),
    ...Object.values(GIFT_TEXT),
    ...Object.values(GIFT_SLICE_TEXT),
    ...LIGHT_FORFEITS,
  ];
  for (const [name, other] of [['Anh', 'Em'], ['Nguyễn Thảo', 'Em']] as const) {
    for (const raw of texts) {
      const text = fillSurpriseText(raw, { p: name, q: other, n: 3, m: 2 });
      assert.doesNotMatch(text, /\{[pqnm]\}|undefined|\s{2}/, text);
      const sentences = text.split(/(?<=[.?!])\s+/).filter(Boolean);
      assert.ok(sentences.length <= 2, text);
      for (const sentence of sentences) assert.ok(words(sentence, [name, other]).length <= 12, `too long: ${sentence}`);
    }
  }
});

test('nothing in the forfeits takes clothes off', () => {
  for (const forfeit of LIGHT_FORFEITS) assert.doesNotMatch(forfeit, /cởi|đồ lót|quần|áo/i, forfeit);
});
