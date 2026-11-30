// Synced from truth-or-dare-for-couples/src/utils/darkRoom.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
/**
 * Chế độ phòng tối, for playing in a dark bedroom. One switch, remembered on this device:
 *  - a warm veil over the whole screen: darker, with less blue light;
 *  - the smallest text one size up, faint grey text one step brighter;
 *  - sounds at half volume;
 *  - on phones (the app), the screen itself turned down, and given back afterwards.
 *
 * Shared with the app (synced to truth-or-dare-mobile/src/shared/utils): edit it here.
 */
import { useSyncExternalStore } from 'react';

export const DARK_ROOM_KEY = 'tod_couples_dark_room';
/** Sounds play at this share of their usual volume. */
export const DARK_ROOM_VOLUME = 0.5;
/** The app turns the screen down to this share of the brightness it had… */
export const DARK_ROOM_BRIGHTNESS_SCALE = 0.6;
/** …but never below this (0–1), so the table stays readable. */
export const DARK_ROOM_MIN_BRIGHTNESS = 0.05;
/** The smallest text grows to this size (px). */
export const DARK_ROOM_MIN_TEXT = 13;

type FlagStorage = Pick<Storage, 'getItem' | 'setItem'>;

const deviceStorage = (): FlagStorage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

export const readDarkRoom = (storage: FlagStorage | null = deviceStorage()): boolean => {
  try {
    return storage?.getItem(DARK_ROOM_KEY) === '1';
  } catch {
    return false;
  }
};

let current: boolean | null = null;
const listeners = new Set<() => void>();

/** Read on first use, not at load: the app installs its localStorage before the first screen. */
export const isDarkRoom = (): boolean => {
  if (current === null) current = readDarkRoom();
  return current;
};

export const setDarkRoom = (on: boolean, storage: FlagStorage | null = deviceStorage()): void => {
  if (isDarkRoom() === on) return;
  current = on;
  try {
    storage?.setItem(DARK_ROOM_KEY, on ? '1' : '0');
  } catch {
    // Not remembered; it still applies until the page or app closes.
  }
  listeners.forEach((listener) => listener());
};

export const toggleDarkRoom = (): boolean => {
  setDarkRoom(!isDarkRoom());
  return isDarkRoom();
};

export const subscribeDarkRoom = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** The switch as React state, the same on the web and in the app. */
export const useDarkRoom = (): boolean => useSyncExternalStore(subscribeDarkRoom, isDarkRoom, () => false);

/** Small print in the dark room: never under DARK_ROOM_MIN_TEXT. */
export const darkRoomTextSize = (size: number, on: boolean): number => (on ? Math.max(size, DARK_ROOM_MIN_TEXT) : size);

/** The brightness to ask for, from the one the screen has now. */
export const darkRoomBrightness = (current: number): number =>
  Math.max(DARK_ROOM_MIN_BRIGHTNESS, Math.min(1, current) * DARK_ROOM_BRIGHTNESS_SCALE);
