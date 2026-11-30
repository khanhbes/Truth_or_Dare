import assert from 'node:assert/strict';
import test from 'node:test';
import type { CardItem, GameSettings, OutfitState, PositionFamily } from '../types';
import {
  GAME_LENGTH_OPTIONS,
  PACE_NOTICE,
  PACE_OPTIONS,
  POSITION_FAMILY_CHOICES,
  describeGameLength,
  describeLimits,
} from '../data/gameOptions';
import {
  DEFAULT_LUXURY_PROGRESSION_CONFIG,
  DEFAULT_PROGRESSION_CONFIG,
  GAME_LENGTH_GAIN_SCALE,
  PACE_CHECK_PERCENT,
  PACE_GAIN_SCALE,
  calculateCompletedCardIntimacy,
  calculateCompletedPositionLuxury,
  getGainScale,
  getPaceBandShift,
  getProgressionBand,
  isPaceCheckDue,
  selectLuxuryPositionCard,
  withoutExcludedPositionFamilies,
} from './progression';
import {
  CLOTHING_CATCH_UP_PERCENT,
  STANDARD_CLOTHING_TIMING,
  createDynamicClothingSchedule,
  getActiveClothingRemovalTarget,
  getClothingTiming,
  shouldForceClothingDare,
} from './dynamicClothingScheduler';
import {
  DEFAULT_GAME_SETTINGS,
  EXCLUDABLE_POSITION_FAMILIES,
  createGameOutfits,
  getOutfitStage,
  getPresentGarmentSlots,
  getRemovableGarments,
  hydrateGameSettings,
  hydrateOutfitState,
  removeGarment,
  swapGarments,
} from './wardrobe';

const standardCard = (id: string, stars: 1 | 2 | 3 | 4 | 5): CardItem => ({
  id,
  type: 'dare',
  level: 'gentle',
  content: id,
  deck: 'standard',
  progression: { difficultyStars: stars, audience: 'both' },
});

const positionCard = (id: string, family: PositionFamily): CardItem => ({
  id,
  type: 'dare',
  level: 'passionate',
  content: id,
  deck: 'position',
  position: {
    family,
    recipient: 'both',
    orderGroup: family === 'have_sex' ? 4 : 1,
    rarity: family === 'have_sex' ? 'mythic' : 'luxury',
    difficultyStars: family === 'have_sex' ? 10 : 7,
  },
});

const withLimits = (limits: GameSettings['limits']): GameSettings => ({ ...DEFAULT_GAME_SETTINGS, limits });

test('a standard game at a steady pace fills exactly as before', () => {
  assert.equal(getGainScale(), 1);
  assert.equal(getGainScale('standard', 'steady'), 1);
  assert.equal(getPaceBandShift(), 0);
  const card = standardCard('c', 3);
  assert.deepEqual(
    calculateCompletedCardIntimacy(10, card, DEFAULT_PROGRESSION_CONFIG, true, 1, getGainScale('standard', 'steady')),
    calculateCompletedCardIntimacy(10, card, DEFAULT_PROGRESSION_CONFIG, true),
  );
});

test('a short game and the pace scale each card, in whole points', () => {
  assert.equal(getGainScale('short'), GAME_LENGTH_GAIN_SCALE.short.standard);
  assert.equal(getGainScale('short', null, 'position'), GAME_LENGTH_GAIN_SCALE.short.position);
  assert.equal(getGainScale('standard', 'slower'), PACE_GAIN_SCALE.slower.standard);
  assert.equal(getGainScale('standard', 'hotter', 'position'), PACE_GAIN_SCALE.hotter.position);
  assert.equal(getGainScale('short', 'slower'), GAME_LENGTH_GAIN_SCALE.short.standard * PACE_GAIN_SCALE.slower.standard);
  assert.equal(
    getGainScale('short', 'hotter', 'position'),
    GAME_LENGTH_GAIN_SCALE.short.position * PACE_GAIN_SCALE.hotter.position,
  );
  assert.ok(getGainScale('short') > 1 && getGainScale('short', null, 'position') > 1);
  assert.ok(getGainScale('standard', 'slower') < 1 && getGainScale('standard', 'slower', 'position') < 1);
  // "Nóng hơn" leaves Tim Hồng to its hotter cards and shortens the Position deck.
  assert.equal(getGainScale('standard', 'hotter'), 1);
  assert.ok(getGainScale('standard', 'hotter', 'position') > 1);

  const card = standardCard('c', 3);
  const plain = calculateCompletedCardIntimacy(10, card, DEFAULT_PROGRESSION_CONFIG, true);
  const scale = getGainScale('short');
  const short = calculateCompletedCardIntimacy(10, card, DEFAULT_PROGRESSION_CONFIG, true, 1, scale);
  assert.equal(short.baseApplied, Math.round(plain.baseApplied * scale));
  assert.equal(short.removalApplied, Math.round(plain.removalApplied * scale));
  assert.ok(Number.isInteger(short.nextPercent));
  // "Nhân đôi" doubles the scaled gain, and the bar still stops at 100%.
  const doubled = calculateCompletedCardIntimacy(10, card, DEFAULT_PROGRESSION_CONFIG, false, 2, scale);
  assert.equal(doubled.baseApplied, 2 * short.baseApplied);
  assert.equal(calculateCompletedCardIntimacy(97, card, DEFAULT_PROGRESSION_CONFIG, true, 1, scale).nextPercent, 100);

  const position = positionCard('p', 'oral');
  const positionScale = getGainScale('short', null, 'position');
  const luxury = calculateCompletedPositionLuxury(0, position, DEFAULT_LUXURY_PROGRESSION_CONFIG);
  const shortLuxury = calculateCompletedPositionLuxury(0, position, DEFAULT_LUXURY_PROGRESSION_CONFIG, positionScale);
  assert.equal(shortLuxury.nextPercent, Math.round(luxury.nextPercent * positionScale));
  // Have Sex ends the game and fills nothing, whatever the scale.
  assert.equal(calculateCompletedPositionLuxury(40, positionCard('sex', 'have_sex'), DEFAULT_LUXURY_PROGRESSION_CONFIG, positionScale).nextPercent, 40);
});

test('a faster game asks for its removals sooner and never lets a due one wait a draw', () => {
  const standard = getClothingTiming();
  assert.deepEqual(standard, STANDARD_CLOTHING_TIMING);
  assert.equal(standard.catchUpPercent, CLOTHING_CATCH_UP_PERCENT);
  assert.equal(standard.forceAtOnce, false);
  // Neither pace changes the timing of a standard game: Tim Hồng never fills faster than usual.
  assert.deepEqual(getClothingTiming('standard', getGainScale('standard', 'slower')), standard);
  assert.deepEqual(getClothingTiming('standard', getGainScale('standard', 'hotter')), standard);

  const short = getClothingTiming('short', getGainScale('short'));
  assert.ok(short.startPercent < standard.startPercent);
  assert.ok(short.outer[1] < standard.outer[1] && short.inner[1] < standard.inner[1]);
  assert.ok(short.catchUpPercent < standard.catchUpPercent);
  assert.equal(short.forceAtOnce, true);
  // "Chậm lại" in a short game still fills faster than a standard game.
  const shortSlower = getClothingTiming('short', getGainScale('short', 'slower'));
  assert.ok(shortSlower.forceAtOnce && shortSlower.catchUpPercent >= short.catchUpPercent);
  assert.deepEqual(shortSlower.outer, short.outer);

  const trigger = { itemId: 'strip-0-1' };
  assert.equal(shouldForceClothingDare(trigger, null, 40), false);
  assert.equal(shouldForceClothingDare(trigger, null, 40, short), true);
  assert.equal(shouldForceClothingDare(null, null, 40, short), false);

  // Every garment is planned inside the short windows, and the first may come before 20%.
  const outfits = createGameOutfits(DEFAULT_GAME_SETTINGS);
  const schedule = createDynamicClothingSchedule(outfits, () => 0, short);
  assert.equal(schedule.items.length, 7);
  assert.ok(schedule.items.every((item) =>
    item.triggerIntimacyPercent >= short.outer[0] && item.triggerIntimacyPercent <= short.inner[1]));
  assert.equal(getActiveClothingRemovalTarget(schedule, short.startPercent, outfits), null);
  assert.ok(getActiveClothingRemovalTarget(schedule, short.startPercent, outfits, short));
});

test('"Nóng hơn" and "Chậm lại" draw from the next or the previous Tim Hồng band', () => {
  const band = (percent: number, shift: -1 | 0 | 1) => getProgressionBand(percent, DEFAULT_PROGRESSION_CONFIG, shift).minPercent;
  assert.equal(band(55, 0), 40);
  assert.equal(band(55, getPaceBandShift('hotter')), 60);
  assert.equal(band(55, getPaceBandShift('slower')), 20);
  // No band past either end.
  assert.equal(band(92, 1), 80);
  assert.equal(band(5, -1), 0);
});

test('the pace check-in comes once, past half way, after a waiting event turn', () => {
  assert.equal(isPaceCheckDue(null, PACE_CHECK_PERCENT - 1, false), false);
  assert.equal(isPaceCheckDue(null, PACE_CHECK_PERCENT, false), true);
  // A game saved before the check-in existed gets it at its next draw.
  assert.equal(isPaceCheckDue(undefined, 72, false), true);
  assert.equal(isPaceCheckDue(null, 55, true), false);
  assert.equal(isPaceCheckDue('steady', 60, false), false);
  assert.equal(isPaceCheckDue('slower', 60, false), false);
  assert.equal(isPaceCheckDue(null, 100, false), false);
});

test('ruled-out Position families leave the deck, Have Sex always stays', () => {
  const deck = [
    standardCard('s1', 2),
    positionCard('o', 'oral'),
    positionCard('b', 'blowjob'),
    positionCard('h', 'handjob'),
    positionCard('x', 'other'),
    positionCard('sex', 'have_sex'),
  ];
  assert.equal(withoutExcludedPositionFamilies(deck, []), deck);
  assert.equal(withoutExcludedPositionFamilies(deck, undefined), deck);
  assert.deepEqual(withoutExcludedPositionFamilies(deck, ['oral', 'other']).map((card) => card.id), ['s1', 'b', 'h', 'sex']);
  assert.deepEqual(
    withoutExcludedPositionFamilies(deck, ['oral', 'blowjob', 'handjob', 'other', 'have_sex']).map((card) => card.id),
    ['s1', 'sex'],
  );
});

test('kept underwear stays on and no card, penalty or swap can reach it', () => {
  const [male, female] = createGameOutfits(withLimits({ excludedPositionFamilies: [], keepUnderwear: true }));
  assert.deepEqual(getPresentGarmentSlots(male), ['shirt', 'pants']);
  assert.deepEqual(getPresentGarmentSlots(female), ['shirt', 'pants']);
  assert.deepEqual(male.keptGarments?.map((garment) => garment.slot), ['underwear']);
  assert.deepEqual(female.keptGarments?.map((garment) => garment.slot), ['bra', 'underwear']);
  assert.equal(female.initial.garments.bra, undefined);
  assert.equal(female.initial.garments.underwear, undefined);

  // Without the outer layers the player is done: nothing left to remove, the 5★ stage, the Position deck.
  const done = removeGarment(removeGarment(female, 'shirt'), 'pants');
  assert.deepEqual(getRemovableGarments(done), []);
  assert.equal(getOutfitStage(done), 'empty');
  assert.deepEqual(done.keptGarments, female.keptGarments);
  assert.equal(removeGarment(done, 'bra'), done);

  const swapped = swapGarments([male, female], 'shirt', 'pants');
  assert.ok(swapped);
  assert.deepEqual(swapped.outfits[0].keptGarments, male.keptGarments);
  assert.deepEqual(swapped.outfits[1].keptGarments, female.keptGarments);

  // Without the limit the game is the same as always.
  const [plainMale, plainFemale] = createGameOutfits(DEFAULT_GAME_SETTINGS);
  assert.equal(plainMale.keptGarments, undefined);
  assert.deepEqual(getPresentGarmentSlots(plainFemale), ['shirt', 'pants', 'bra', 'underwear']);
});

test('older settings and saved games still load; unknown limits are dropped', () => {
  const old = hydrateGameSettings({ ...DEFAULT_GAME_SETTINGS, gameLength: undefined, limits: undefined });
  assert.equal(old.gameLength, 'standard');
  assert.deepEqual(old.limits, { excludedPositionFamilies: [], keepUnderwear: false });
  const odd = hydrateGameSettings({
    ...DEFAULT_GAME_SETTINGS,
    gameLength: 'short',
    limits: { excludedPositionFamilies: ['have_sex', 'other', 'oral', 'oral', 'kissing'], keepUnderwear: 'yes' },
  });
  assert.equal(odd.gameLength, 'short');
  assert.deepEqual(odd.limits, { excludedPositionFamilies: ['oral', 'other'], keepUnderwear: false });

  const [, female] = createGameOutfits(withLimits({ excludedPositionFamilies: [], keepUnderwear: true }));
  const playing = removeGarment(female, 'shirt');
  const fallback = DEFAULT_GAME_SETTINGS.outfits[1];
  assert.deepEqual(hydrateOutfitState(JSON.parse(JSON.stringify(playing)), fallback, 1), playing);

  // A save from before the limit has no kept underwear.
  const [, plainFemale] = createGameOutfits(DEFAULT_GAME_SETTINGS);
  assert.equal(hydrateOutfitState(JSON.parse(JSON.stringify(plainFemale)), fallback, 1).keptGarments, undefined);

  // Kept underwear never doubles a worn slot, and only underwear can be kept.
  const saved = JSON.parse(JSON.stringify(playing));
  const underwear = saved.keptGarments.find((garment: { slot: string }) => garment.slot === 'underwear');
  saved.equippedGarments.push(underwear);
  saved.keptGarments.push(JSON.parse(JSON.stringify(female.equippedGarments.find((garment) => garment.slot === 'shirt'))));
  const loaded = hydrateOutfitState(saved, fallback, 1);
  assert.deepEqual(loaded.keptGarments?.map((garment) => garment.slot), ['bra']);
  assert.ok(getPresentGarmentSlots(loaded).includes('underwear'));
});

test('the words for the choices cover every option and read well', () => {
  assert.deepEqual(GAME_LENGTH_OPTIONS.map((option) => option.value), ['standard', 'short']);
  assert.equal(describeGameLength(), 'Khoảng 70 phút');
  assert.equal(describeGameLength('short'), 'Khoảng 40 phút');
  assert.deepEqual(POSITION_FAMILY_CHOICES.map((choice) => choice.family), [...EXCLUDABLE_POSITION_FAMILIES]);
  assert.deepEqual(PACE_OPTIONS.map((option) => option.value), ['slower', 'steady', 'hotter']);
  assert.deepEqual(Object.keys(PACE_NOTICE).sort(), ['hotter', 'slower', 'steady']);

  assert.equal(describeLimits(undefined), 'Chưa đặt giới hạn');
  assert.equal(describeLimits({ excludedPositionFamilies: [], keepUnderwear: false }), 'Chưa đặt giới hạn');
  assert.equal(describeLimits({ excludedPositionFamilies: ['handjob', 'oral'], keepUnderwear: true }), 'Bỏ Oral cùng lúc, Hand · Giữ đồ lót');
  assert.equal(describeLimits({ excludedPositionFamilies: [], keepUnderwear: true }), 'Giữ đồ lót');
});

test('a deck with nothing but Have Sex goes to the last card at once', () => {
  const outfits = createGameOutfits(DEFAULT_GAME_SETTINGS).map((outfit) =>
    getPresentGarmentSlots(outfit).reduce((state, slot) => removeGarment(state, slot), outfit)) as [OutfitState, OutfitState];
  assert.ok(outfits.every((outfit) => getOutfitStage(outfit) === 'empty'));
  const deck = [
    positionCard('o', 'oral'),
    positionCard('sex-1', 'have_sex'),
    positionCard('sex-2', 'have_sex'),
    positionCard('sex-3', 'have_sex'),
  ];
  const options = {
    cards: withoutExcludedPositionFamilies(deck, ['oral']),
    actorIndex: 0 as const,
    outfits,
    usedCardIds: [],
    luxuryPercent: 0,
    config: DEFAULT_LUXURY_PROGRESSION_CONFIG,
    random: () => 0.5,
  };
  const selection = selectLuxuryPositionCard(options);
  assert.equal(selection.errorCode, undefined);
  assert.deepEqual(selection.finalCandidates?.map((card) => card.id).sort(), ['sex-1', 'sex-2', 'sex-3']);
  // With the family still in the deck it is drawn as usual.
  const usual = selectLuxuryPositionCard({ ...options, cards: deck });
  assert.equal(usual.card?.id, 'o');
  assert.equal(usual.finalCandidates, undefined);
});
