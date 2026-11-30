import assert from 'node:assert/strict';
import test from 'node:test';
import { CARD_FLIP, COMPLETE, GARMENT, SHUFFLE, SOUNDS, TICK, TIMER_ALARM, alarmStrikeTimes, type Note } from './soundBank';

const everyNote: Array<[string, Note]> = [
  ...Object.entries(SOUNDS).flatMap(([name, notes]) => notes.map((note): [string, Note] => [name, note])),
  ...[CARD_FLIP, COMPLETE, TICK, GARMENT.notes].flatMap((notes) => notes.map((note): [string, Note] => ['call', note])),
];

test('every note can be heard and stays soft', () => {
  for (const [name, note] of everyNote) {
    assert.ok(note.length > 0 && note.length <= 4, `${name}: length ${note.length}`);
    assert.ok(note.volume > 0 && note.volume <= 0.25, `${name}: volume ${note.volume}`);
    assert.ok(note.freq >= 40 && note.freq <= 4000, `${name}: pitch ${note.freq}`);
    if (note.to !== undefined) assert.ok(note.to >= 40 && note.to <= 4000, `${name}: slides to ${note.to}`);
    assert.ok((note.at ?? 0) >= 0, `${name}: starts at ${note.at}`);
  }
});

test('the noise sweeps fade out from a soft start', () => {
  for (const sweep of [SHUFFLE, GARMENT.noise]) {
    assert.ok(sweep.volume > 0 && sweep.volume <= 0.25);
    assert.ok(sweep.from > 0 && sweep.to > 0 && sweep.length > 0);
  }
});

test('the alarm rings four pairs in three seconds, as before the sound bank', () => {
  const times = alarmStrikeTimes(TIMER_ALARM.seconds).map((time) => Math.round(time * 100) / 100);
  assert.deepEqual(times, [0, 0.2, 0.74, 0.94, 1.48, 1.68, 2.22, 2.42]);
  // The shortest alarm still rings one pair; no strike starts in the last half strike.
  assert.deepEqual(alarmStrikeTimes(0.8).map((time) => Math.round(time * 100) / 100), [0, 0.2]);
  for (const time of alarmStrikeTimes(5)) assert.ok(time + TIMER_ALARM.strikeLength / 2 < 5);
});
