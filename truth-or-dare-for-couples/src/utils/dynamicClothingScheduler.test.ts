import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FIRST_REMOVAL_CARDS,
  REMOVAL_END_MARGIN_CARDS,
  SKIPPED_REMOVAL_DELAY_CARDS,
  STANDARD_CARD_CLOCK,
  buildCardClock,
  consumeScheduledRemoval,
  createDynamicClothingSchedule,
  expectedDrawsLeft,
  getActiveClothingRemovalTarget,
  getTruthLockReason,
  injectClothingDirective,
  isClothingRestDraw,
  replanClothingSchedule,
  retimeClothingSchedule,
  shouldForceClothingDare,
  shouldInjectClothingDirective,
  updateDynamicClothingScheduler,
  type CardClock,
  type DynamicClothingSchedulerState,
} from './dynamicClothingScheduler';
import { DEFAULT_PROGRESSION_CONFIG, getGainScale } from './progression';
import { DEFAULT_OUTFITS, createOutfitState, getPresentGarmentSlots, getRemovableGarments, removeGarment } from './wardrobe';
import type { CardItem, OutfitState, PlayerIndex } from '../types';

const MALE_OUTFIT_3 = DEFAULT_OUTFITS[0];
const FEMALE_OUTFIT_4 = DEFAULT_OUTFITS[1];
const dressed = (keepUnderwear = false): [OutfitState, OutfitState] => [
  createOutfitState(MALE_OUTFIT_3, 0, { keepUnderwear }),
  createOutfitState(FEMALE_OUTFIT_4, 1, { keepUnderwear }),
];
const SHORT_CLOCK = buildCardClock(DEFAULT_PROGRESSION_CONFIG, getGainScale('short'));

/** A repeatable random source, so a failing plan can be found again. */
const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const rounds = (state: DynamicClothingSchedulerState) => state.items.map((item) => item.triggerRound ?? 0);
/** The card on which Tim Hồng is expected to be full with `garments` coming off on the way. */
const expectedLastCard = (clock: CardClock, garments: number) => Math.ceil(expectedDrawsLeft(clock, 0, garments));

test('the schedule plans one removal per garment, on cards, in order', () => {
  const schedule = createDynamicClothingSchedule(dressed());
  assert.equal(schedule.items.length, 7);
  assert.deepEqual(schedule.targetGarmentCounts, [3, 4]);
  assert.equal(schedule.items.filter((item) => item.targetPlayerIndex === 0).length, 3);
  assert.equal(schedule.items.filter((item) => item.targetPlayerIndex === 1).length, 4);
  for (let index = 1; index < schedule.items.length; index += 1) {
    const [previous, item] = [schedule.items[index - 1], schedule.items[index]];
    assert.ok(item.triggerRound! > previous.triggerRound!);
    assert.ok(item.triggerIntimacyPercent >= previous.triggerIntimacyPercent);
  }
  assert.ok(schedule.items.every((item) => item.triggerIntimacyPercent >= 1 && item.triggerIntimacyPercent <= 99));
});

test('a standard game takes the first garment on the 4th or 5th card and spreads the rest with a free card between', () => {
  const firsts = new Set<number>();
  for (let seed = 1; seed <= 200; seed += 1) {
    const planned = rounds(createDynamicClothingSchedule(dressed(), seeded(seed)));
    firsts.add(planned[0]);
    assert.ok(planned[0] >= FIRST_REMOVAL_CARDS[0] && planned[0] <= FIRST_REMOVAL_CARDS[1], `seed ${seed}: ${planned}`);
    for (let index = 1; index < planned.length; index += 1) {
      assert.ok(planned[index] - planned[index - 1] >= 2, `seed ${seed}: back to back in ${planned}`);
    }
    // Done a couple of cards before Tim Hồng is expected to be full, not in a rush at the end.
    assert.ok(planned.at(-1)! <= expectedLastCard(STANDARD_CARD_CLOCK, 7) - REMOVAL_END_MARGIN_CARDS, `seed ${seed}: ${planned}`);
  }
  assert.deepEqual([...firsts].sort(), [4, 5]);
});

test('the plan is random: games differ, and the later half of the game gets no more than its share', () => {
  const plans = new Set<string>();
  const halves = [0, 0];
  const end = expectedLastCard(STANDARD_CARD_CLOCK, 7);
  for (let seed = 1; seed <= 200; seed += 1) {
    const schedule = createDynamicClothingSchedule(dressed(), seeded(seed));
    plans.add(schedule.items.map((item) => `${item.triggerRound}:${item.targetPlayerIndex}`).join(','));
    for (const card of rounds(schedule)) halves[card <= end / 2 ? 0 : 1] += 1;
  }
  // Seven garments in about 19 cards leave little room: the cards vary a little, who takes off what a lot.
  assert.ok(plans.size >= 100, `only ${plans.size} different plans`);
  assert.ok(halves[1] / (halves[0] + halves[1]) < 0.6, `second half holds ${halves[1]} of ${halves[0] + halves[1]}`);
});

test('who takes the next garment off is random but stays balanced', () => {
  let repeats = 0;
  for (let seed = 1; seed <= 200; seed += 1) {
    const targets = createDynamicClothingSchedule(dressed(), seeded(seed)).items.map((item) => item.targetPlayerIndex);
    const taken = [0, 0];
    targets.forEach((target, index) => {
      taken[target] += 1;
      const step = index + 1;
      assert.ok(Math.abs(taken[0] - (step * 3) / 7) <= 1 && Math.abs(taken[1] - (step * 4) / 7) <= 1, `seed ${seed}: ${targets}`);
      if (index > 0 && targets[index - 1] === target) repeats += 1;
    });
  }
  // No strict Anh, Em, Anh, Em... any more.
  assert.ok(repeats > 0);
});

test('a short game with seven garments pairs some removals, spread over the game, never three in a row', () => {
  for (let seed = 1; seed <= 200; seed += 1) {
    const planned = rounds(createDynamicClothingSchedule(dressed(), seeded(seed), SHORT_CLOCK));
    assert.equal(planned[0], FIRST_REMOVAL_CARDS[0], `seed ${seed}: ${planned}`);
    for (let index = 2; index < planned.length; index += 1) {
      assert.ok(planned[index] - planned[index - 2] >= 3, `seed ${seed}: three in a row in ${planned}`);
    }
    assert.ok(planned.at(-1)! < expectedLastCard(SHORT_CLOCK, 7), `seed ${seed}: ${planned}`);
  }
  // With the underwear kept on there is room for a free card between each.
  for (let seed = 1; seed <= 50; seed += 1) {
    const planned = rounds(createDynamicClothingSchedule(dressed(true), seeded(seed), SHORT_CLOCK));
    assert.equal(planned.length, 4);
    for (let index = 1; index < planned.length; index += 1) assert.ok(planned[index] - planned[index - 1] >= 2, `${planned}`);
  }
});

test('the card clock follows the progression config, the game length and the pace', () => {
  const draws = (clock: CardClock) => clock.percents.length - 1;
  assert.equal(STANDARD_CARD_CLOCK.percents[0], 0);
  assert.equal(STANDARD_CARD_CLOCK.percents.at(-1), 100);
  assert.equal(STANDARD_CARD_CLOCK.removalBonus, DEFAULT_PROGRESSION_CONFIG.cardRemovalBonus);
  assert.ok(draws(SHORT_CLOCK) < draws(STANDARD_CARD_CLOCK));
  assert.ok(draws(buildCardClock(DEFAULT_PROGRESSION_CONFIG, getGainScale('standard', 'slower'), -1)) > draws(STANDARD_CARD_CLOCK));
  // Admin may make every card count more.
  const generous = { ...DEFAULT_PROGRESSION_CONFIG, starGains: { 1: 6, 2: 8, 3: 10, 4: 12, 5: 14 } };
  assert.ok(draws(buildCardClock(generous)) < draws(STANDARD_CARD_CLOCK));
  // Fewer draws are left as Tim Hồng fills, and each garment still on takes its bonus off the end.
  assert.ok(expectedDrawsLeft(STANDARD_CARD_CLOCK, 50, 0) < expectedDrawsLeft(STANDARD_CARD_CLOCK, 20, 0));
  assert.ok(expectedDrawsLeft(STANDARD_CARD_CLOCK, 20, 4) < expectedDrawsLeft(STANDARD_CARD_CLOCK, 20, 0));
  assert.equal(expectedDrawsLeft(STANDARD_CARD_CLOCK, 100, 2), 0);
});

test('a planned removal comes due on its card, not before, and never on the first three cards', () => {
  const outfits = dressed();
  const schedule = createDynamicClothingSchedule(outfits, () => 0.5);
  const [first] = schedule.items;
  assert.equal(getActiveClothingRemovalTarget(schedule, 0, outfits, STANDARD_CARD_CLOCK, 1), null);
  assert.equal(getActiveClothingRemovalTarget(schedule, 30, outfits, STANDARD_CARD_CLOCK, 3), null);
  assert.equal(getActiveClothingRemovalTarget(schedule, 10, outfits, STANDARD_CARD_CLOCK, first.triggerRound! - 1), null);
  const due = getActiveClothingRemovalTarget(schedule, 10, outfits, STANDARD_CARD_CLOCK, first.triggerRound!);
  assert.deepEqual(due, { targetIndex: first.targetPlayerIndex, itemId: first.id, urgent: false });
  // A due removal makes the random draw a Dare at once.
  assert.equal(shouldForceClothingDare(due), true);
  assert.equal(shouldForceClothingDare(null), false);
});

test('the card after a removal is a rest card, whatever took the garment off', () => {
  const outfits = dressed();
  const schedule = createDynamicClothingSchedule(outfits, () => 0.5);
  const [first, second] = schedule.items;
  // A skip penalty on the card before the planned one.
  const penalized: PlayerIndex = first.targetPlayerIndex === 0 ? 1 : 0;
  const afterPenalty = consumeScheduledRemoval(schedule, penalized, second.triggerRound! - 1);
  const lighter: [OutfitState, OutfitState] = [...outfits];
  lighter[penalized] = removeGarment(outfits[penalized], getRemovableGarments(outfits[penalized])[0]);
  assert.equal(afterPenalty.lastRemovalRound, second.triggerRound! - 1);
  assert.equal(isClothingRestDraw(afterPenalty, 18, lighter, STANDARD_CARD_CLOCK, second.triggerRound!), true);
  assert.equal(getActiveClothingRemovalTarget(afterPenalty, 18, lighter, STANDARD_CARD_CLOCK, second.triggerRound!), null);
  // The removal comes on the next card instead.
  assert.ok(getActiveClothingRemovalTarget(afterPenalty, 21, lighter, STANDARD_CARD_CLOCK, second.triggerRound! + 1));
  // A completed scheduled removal rests the next card too.
  const done = updateDynamicClothingScheduler(schedule, first.id, first.targetPlayerIndex, 'completed', 12, 4);
  assert.equal(done.lastRemovalRound, 4);
  assert.equal(isClothingRestDraw(done, 12, outfits, STANDARD_CARD_CLOCK, 5), true);
  assert.equal(isClothingRestDraw(done, 15, outfits, STANDARD_CARD_CLOCK, 6), false);
});

test('when the draws left are fewer than the garments, every draw asks for one, from whoever has more on', () => {
  const outfits = dressed();
  const schedule: DynamicClothingSchedulerState = { ...createDynamicClothingSchedule(outfits, () => 0.5), lastRemovalRound: 9 };
  // Seven garments still on with Tim Hồng nearly full: no rest card any more.
  assert.equal(isClothingRestDraw(schedule, 90, outfits, STANDARD_CARD_CLOCK, 10), false);
  const urgent = getActiveClothingRemovalTarget(schedule, 90, outfits, STANDARD_CARD_CLOCK, 10);
  assert.equal(urgent?.urgent, true);
  assert.equal(urgent?.targetIndex, 1);
  // At 100% too, even before the 4th card.
  assert.equal(getActiveClothingRemovalTarget(schedule, 100, outfits, STANDARD_CARD_CLOCK, 2)?.urgent, true);
});

test('games saved before the cards were planned keep their percent triggers', () => {
  const outfits = dressed();
  const fresh = createDynamicClothingSchedule(outfits, () => 0.5);
  const old: DynamicClothingSchedulerState = {
    ...fresh,
    items: fresh.items.map(({ triggerRound: _planned, ...item }) => item),
  };
  const [first] = old.items;
  assert.equal(getActiveClothingRemovalTarget(old, first.triggerIntimacyPercent - 1, outfits, STANDARD_CARD_CLOCK, 9), null);
  assert.equal(getActiveClothingRemovalTarget(old, first.triggerIntimacyPercent, outfits, STANDARD_CARD_CLOCK, 9)?.itemId, first.id);
  // Without the turn number (older callers), the planned card is not checked either.
  assert.equal(getActiveClothingRemovalTarget(fresh, first.triggerIntimacyPercent, outfits)?.itemId, first.id);
});

test('a skipped or swapped removal comes back two cards later', () => {
  const outfits = dressed();
  const schedule = createDynamicClothingSchedule(outfits, () => 0.2);
  const [first] = schedule.items;
  const skipped = updateDynamicClothingScheduler(schedule, first.id, first.targetPlayerIndex, 'skipped', 12, 4);
  const item = skipped.items.find((it) => it.id === first.id)!;
  assert.equal(item.status, 'pending');
  assert.equal(item.triggerRound, 4 + SKIPPED_REMOVAL_DELAY_CARDS);
  assert.ok(item.triggerIntimacyPercent > 12);
  assert.equal(getActiveClothingRemovalTarget(skipped, 15, outfits, STANDARD_CARD_CLOCK, 5), null);
  assert.equal(getActiveClothingRemovalTarget(skipped, 18, outfits, STANDARD_CARD_CLOCK, 6)?.itemId, first.id);
});

test('a skip penalty that already removed the scheduled garment does not revive that removal', () => {
  const schedule = createDynamicClothingSchedule(dressed(), () => 0.25);
  const trigger = schedule.items.find((item) => item.targetPlayerIndex === 0)!;
  // The performer skips, takes the clothing penalty (consumes their earliest item),
  // and only then is the skipped trigger reported back to the scheduler.
  const afterPenalty = consumeScheduledRemoval(schedule, 0, 6);
  assert.equal(afterPenalty.items.find((item) => item.id === trigger.id)?.status, 'completed');
  assert.deepEqual(afterPenalty.completedRemovals, [1, 0]);
  const afterSkip = updateDynamicClothingScheduler(afterPenalty, trigger.id, 0, 'skipped', 40, 6);
  assert.equal(afterSkip.items.find((item) => item.id === trigger.id)?.status, 'completed');
  assert.equal(afterSkip.items.filter((item) => item.status !== 'completed').length, schedule.items.length - 1);
});

test('a new pace at the check-in moves the removals still to come with the new clock', () => {
  const schedule = createDynamicClothingSchedule(dressed(), () => 0.5);
  const [first] = schedule.items;
  const done = updateDynamicClothingScheduler(schedule, first.id, first.targetPlayerIndex, 'completed', 14, first.triggerRound!);
  const now = first.triggerRound! + 1;
  const slower = buildCardClock(DEFAULT_PROGRESSION_CONFIG, getGainScale('standard', 'slower'), -1);
  const retimed = retimeClothingSchedule(done, 20, STANDARD_CARD_CLOCK, slower, now);
  assert.deepEqual(retimed.items.find((item) => item.status === 'completed'), done.items[0]);
  const before = done.items.filter((item) => item.status === 'pending');
  const after = retimed.items.filter((item) => item.status === 'pending');
  assert.equal(after.length, before.length);
  assert.ok(after.at(-1)!.triggerRound! > before.at(-1)!.triggerRound!, 'a slower game spreads them over more cards');
  assert.ok(after.every((item) => item.triggerRound! > now));
  for (let index = 1; index < after.length; index += 1) assert.ok(after[index].triggerRound! >= after[index - 1].triggerRound!);
  // A removal already due stays due.
  const due = retimeClothingSchedule(done, 20, STANDARD_CARD_CLOCK, slower, before[0].triggerRound!);
  assert.equal(due.items.find((item) => item.id === before[0].id)?.triggerRound, before[0].triggerRound);
});

test('played on its clock, a standard game takes every garment off before Tim Hồng is full, never two in a row', () => {
  for (let seed = 1; seed <= 50; seed += 1) {
    let outfits = dressed();
    let state = createDynamicClothingSchedule(outfits, seeded(seed));
    let intimacy = 0;
    const removedOn: number[] = [];
    for (let round = 1; round <= 40 && intimacy < 100; round += 1) {
      const due = getActiveClothingRemovalTarget(state, intimacy, outfits, STANDARD_CARD_CLOCK, round);
      const gain = STANDARD_CARD_CLOCK.percents[Math.min(round, STANDARD_CARD_CLOCK.percents.length - 1)]
        - STANDARD_CARD_CLOCK.percents[Math.min(round - 1, STANDARD_CARD_CLOCK.percents.length - 1)];
      if (due) {
        const target: PlayerIndex = due.targetIndex;
        outfits = target === 0
          ? [removeGarment(outfits[0], getRemovableGarments(outfits[0])[0]), outfits[1]]
          : [outfits[0], removeGarment(outfits[1], getRemovableGarments(outfits[1])[0])];
        state = updateDynamicClothingScheduler(state, due.itemId, target, 'completed', intimacy, round);
        removedOn.push(round);
      }
      intimacy = Math.min(100, intimacy + gain + (due ? STANDARD_CARD_CLOCK.removalBonus : 0));
    }
    assert.equal(getPresentGarmentSlots(outfits[0]).length + getPresentGarmentSlots(outfits[1]).length, 0, `seed ${seed}: ${removedOn}`);
    assert.ok(removedOn[0] >= 4 && removedOn[0] <= 5, `seed ${seed}: ${removedOn}`);
    for (let index = 1; index < removedOn.length; index += 1) {
      assert.ok(removedOn[index] - removedOn[index - 1] >= 2, `seed ${seed}: ${removedOn}`);
    }
  }
});

test('after a jump of Tim Hồng the removals to come are spread again on the draws left', () => {
  const schedule = createDynamicClothingSchedule(dressed(), () => 0.5);
  const [first] = schedule.items;
  const round = first.triggerRound!;
  const done = updateDynamicClothingScheduler(schedule, first.id, first.targetPlayerIndex, 'completed', 20, round);
  // A surprise card took Tim Hồng to 40% on this turn, well past the clock.
  const replanned = replanClothingSchedule(done, 40, STANDARD_CARD_CLOCK, round, () => 0.5);
  assert.deepEqual(replanned.items.find((item) => item.id === first.id), done.items.find((item) => item.id === first.id));
  const before = done.items.filter((item) => item.status === 'pending');
  const after = replanned.items.filter((item) => item.status === 'pending');
  assert.deepEqual(after.map((item) => item.id), before.map((item) => item.id), 'the same removals, for the same players, in order');
  assert.ok(after[0].triggerRound! >= round + 2, 'never on the rest card');
  const end = round + Math.ceil(expectedDrawsLeft(STANDARD_CARD_CLOCK, 40, after.length));
  assert.ok(after.at(-1)!.triggerRound! <= end, 'all of them before Tim Hồng is expected to be full');
  assert.ok(after.at(-1)!.triggerRound! < before.at(-1)!.triggerRound!, 'the game is shorter now');
  for (let index = 1; index < after.length; index += 1) {
    assert.ok(after[index].triggerRound! - after[index - 1].triggerRound! >= 1);
  }
  // Games saved before the cards were planned keep their percent triggers.
  const legacy: DynamicClothingSchedulerState = { ...done, items: done.items.map(({ triggerRound: _round, ...item }) => item) };
  assert.equal(replanClothingSchedule(legacy, 40, STANDARD_CARD_CLOCK, round), legacy);
});

test('with jumps of Tim Hồng and the plan made again, every garment still comes off, and fewer pile up', () => {
  let piledWith = 0;
  let piledWithout = 0;
  for (let seed = 1; seed <= 60; seed += 1) {
    for (const replan of [true, false]) {
      const random = seeded(seed);
      let outfits = dressed();
      let state = createDynamicClothingSchedule(outfits, random);
      let intimacy = 0;
      const removedOn: number[] = [];
      for (let round = 1; round <= 40 && intimacy < 100; round += 1) {
        const due = getActiveClothingRemovalTarget(state, intimacy, outfits, STANDARD_CARD_CLOCK, round);
        const gain = STANDARD_CARD_CLOCK.percents[Math.min(round, STANDARD_CARD_CLOCK.percents.length - 1)]
          - STANDARD_CARD_CLOCK.percents[Math.min(round - 1, STANDARD_CARD_CLOCK.percents.length - 1)];
        if (due) {
          const target: PlayerIndex = due.targetIndex;
          outfits = target === 0
            ? [removeGarment(outfits[0], getRemovableGarments(outfits[0])[0]), outfits[1]]
            : [outfits[0], removeGarment(outfits[1], getRemovableGarments(outfits[1])[0])];
          state = updateDynamicClothingScheduler(state, due.itemId, target, 'completed', intimacy, round);
          removedOn.push(round);
        }
        // Three surprise or golden cards, each about one card ahead of the clock.
        const jump = round === 3 || round === 8 || round === 13 ? 6 : 0;
        intimacy = Math.min(100, intimacy + gain + jump + (due ? STANDARD_CARD_CLOCK.removalBonus : 0));
        if (jump > 0 && replan) state = replanClothingSchedule(state, intimacy, STANDARD_CARD_CLOCK, round, random);
      }
      assert.equal(getPresentGarmentSlots(outfits[0]).length + getPresentGarmentSlots(outfits[1]).length, 0, `seed ${seed}, replan ${replan}: ${removedOn}`);
      assert.ok(removedOn[0] >= 4 && removedOn[0] <= 5, `seed ${seed}: ${removedOn}`);
      const piled = removedOn.filter((draw, index) => index > 0 && draw === removedOn[index - 1] + 1).length;
      if (replan) piledWith += piled;
      else piledWithout += piled;
      if (replan) {
        for (let index = 2; index < removedOn.length; index += 1) {
          assert.ok(removedOn[index] - removedOn[index - 2] > 2, `seed ${seed}: never three in a row: ${removedOn}`);
        }
      }
    }
  }
  assert.ok(piledWith < piledWithout, `back-to-back removals: ${piledWith} with the new plan, ${piledWithout} without`);
});

test('injectClothingDirective sets a valid removal target and leaves the card text untouched', () => {
  const dummyCard: CardItem = {
    id: 'test-dare-1',
    type: 'dare',
    level: 'intimate',
    content: 'Thử thách nhìn vào mắt nhau 15 giây.',
    hint: 'Gợi ý nhẹ nhàng',
  };
  const injectedOpponent = injectClothingDirective(dummyCard, 0, 1);
  assert.deepEqual(injectedOpponent.clothingEffect, { kind: 'remove_garment', target: 'opponent' });
  // The table shows the removal as a banner; content and hint stay as written.
  assert.equal(injectedOpponent.hint, dummyCard.hint);
  assert.equal(injectedOpponent.content, dummyCard.content);
  const injectedSelf = injectClothingDirective(dummyCard, 0, 0);
  assert.deepEqual(injectedSelf.clothingEffect, { kind: 'remove_garment', target: 'self' });
  assert.equal(injectedSelf.hint, dummyCard.hint);
});

test('shouldInjectClothingDirective only allows standard Dare cards without effects; consumeScheduledRemoval completes one item', () => {
  const truthCard: CardItem = { id: 't-1', type: 'truth', level: 'gentle', content: 'Hỏi' };
  const dareCard: CardItem = { id: 'd-1', type: 'dare', level: 'intimate', content: 'Thách' };
  const fixedStripCard: CardItem = { ...dareCard, id: 'd-strip', clothingEffect: { kind: 'remove_garment', target: 'self' } };
  assert.equal(shouldInjectClothingDirective(truthCard), false);
  assert.equal(shouldInjectClothingDirective(dareCard), true);
  assert.equal(shouldInjectClothingDirective(fixedStripCard), false);

  const schedule = createDynamicClothingSchedule(dressed(), () => 0.4);
  const afterPenalty = consumeScheduledRemoval(schedule, 1);
  assert.deepEqual(afterPenalty.completedRemovals, [0, 1]);
  assert.equal(afterPenalty.lastRemovalRound, undefined);
  assert.equal(afterPenalty.items.filter((item) => item.targetPlayerIndex === 1 && item.status === 'completed').length, 1);
});

test('choosing Truth is closed when a removal is due or Tim Hồng is full', () => {
  const both = ['truth', 'dare'] as const;
  const reason = (overrides: Partial<Parameters<typeof getTruthLockReason>[0]> = {}) => getTruthLockReason({
    availableTypes: both, forceClothingDare: false, intimacyPercent: 40, ...overrides,
  });
  assert.equal(reason(), null);
  assert.match(reason({ forceClothingDare: true }) ?? '', /đến hẹn cởi đồ/);
  assert.match(reason({ intimacyPercent: 100 }) ?? '', /Tim Hồng đã đầy/);
  assert.match(reason({ availableTypes: ['dare'] }) ?? '', /Không còn lá/);
  // With no Dare left the couple must not get stuck.
  assert.equal(reason({ availableTypes: ['truth'], forceClothingDare: true, intimacyPercent: 100 }), null);
});
