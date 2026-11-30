/**
 * The app's sound engine, with the same calls as the web's (truth-or-dare-for-couples/src/utils/audio.ts),
 * so the table code synced from the web runs unchanged.
 *
 * The web makes its sounds live with Web Audio, which phones do not have. The app plays WAV files
 * rendered from the same sound bank (src/shared/data/soundBank.ts, by scripts/render-sounds.mjs),
 * and with the sound off, the named moments are felt through expo-haptics instead.
 * The mute and vibration switches are kept under the web's keys. No background music yet.
 */
import '@/platform/localStorage';
import * as Haptics from 'expo-haptics';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { Platform } from 'react-native';
import type { SoundName } from '@/shared/data/soundBank';
import { DARK_ROOM_VOLUME, isDarkRoom } from '@/shared/utils/darkRoom';

export type { SoundName };

const MUTE_KEY = 'tod_couples_muted';
/** The web's master volume (truth-or-dare-for-couples/src/utils/audio.ts). */
const MASTER_VOLUME = 0.4;
const HAPTICS_KEY = 'tod_couples_haptics';

const readFlag = (key: string, fallback: boolean): boolean => {
  try {
    const saved = localStorage.getItem(key);
    return saved === null ? fallback : saved === '1';
  } catch { return fallback; }
};
const writeFlag = (key: string, on: boolean) => {
  try { localStorage.setItem(key, on ? '1' : '0'); } catch { /* not remembered */ }
};

type SoundKey = SoundName | 'flip' | 'shuffle' | 'garment' | 'complete' | 'tick' | 'alarm';

/** The rendered sounds (npm run render:sounds), one file for every sound of the bank. */
const SOUND_FILES: Record<SoundKey, number> = {
  milestone: require('../../assets/sounds/milestone.wav'),
  skip: require('../../assets/sounds/skip.wav'),
  reroll: require('../../assets/sounds/reroll.wav'),
  spend: require('../../assets/sounds/spend.wav'),
  event: require('../../assets/sounds/event.wav'),
  match: require('../../assets/sounds/match.wav'),
  deck: require('../../assets/sounds/deck.wav'),
  final: require('../../assets/sounds/final.wav'),
  undo: require('../../assets/sounds/undo.wav'),
  closing: require('../../assets/sounds/closing.wav'),
  flip: require('../../assets/sounds/flip.wav'),
  shuffle: require('../../assets/sounds/shuffle.wav'),
  garment: require('../../assets/sounds/garment.wav'),
  complete: require('../../assets/sounds/complete.wav'),
  tick: require('../../assets/sounds/tick.wav'),
  alarm: require('../../assets/sounds/alarm.wav'),
};

/** How each named moment is felt when the sound is off. */
const SOUND_HAPTICS: Record<SoundName, 'light' | 'medium' | 'heavy' | 'success' | 'warning' | null> = {
  milestone: null, // The table vibrates for it itself.
  skip: 'warning',
  reroll: 'light',
  spend: 'light',
  event: 'medium',
  match: 'success',
  deck: null,
  final: null,
  undo: 'light',
  closing: null,
};

class SoundEngine {
  private isMuted = readFlag(MUTE_KEY, false);
  private hapticsOn = readFlag(HAPTICS_KEY, true);
  private isSilenced = false;
  private players = new Map<SoundKey, AudioPlayer>();
  private audioReady = false;
  private alarmTimers: ReturnType<typeof setTimeout>[] = [];

  /**
   * Gets the audio session ready so the first sound does not hold up the first draw. The phone's
   * silent switch is respected (playsInSilentMode: false), and other apps' audio keeps playing.
   */
  public warmUp() {
    if (this.audioReady) return;
    this.audioReady = true;
    void setAudioModeAsync({ playsInSilentMode: false, shouldPlayInBackground: false, interruptionMode: 'mixWithOthers' })
      .catch(() => undefined);
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    writeFlag(MUTE_KEY, this.isMuted);
    if (this.isMuted) this.stopTimerAlarm();
    else this.warmUp();
    return this.isMuted;
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  /** The app has its sound files, so the sound switch is shown. */
  public hasSound(): boolean {
    return true;
  }

  /** Quick hide: everything goes quiet at once and stays quiet until it is lifted. */
  public setSilenced(silenced: boolean) {
    this.isSilenced = silenced;
    if (silenced) this.stopTimerAlarm();
  }

  // ----- Vibration: its own switch, so a muted phone can still be felt -----

  public canVibrate(): boolean {
    return Platform.OS === 'ios' || Platform.OS === 'android';
  }

  public getHapticsOn(): boolean {
    return this.hapticsOn;
  }

  public toggleHaptics(): boolean {
    this.hapticsOn = !this.hapticsOn;
    writeFlag(HAPTICS_KEY, this.hapticsOn);
    if (this.hapticsOn) this.haptic(20);
    return this.hapticsOn;
  }

  /** The web's vibration patterns, felt as the nearest haptic. */
  public haptic(pattern: number | number[]) {
    if (Array.isArray(pattern)) this.feel(pattern.length >= 5 ? 'success' : 'heavy');
    else this.feel(pattern <= 14 ? 'light' : pattern <= 25 ? 'medium' : 'heavy');
  }

  private feel(kind: 'light' | 'medium' | 'heavy' | 'success' | 'warning') {
    if (!this.hapticsOn || this.isSilenced || !this.canVibrate()) return;
    const done = (promise: Promise<void>) => { void promise.catch(() => undefined); };
    if (kind === 'success') done(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
    else if (kind === 'warning') done(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
    else {
      done(Haptics.impactAsync(kind === 'light'
        ? Haptics.ImpactFeedbackStyle.Light
        : kind === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Heavy));
    }
  }

  /** As on the web: 0.4 of full scale, half that in the dark room. */
  private volume(): number {
    return MASTER_VOLUME * (isDarkRoom() ? DARK_ROOM_VOLUME : 1);
  }

  // ----- Short sounds -----

  private playFile(key: SoundKey): boolean {
    const source = SOUND_FILES[key];
    if (source === undefined || this.isMuted || this.isSilenced) return false;
    try {
      let player = this.players.get(key);
      if (!player) {
        player = createAudioPlayer(source);
        this.players.set(key, player);
      }
      player.volume = this.volume();
      void player.seekTo(0);
      player.play();
      return true;
    } catch {
      return false;
    }
  }

  public play(name: SoundName) {
    if (this.playFile(name)) return;
    const kind = SOUND_HAPTICS[name];
    if (kind) this.feel(kind);
  }

  public playCardFlip() { this.playFile('flip'); }
  public playShuffle() { this.playFile('shuffle'); }
  public playGarment() { this.playFile('garment'); }
  public playCompleteSound() { this.playFile('complete'); }
  public playTick() { this.playFile('tick'); }

  /** Time is up: the alarm sound, or three firm buzzes about a second apart. */
  public playTimerAlarm(durationMs: number = 3000): boolean {
    this.stopTimerAlarm();
    if (this.isSilenced) return false;
    if (this.playFile('alarm')) return true;
    if (!this.hapticsOn || !this.canVibrate()) return false;
    for (let at = 0; at < durationMs; at += 1000) {
      this.alarmTimers.push(setTimeout(() => this.feel('warning'), at));
    }
    return true;
  }

  public stopTimerAlarm() {
    this.alarmTimers.forEach(clearTimeout);
    this.alarmTimers = [];
    const alarm = this.players.get('alarm');
    if (alarm) {
      try { alarm.pause(); } catch { /* already stopped */ }
    }
  }

  // ----- Background music: not in the app yet -----

  public hasMusic(): boolean {
    return false;
  }

  public toggleBackgroundMusic(): boolean {
    return false;
  }

  public isMusicOn(): boolean {
    return false;
  }

  public setMusicHeat(heat: number) {
    void heat;
  }

  public setMusicHeld(held: boolean) {
    void held;
  }
}

export const soundEngine = new SoundEngine();
