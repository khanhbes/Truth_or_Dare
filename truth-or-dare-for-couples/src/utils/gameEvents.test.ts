import assert from 'node:assert/strict';
import test from 'node:test';
import { MATCH_QUESTIONS } from '../data/eventQuestions';
import { EVENT_DICE, describeDiceRoll } from '../data/eventDice';
import { TABLE_RULES } from '../data/tableRules';
import {
  EVENT_KINDS,
  EVENT_MILESTONES,
  REMIX_EVENT_KINDS,
  RULE_TURNS,
  countMatches,
  countRuleTurn,
  endTableRule,
  findTableRule,
  isRuleCheckDue,
  pickTableRule,
  rollEventDice,
  startTableRule,
  createGameEvents,
  fillNames,
  finishEvent,
  getDueEvent,
  hydrateGameEvents,
  pickMatchQuestions,
} from './gameEvents';

const sequence = (...values: number[]) => {
  let index = 0;
  return () => values[index++ % values.length];
};

test('every game plans each kind of event once', () => {
  for (const random of [() => 0, () => 0.5, () => 0.999999, sequence(0.1, 0.9)]) {
    assert.deepEqual([...createGameEvents(0, random).plan].sort(), [...EVENT_KINDS].sort());
  }
});

test('the double turn never waits at 75%, and the four orders left are equally likely', () => {
  // Every way three shuffle steps can fall, in fine steps.
  const steps = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].map((value) => value + 0.05);
  const counts = new Map<string, number>();
  for (const a of steps) for (const b of steps) for (const c of steps) {
    const { plan } = createGameEvents(0, sequence(a, b, c));
    assert.notEqual(plan[2], 'double');
    counts.set(plan.join(), (counts.get(plan.join()) ?? 0) + 1);
  }
  assert.equal(counts.size, 4);
  for (const count of counts.values()) assert.ok(Math.abs(count / 1000 - 0.25) < 0.08, String(count));
});

test('an event waits at 25, 50 and 75%, once each, and never at 100%', () => {
  let state = createGameEvents(0);
  assert.equal(getDueEvent(state, 24), null);
  for (const [index, milestone] of EVENT_MILESTONES.entries()) {
    const due = getDueEvent(state, milestone + 2);
    assert.equal(due?.index, index);
    assert.equal(due?.milestone, milestone);
    assert.equal(due?.kind, state.plan[index]);
    state = finishEvent(state, due!);
    assert.equal(getDueEvent(state, milestone + 2), null);
  }
  assert.equal(getDueEvent(createGameEvents(0), 100), null);
});

test('jumping over two milestones offers only the later one', () => {
  const state = createGameEvents(0);
  const due = getDueEvent(state, 52);
  assert.equal(due?.milestone, 50);
  assert.equal(getDueEvent(finishEvent(state, due!), 60), null);
});

test('a saved game without events only plays the milestones ahead of it', () => {
  const old = hydrateGameEvents(undefined, 60);
  assert.equal(old.done, 2);
  assert.equal(getDueEvent(old, 60), null);
  assert.equal(getDueEvent(old, 76)?.milestone, 75);

  const saved = hydrateGameEvents({ plan: ['swap', 'match', 'double'], done: 1, doubleNext: true, askedIds: ['a', 2] }, 60);
  assert.deepEqual(saved, { plan: ['swap', 'match', 'double'], done: 1, doubleNext: true, askedIds: ['a'], blindfoldNext: false, activeRule: null });
  // Damaged data falls back to a playable plan.
  assert.equal(hydrateGameEvents({ plan: ['swap', 'nope', 'double'] }, 0).plan.length, 3);
  assert.equal(hydrateGameEvents({ plan: ['swap', 'match', 'double'], done: 99 }, 0).done, 3);
});

test('questions follow the milestone and are not asked twice while fresh ones are left', () => {
  const state = createGameEvents(0);
  const first = pickMatchQuestions(state, 50);
  assert.equal(first.length, 2);
  assert.ok(first.every((question) => question.milestone === 50));
  assert.notEqual(first[0].id, first[1].id);
  const again = pickMatchQuestions({ ...state, askedIds: first.map((question) => question.id) }, 50);
  assert.ok(again.every((question) => !first.some((asked) => asked.id === question.id)));
  // Everything asked already: the same questions may return instead of an empty event.
  const all = MATCH_QUESTIONS.map((question) => question.id);
  assert.equal(pickMatchQuestions({ ...state, askedIds: all }, 75).length, 2);
});

test('answers are compared question by question', () => {
  assert.equal(countMatches([0, 2], [0, 1]), 1);
  assert.equal(countMatches([1, 1], [1, 1]), 2);
  assert.equal(countMatches([0, 1], [1, 0]), 0);
});

test('every question is complete, unique and short enough for a phone button', () => {
  assert.equal(new Set(MATCH_QUESTIONS.map((question) => question.id)).size, MATCH_QUESTIONS.length);
  for (const milestone of EVENT_MILESTONES) {
    assert.ok(MATCH_QUESTIONS.filter((question) => question.milestone === milestone).length >= 6);
  }
  for (const question of MATCH_QUESTIONS) {
    assert.ok(question.text.endsWith('?'), question.id);
    assert.ok(question.text.length <= 60, question.id);
    assert.ok(question.options.length >= 3 && question.options.length <= 4, question.id);
    assert.equal(new Set(question.options).size, question.options.length, question.id);
    for (const option of question.options) assert.ok(option.length <= 32, `${question.id}: ${option}`);
  }
  assert.equal(fillNames('{p1} hay {p2}?', ['An', 'Bình']), 'An hay Bình?');
});

test('Cổ điển plans exactly the same events as before Biến tấu existed', () => {
  // The classic plan draws the same numbers in the same order, so seeded games do not change.
  for (const random of [() => 0, () => 0.5, () => 0.999999]) {
    assert.deepEqual(createGameEvents(0, random).plan, createGameEvents(0, random, 'classic').plan);
  }
  const draws = [0.73, 0.12, 0.88, 0.4];
  const plan = createGameEvents(0, sequence(...draws), 'classic').plan;
  assert.deepEqual([...plan].sort(), [...EVENT_KINDS].sort());
  assert.equal(createGameEvents(0, sequence(...draws)).plan.join(), plan.join());
});

test('Biến tấu plans two new kinds and one classic kind, double never at 75%', () => {
  const steps = [0, 0.2, 0.4, 0.6, 0.8].map((value) => value + 0.05);
  const seenNew = new Map<string, number>();
  const seenClassic = new Map<string, number>();
  for (const a of steps) for (const b of steps) for (const c of steps) for (const d of steps) {
    const { plan } = createGameEvents(0, sequence(a, b, c, d, 0.3, 0.7, 0.5), 'remix');
    const fresh = plan.filter((kind) => (REMIX_EVENT_KINDS as readonly string[]).includes(kind));
    const classic = plan.filter((kind) => (EVENT_KINDS as readonly string[]).includes(kind));
    assert.equal(fresh.length, 2, plan.join());
    assert.equal(new Set(fresh).size, 2, plan.join());
    assert.equal(classic.length, 1, plan.join());
    assert.notEqual(plan[2], 'double');
    fresh.forEach((kind) => seenNew.set(kind, (seenNew.get(kind) ?? 0) + 1));
    seenClassic.set(classic[0], (seenClassic.get(classic[0]) ?? 0) + 1);
  }
  assert.equal(seenNew.size, 3);
  assert.equal(seenClassic.size, 3);
});

test('a saved Biến tấu game keeps its plan, the blindfold and the rule in force', () => {
  const saved = hydrateGameEvents({
    plan: ['dice', 'rule', 'match'], done: 2, doubleNext: false, askedIds: ['r50-eyes'],
    blindfoldNext: true, activeRule: { id: 'r50-eyes', turnsLeft: 2 },
  }, 55);
  assert.deepEqual(saved.plan, ['dice', 'rule', 'match']);
  assert.equal(saved.blindfoldNext, true);
  assert.deepEqual(saved.activeRule, { id: 'r50-eyes', turnsLeft: 2 });
  // An unknown rule or odd numbers never block the table.
  assert.equal(hydrateGameEvents({ plan: ['dice', 'rule', 'match'], activeRule: { id: 'nope', turnsLeft: 2 } }, 0).activeRule, null);
  assert.deepEqual(hydrateGameEvents({ plan: ['dice', 'rule', 'match'], activeRule: { id: 'r25-whisper', turnsLeft: 99 } }, 0).activeRule, { id: 'r25-whisper', turnsLeft: RULE_TURNS });
  assert.deepEqual(hydrateGameEvents({ plan: ['dice', 'rule', 'match'], activeRule: { id: 'r25-whisper', turnsLeft: -4 } }, 0).activeRule, { id: 'r25-whisper', turnsLeft: 0 });
});

test('a table rule lasts its turns, then asks once whether it was kept', () => {
  const rule = pickTableRule(50, [], () => 0);
  assert.equal(rule.milestone, 50);
  let state = startTableRule(createGameEvents(50), rule);
  assert.deepEqual(state.activeRule, { id: rule.id, turnsLeft: RULE_TURNS });
  assert.ok(state.askedIds.includes(rule.id));
  for (let turn = 0; turn < RULE_TURNS; turn += 1) {
    assert.equal(isRuleCheckDue(state), false);
    state = countRuleTurn(state);
  }
  assert.equal(isRuleCheckDue(state), true);
  assert.equal(countRuleTurn(state).activeRule?.turnsLeft, 0);
  state = endTableRule(state);
  assert.equal(state.activeRule, null);
  assert.equal(isRuleCheckDue(state), false);
  // A rule already used this game comes back only when the milestone has none left.
  const used = TABLE_RULES.filter((known) => known.milestone === 75).slice(0, -1).map((known) => known.id);
  assert.equal(pickTableRule(75, used, () => 0).id, TABLE_RULES.filter((known) => known.milestone === 75).at(-1)?.id);
  assert.equal(pickTableRule(75, TABLE_RULES.map((known) => known.id), () => 0).milestone, 75);
  assert.equal(findTableRule(rule.id)?.text, rule.text);
});

test('the dice roll from the set of the milestone', () => {
  for (const set of EVENT_DICE) {
    for (const value of [0, 0.5, 0.999999]) {
      const roll = rollEventDice(set.milestone, () => value);
      assert.equal(roll.milestone, set.milestone);
      assert.ok(set.actions.includes(roll.action));
      assert.ok(set.places.includes(roll.place));
      assert.ok(set.seconds.includes(roll.seconds));
    }
  }
  assert.equal(describeDiceRoll({ action: 'Hôn nhẹ', place: 'má', seconds: 15 }), 'Hôn nhẹ má · 15 giây');
});

test('rules and dice are complete, unique and short enough for the table', () => {
  assert.equal(new Set(TABLE_RULES.map((rule) => rule.id)).size, TABLE_RULES.length);
  for (const milestone of EVENT_MILESTONES) {
    assert.ok(TABLE_RULES.filter((rule) => rule.milestone === milestone).length >= 4, String(milestone));
    const dice = EVENT_DICE.find((set) => set.milestone === milestone);
    assert.ok(dice && dice.actions.length >= 4 && dice.places.length >= 4 && dice.seconds.length >= 2, String(milestone));
    assert.ok(dice.seconds.every((seconds) => seconds >= 5 && seconds <= 60));
  }
  for (const rule of TABLE_RULES) assert.ok(rule.text.length <= 44, `${rule.id}: ${rule.text.length}`);
});
