import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DARK_ROOM_KEY,
  DARK_ROOM_MIN_BRIGHTNESS,
  darkRoomBrightness,
  darkRoomTextSize,
  isDarkRoom,
  readDarkRoom,
  setDarkRoom,
  subscribeDarkRoom,
} from './darkRoom';

const memoryStorage = () => {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => { items.set(key, value); },
    items,
  };
};

test('off by default; the switch is remembered and heard by subscribers once per change', () => {
  const storage = memoryStorage();
  assert.equal(readDarkRoom(storage), false);
  assert.equal(isDarkRoom(), false);
  let calls = 0;
  const stop = subscribeDarkRoom(() => { calls += 1; });
  setDarkRoom(true, storage);
  assert.equal(isDarkRoom(), true);
  assert.equal(storage.items.get(DARK_ROOM_KEY), '1');
  assert.equal(readDarkRoom(storage), true);
  setDarkRoom(true, storage);
  assert.equal(calls, 1);
  setDarkRoom(false, storage);
  assert.equal(calls, 2);
  assert.equal(storage.items.get(DARK_ROOM_KEY), '0');
  stop();
  setDarkRoom(true, storage);
  assert.equal(calls, 2);
  setDarkRoom(false, storage);
});

test('broken storage never throws', () => {
  const broken = {
    getItem: () => { throw new Error('blocked'); },
    setItem: () => { throw new Error('blocked'); },
  };
  assert.equal(readDarkRoom(broken), false);
  assert.doesNotThrow(() => setDarkRoom(true, broken));
  setDarkRoom(false, broken);
});

test('small print grows only in the dark room; the screen dims but stays readable', () => {
  assert.equal(darkRoomTextSize(11, false), 11);
  assert.equal(darkRoomTextSize(11, true), 13);
  assert.equal(darkRoomTextSize(16, true), 16);
  assert.equal(darkRoomBrightness(1), 0.6);
  assert.equal(darkRoomBrightness(0.5), 0.3);
  assert.equal(darkRoomBrightness(0.02), DARK_ROOM_MIN_BRIGHTNESS);
});
