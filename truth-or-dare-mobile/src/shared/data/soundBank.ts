// Synced from truth-or-dare-for-couples/src/data/soundBank.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
/**
 * Every short sound of the game, as numbers. The web plays them live with Web Audio
 * (utils/audio.ts); the app plays WAV files rendered from the same numbers
 * (truth-or-dare-mobile/scripts/render-sounds.mjs). Change a sound here and both follow.
 * The background score stays in utils/audio.ts: only the web plays it.
 */

/** One note of a sound: pitch in Hz, start and length in seconds. */
export interface Note {
  freq: number;
  /** Slides to this pitch. */
  to?: number;
  at?: number;
  length: number;
  volume: number;
  type?: 'sine' | 'triangle';
  /** Seconds to reach full volume (0.02 when not given, at most half the note). */
  attack?: number;
}

/** A breath of white noise through a band-pass filter that slides from one pitch to another. */
export interface NoiseSweep {
  from: number;
  to: number;
  length: number;
  volume: number;
  q?: number;
}

/** Every event has its own voice, so a couple can follow the game without looking. */
export const SOUNDS = {
  milestone: [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568].map((freq, index): Note => ({
    freq, at: index * 0.07, length: index === 5 ? 1.3 : 0.7, volume: 0.16, type: 'triangle',
  })),
  skip: [
    { freq: 493.88, to: 466.16, length: 0.16, volume: 0.1 },
    { freq: 369.99, to: 349.23, at: 0.11, length: 0.28, volume: 0.1 },
  ],
  reroll: [
    { freq: 329.63, to: 440, length: 0.1, volume: 0.1, type: 'triangle' },
    { freq: 440, to: 587.33, at: 0.09, length: 0.1, volume: 0.1, type: 'triangle' },
    { freq: 587.33, to: 783.99, at: 0.18, length: 0.22, volume: 0.1, type: 'triangle' },
  ],
  spend: [
    { freq: 1174.66, length: 0.12, volume: 0.1, type: 'triangle' },
    { freq: 1567.98, at: 0.08, length: 0.3, volume: 0.11, type: 'triangle' },
  ],
  event: [
    { freq: 440, length: 1.1, volume: 0.11, attack: 0.05 },
    { freq: 659.25, at: 0.16, length: 1.2, volume: 0.1, attack: 0.05 },
    { freq: 987.77, at: 0.32, length: 1.6, volume: 0.09, attack: 0.05 },
  ],
  match: [
    { freq: 783.99, length: 0.5, volume: 0.13, type: 'triangle' },
    { freq: 987.77, length: 0.5, volume: 0.11, type: 'triangle' },
    { freq: 1318.5, at: 0.14, length: 0.8, volume: 0.11, type: 'triangle' },
  ],
  deck: [220, 277.18, 329.63, 415.3, 554.37].map((freq, index): Note => ({
    freq, at: index * 0.1, length: 2.4, volume: 0.1, type: index < 2 ? 'triangle' : 'sine', attack: 0.22,
  })),
  final: [
    { freq: 110, length: 3.4, volume: 0.2, type: 'triangle', attack: 0.08 },
    ...[220, 329.63, 415.3, 554.37].map((freq, index): Note => ({ freq, at: 0.1 + index * 0.12, length: 3, volume: 0.1, attack: 0.12 })),
    ...[1108.7, 1318.5, 1661.2].map((freq, index): Note => ({ freq, at: 0.75 + index * 0.16, length: 1.6, volume: 0.07, type: 'triangle' })),
  ],
  undo: [{ freq: 880, to: 440, length: 0.22, volume: 0.12 }],
  closing: [
    { freq: 329.63, length: 2.2, volume: 0.1, attack: 0.3 },
    { freq: 415.3, at: 0.35, length: 2.2, volume: 0.09, attack: 0.3 },
    { freq: 493.88, at: 0.7, length: 2.6, volume: 0.08, attack: 0.3 },
  ],
} satisfies Record<string, Note[]>;

export type SoundName = keyof typeof SOUNDS;

/** A card turns over: a chime that rises an octave. */
export const CARD_FLIP: readonly Note[] = [{ freq: 440, to: 880, length: 0.35, volume: 0.2, attack: 0.03 }];

/** The deck is shuffled: a soft noise sweep. */
export const SHUFFLE: NoiseSweep = { from: 1200, to: 1100, length: 0.25, volume: 0.12 };

/** Fabric sliding off: a falling breath and a warm low note. */
export const GARMENT: { readonly noise: NoiseSweep; readonly notes: readonly Note[] } = {
  noise: { from: 2600, to: 420, length: 0.5, volume: 0.11, q: 1.1 },
  notes: [
    { freq: 246.94, to: 220, at: 0.12, length: 0.9, volume: 0.12, attack: 0.08 },
    { freq: 329.63, at: 0.26, length: 0.9, volume: 0.07, attack: 0.1 },
  ],
};

/** A card done: C5, E5, G5, C6 like a harp. */
export const COMPLETE: readonly Note[] = [523.25, 659.25, 783.99, 1046.5].map((freq, index): Note => ({
  freq, at: index * 0.06, length: 0.6, volume: 0.2, type: 'triangle',
}));

/** One of the last seconds of a timer. */
export const TICK: readonly Note[] = [{ freq: 800, length: 0.05, volume: 0.08, attack: 0.002 }];

/** Time is up: a bell struck in pairs, "reng-reng ... reng-reng". */
export const TIMER_ALARM = {
  /** Loudness of the whole alarm. */
  volume: 0.72,
  /** How long the app's recorded alarm lasts; the web can ring for 0.8 to 5 seconds. */
  seconds: 3,
  /** Seconds between the two strikes of a pair, and from one pair to the next. */
  pairSpacing: 0.2,
  pairInterval: 0.74,
  /** How long one strike rings. */
  strikeLength: 0.48,
  /** Strikes alternate between these two pitches (Hz), detuned this many cents apart. */
  pitches: [1174.66, 1318.51],
  detuneCents: [-4, 4],
  /** The partials of one strike: multiple of the pitch, loudness, wave. */
  partials: [
    { ratio: 1, volume: 0.25, type: 'triangle' },
    { ratio: 2.01, volume: 0.1, type: 'sine' },
    { ratio: 3.04, volume: 0.045, type: 'sine' },
  ],
} as const;

/** When each strike of an alarm `durationSeconds` long starts, in seconds from its beginning. */
export const alarmStrikeTimes = (durationSeconds: number): number[] => {
  const { pairSpacing, pairInterval, strikeLength } = TIMER_ALARM;
  const times: number[] = [];
  for (let pairStart = 0; pairStart < durationSeconds - strikeLength; pairStart += pairInterval) {
    times.push(pairStart);
    if (pairStart + pairSpacing < durationSeconds - strikeLength / 2) times.push(pairStart + pairSpacing);
  }
  return times;
};
