#!/usr/bin/env node
/**
 * Renders the game's short sounds to WAV files for the app, from the sound bank the web plays
 * live (src/shared/data/soundBank.ts, synced from truth-or-dare-for-couples/src/data/soundBank.ts).
 *
 *   npm run render:sounds        writes assets/sounds/<name>.wav and assets/sounds/sounds.json
 *
 * It does, sample by sample, what the web's Web Audio code does with the same numbers: sine and
 * band-limited triangle oscillators that slide in pitch, a short linear attack and an exponential
 * fade, white noise through a band-pass filter that slides, and the paired strikes of the timer
 * alarm. The files are 16-bit mono at 22,050 Hz and at full scale; the app plays them at the
 * web's master volume (0.4, half that in the dark room).
 *
 * sounds.json records which sound bank the files came from: `npm run check:shared` reports
 * when the bank has changed since.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const APP_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BANK = join(APP_ROOT, 'src/shared/data/soundBank.ts');
const OUT = join(APP_ROOT, 'assets/sounds');
const SAMPLE_RATE = 22050;
const TAU = Math.PI * 2;

/** The same hash scripts/sync-shared.mjs uses for the synced copy of the bank. */
const hashOf = (text) => createHash('sha256').update(text.replace(/\r\n/g, '\n')).digest('hex').slice(0, 16);

const bankSource = readFileSync(BANK, 'utf8');
const { outputText } = ts.transpileModule(bankSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const bank = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);

/** A repeatable random stream, so the same bank always gives the same files. */
const randomFrom = (seedText) => {
  let seed = parseInt(hashOf(seedText).slice(0, 8), 16) >>> 0;
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** One sample of an oscillator: a sine, or a triangle drawn from its odd harmonics below Nyquist. */
const wave = (type, phase, freq) => {
  if (type !== 'triangle') return Math.sin(phase);
  let sum = 0;
  for (let n = 1, sign = 1; n * freq < SAMPLE_RATE / 2; n += 2, sign = -sign) sum += (sign * Math.sin(n * phase)) / (n * n);
  return (8 / (Math.PI * Math.PI)) * sum;
};

/** A note as utils/audio.ts plays it: setValueAtTime, linear ramp up, exponential ramp down. */
const addNote = (samples, note) => {
  const start = note.at ?? 0;
  const end = start + note.length;
  const attackEnd = start + Math.min(note.attack ?? 0.02, note.length / 2);
  let phase = 0;
  for (let i = Math.floor(start * SAMPLE_RATE); i < Math.min(samples.length, Math.ceil(end * SAMPLE_RATE)); i += 1) {
    const t = i / SAMPLE_RATE;
    const freq = note.to ? note.freq * (note.to / note.freq) ** ((t - start) / note.length) : note.freq;
    const gain = t < attackEnd
      ? 0.0001 + (note.volume - 0.0001) * ((t - start) / (attackEnd - start))
      : note.volume * (0.001 / note.volume) ** ((t - attackEnd) / (end - attackEnd));
    samples[i] += gain * wave(note.type ?? 'sine', phase, freq);
    phase += (TAU * freq) / SAMPLE_RATE;
  }
};

/** White noise through Web Audio's band-pass biquad, its centre sliding from `from` to `to`. */
const addNoise = (samples, { from, to, length, volume, q = 2 }, random) => {
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < Math.min(samples.length, Math.ceil(length * SAMPLE_RATE)); i += 1) {
    const t = i / SAMPLE_RATE;
    const w0 = (TAU * from * (to / from) ** (t / length)) / SAMPLE_RATE;
    const alpha = Math.sin(w0) / (2 * q);
    const a0 = 1 + alpha;
    const x = random() * 2 - 1;
    const y = (alpha / a0) * x - (alpha / a0) * x2 + ((2 * Math.cos(w0)) / a0) * y1 - ((1 - alpha) / a0) * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    samples[i] += volume * (0.001 / volume) ** (t / length) * y;
  }
};

/** The timer alarm: each strike rises in 12 ms and rings out exponentially, partial by partial. */
const addAlarm = (samples, alarm) => {
  bank.alarmStrikeTimes(alarm.seconds).forEach((offset, index) => {
    const detune = 2 ** (alarm.detuneCents[index % 2] / 1200);
    for (const partial of alarm.partials) {
      const freq = alarm.pitches[index % 2] * partial.ratio * detune;
      const peakAt = offset + 0.012;
      const fadeEnd = offset + alarm.strikeLength;
      let phase = 0;
      for (let i = Math.floor(offset * SAMPLE_RATE); i < Math.min(samples.length, Math.ceil((fadeEnd + 0.02) * SAMPLE_RATE)); i += 1) {
        const t = i / SAMPLE_RATE;
        const gain = t < peakAt
          ? 0.0001 * (partial.volume / 0.0001) ** ((t - offset) / 0.012)
          : t < fadeEnd ? partial.volume * (0.0001 / partial.volume) ** ((t - peakAt) / (fadeEnd - peakAt)) : 0.0001;
        samples[i] += alarm.volume * gain * wave(partial.type, phase, freq);
        phase += (TAU * freq) / SAMPLE_RATE;
      }
    }
  });
};

const toWav = (samples) => {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((sample, index) => data.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(sample * 32767))), index * 2));
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(SAMPLE_RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
};

/** Every file the app plays: the named sounds, then the ones with their own call. */
const SOUNDS = {
  ...Object.fromEntries(Object.entries(bank.SOUNDS).map(([name, notes]) => [name, { notes }])),
  flip: { notes: bank.CARD_FLIP },
  shuffle: { noise: bank.SHUFFLE },
  garment: { noise: bank.GARMENT.noise, notes: bank.GARMENT.notes },
  complete: { notes: bank.COMPLETE },
  tick: { notes: bank.TICK },
  alarm: { alarm: bank.TIMER_ALARM },
};

mkdirSync(OUT, { recursive: true });
const files = {};
let total = 0;
for (const [name, sound] of Object.entries(SOUNDS)) {
  const seconds = Math.max(
    0,
    ...(sound.notes ?? []).map((note) => (note.at ?? 0) + note.length),
    sound.noise?.length ?? 0,
    sound.alarm ? sound.alarm.seconds + 0.02 : 0,
  ) + 0.03;
  const samples = new Float64Array(Math.ceil(seconds * SAMPLE_RATE));
  if (sound.noise) addNoise(samples, sound.noise, randomFrom(name));
  for (const note of sound.notes ?? []) addNote(samples, note);
  if (sound.alarm) addAlarm(samples, sound.alarm);
  // Web Audio sums in floating point; a 16-bit file cannot go past full scale.
  const peak = samples.reduce((max, sample) => Math.max(max, Math.abs(sample)), 0);
  const scale = peak > 0.98 ? 0.98 / peak : 1;
  if (scale < 1) samples.forEach((sample, index) => { samples[index] = sample * scale; });
  const wav = toWav(samples);
  writeFileSync(join(OUT, `${name}.wav`), wav);
  total += wav.length;
  files[name] = { seconds: Math.round(seconds * 100) / 100, bytes: wav.length, peak: Math.round(peak * 1000) / 1000, ...(scale < 1 ? { scaledTo: 0.98 } : {}) };
  console.log(`${name.padEnd(10)} ${seconds.toFixed(2)} s  peak ${peak.toFixed(3)}${scale < 1 ? ' (scaled to 0.98)' : ''}  ${(wav.length / 1024).toFixed(0)} KB`);
}
writeFileSync(join(OUT, 'sounds.json'), `${JSON.stringify({ bank: hashOf(bankSource), sampleRate: SAMPLE_RATE, files }, null, 2)}\n`);
console.log(`${Object.keys(files).length} sounds, ${(total / 1024).toFixed(0)} KB in assets/sounds`);
