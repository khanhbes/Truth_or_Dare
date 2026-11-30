import assert from 'node:assert/strict';
import test from 'node:test';
import { LOGIN_RULES, afterWrongPin, blockMessage, checkLogin, type DeviceGuard, type WindowGuard } from './loginGuard';

const T0 = Date.parse('2026-12-01T12:00:00.000Z');

/** Plays n wrong PINs from one device, one second apart. */
const wrongTimes = (n: number, start = T0, device: DeviceGuard | null = null, window: WindowGuard | null = null) => {
  let state = { device, window };
  let lockedAt: number | null = null;
  for (let index = 0; index < n; index += 1) {
    const at = start + index * 1000;
    const next = afterWrongPin(state.device, state.window, at);
    if (next.lockedNow) lockedAt = at;
    state = { device: next.device, window: next.window };
  }
  return { ...state, lockedAt };
};

test('five wrong PINs lock only that device for 15 minutes', () => {
  const four = wrongTimes(4);
  assert.equal(four.lockedAt, null);
  assert.deepEqual(checkLogin(four.device, four.window, false, T0 + 5000), { allowed: true });

  const five = wrongTimes(5);
  assert.equal(five.lockedAt, T0 + 4000);
  const blocked = checkLogin(five.device, five.window, false, T0 + 5000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.allowed === false && blocked.reason, 'device_locked');
  // Another device of the real couple is not locked by it.
  assert.deepEqual(checkLogin(null, five.window, true, T0 + 5000), { allowed: true });
  // After 15 minutes the device may try again.
  assert.deepEqual(checkLogin(five.device, five.window, false, T0 + 4000 + LOGIN_RULES.deviceLockMs + 1), { allowed: true });
});

test('many wrong PINs across devices slow the name down without locking anyone out', () => {
  // Ten different devices, one wrong PIN each.
  let window: WindowGuard | null = null;
  for (let index = 0; index < LOGIN_RULES.slowAfter; index += 1) {
    window = afterWrongPin(null, window, T0 + index * 1000).window;
  }
  const last = T0 + (LOGIN_RULES.slowAfter - 1) * 1000;
  const slowed = checkLogin(null, window, false, last + 1000);
  assert.equal(slowed.allowed, false);
  assert.equal(slowed.allowed === false && slowed.reason, 'account_slowed');
  assert.equal(slowed.allowed === false && slowed.retryAt, last + LOGIN_RULES.slowDelayMs);
  assert.deepEqual(checkLogin(null, window, false, last + LOGIN_RULES.slowDelayMs), { allowed: true });
  // A device that signed in to the account before is never slowed down.
  assert.deepEqual(checkLogin(null, window, true, last + 1000), { allowed: true });
});

test('from 30 wrong PINs in the hour the wait grows to 5 minutes, and the hour starts over', () => {
  let window: WindowGuard | null = null;
  for (let index = 0; index < LOGIN_RULES.crawlAfter; index += 1) {
    window = afterWrongPin(null, window, T0 + index * 31_000).window;
  }
  const last = window!.lastFailedAt!;
  const blocked = checkLogin(null, window, false, last + LOGIN_RULES.slowDelayMs + 1);
  assert.equal(blocked.allowed === false && blocked.retryAt, last + LOGIN_RULES.crawlDelayMs);
  const later = afterWrongPin(null, window, window!.windowStart + LOGIN_RULES.windowMs).window;
  assert.equal(later.failedCount, 1, 'a new hour counts from one');
});

test('the device count restarts after a lock', () => {
  const locked = wrongTimes(5);
  const afterLock = afterWrongPin(locked.device, locked.window, T0 + LOGIN_RULES.deviceLockMs + 10_000);
  assert.equal(afterLock.device.failedCount, 1);
  assert.equal(afterLock.lockedNow, false);
});

test('block messages say how long to wait', () => {
  assert.match(blockMessage({ allowed: false, reason: 'device_locked', retryAt: T0 + 14 * 60_000 + 1 }, T0), /15 phút/);
  assert.match(blockMessage({ allowed: false, reason: 'account_slowed', retryAt: T0 + 30_000 }, T0), /30 giây/);
  assert.match(blockMessage({ allowed: false, reason: 'account_slowed', retryAt: T0 + 5 * 60_000 }, T0), /5 phút/);
});
