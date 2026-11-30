/// <reference types="@cloudflare/workers-types" />

import { coupleNameKey } from './coupleName';

/**
 * Protection against PIN guessing that never locks the real couple out.
 *
 * - Per device: 5 wrong PINs lock only that device for 15 minutes.
 * - Per name, all devices together, in a one-hour window: from 10 wrong PINs
 *   every new try waits 30 s after the last wrong one, from 30 it waits 5 min.
 *   A device that has signed in to the account before skips this wait.
 *
 * Unknown names are counted the same way, so the answers do not tell whether
 * a name exists. Counters are kept under the name key (see coupleName.ts), so
 * "Cặp Thử" and "CẶP THỬ" share one count.
 */

export const LOGIN_RULES = {
  deviceMaxFailures: 5,
  deviceLockMs: 15 * 60 * 1000,
  windowMs: 60 * 60 * 1000,
  slowAfter: 10,
  slowDelayMs: 30 * 1000,
  crawlAfter: 30,
  crawlDelayMs: 5 * 60 * 1000,
} as const;

export interface DeviceGuard {
  failedCount: number;
  lockedUntil: number | null;
}

export interface WindowGuard {
  windowStart: number;
  failedCount: number;
  lastFailedAt: number | null;
}

export type LoginBlock =
  | { allowed: true }
  | { allowed: false; reason: 'device_locked' | 'account_slowed'; retryAt: number };

export const checkLogin = (
  device: DeviceGuard | null,
  window: WindowGuard | null,
  trusted: boolean,
  now: number,
): LoginBlock => {
  if (device?.lockedUntil && device.lockedUntil > now) {
    return { allowed: false, reason: 'device_locked', retryAt: device.lockedUntil };
  }
  if (!trusted && window && window.lastFailedAt !== null && now - window.windowStart < LOGIN_RULES.windowMs) {
    const delay = window.failedCount >= LOGIN_RULES.crawlAfter ? LOGIN_RULES.crawlDelayMs
      : window.failedCount >= LOGIN_RULES.slowAfter ? LOGIN_RULES.slowDelayMs
        : 0;
    if (delay > 0 && now < window.lastFailedAt + delay) {
      return { allowed: false, reason: 'account_slowed', retryAt: window.lastFailedAt + delay };
    }
  }
  return { allowed: true };
};

/** Counters after a wrong PIN; `lockedNow` when this try locked the device. */
export const afterWrongPin = (
  device: DeviceGuard | null,
  window: WindowGuard | null,
  now: number,
): { device: DeviceGuard; window: WindowGuard; lockedNow: boolean } => {
  const failed = (device?.lockedUntil && device.lockedUntil > now ? 0 : device?.failedCount ?? 0) + 1;
  const lockedNow = failed >= LOGIN_RULES.deviceMaxFailures;
  const freshWindow = !window || now - window.windowStart >= LOGIN_RULES.windowMs;
  return {
    device: lockedNow ? { failedCount: 0, lockedUntil: now + LOGIN_RULES.deviceLockMs } : { failedCount: failed, lockedUntil: null },
    window: freshWindow
      ? { windowStart: now, failedCount: 1, lastFailedAt: now }
      : { windowStart: window.windowStart, failedCount: window.failedCount + 1, lastFailedAt: now },
    lockedNow,
  };
};

export const blockMessage = (block: Extract<LoginBlock, { allowed: false }>, now: number): string => {
  const seconds = Math.max(1, Math.ceil((block.retryAt - now) / 1000));
  if (block.reason === 'device_locked') {
    const minutes = Math.max(1, Math.ceil(seconds / 60));
    return `Máy này đã nhập sai mã PIN 5 lần. Hãy thử lại sau ${minutes} phút.`;
  }
  return seconds >= 60
    ? `Có nhiều lần nhập sai mã PIN cho tên này. Hãy thử lại sau ${Math.ceil(seconds / 60)} phút.`
    : `Có nhiều lần nhập sai mã PIN cho tên này. Hãy thử lại sau ${seconds} giây.`;
};

const time = (value: string | null | undefined): number | null => {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export const readGuards = async (
  db: D1Database,
  coupleName: string,
  deviceId: string,
): Promise<{ device: DeviceGuard | null; window: WindowGuard | null }> => {
  const [device, window] = await Promise.all([
    db.prepare('SELECT failed_count, locked_until FROM couple_login_devices WHERE couple_name = ? AND device_id = ?')
      .bind(coupleNameKey(coupleName), deviceId).first<{ failed_count: number; locked_until: string | null }>(),
    db.prepare('SELECT window_start, failed_count, last_failed_at FROM couple_login_windows WHERE couple_name = ?')
      .bind(coupleNameKey(coupleName)).first<{ window_start: string; failed_count: number; last_failed_at: string | null }>(),
  ]);
  return {
    device: device ? { failedCount: Number(device.failed_count) || 0, lockedUntil: time(device.locked_until) } : null,
    window: window ? {
      windowStart: time(window.window_start) ?? 0,
      failedCount: Number(window.failed_count) || 0,
      lastFailedAt: time(window.last_failed_at),
    } : null,
  };
};

export const writeGuards = (
  db: D1Database,
  coupleName: string,
  deviceId: string,
  next: { device: DeviceGuard; window: WindowGuard },
  now: number,
): D1PreparedStatement[] => {
  const iso = new Date(now).toISOString();
  const toIso = (value: number | null) => (value === null ? null : new Date(value).toISOString());
  const key = coupleNameKey(coupleName);
  return [
    db.prepare(
      `INSERT INTO couple_login_devices (couple_name, device_id, failed_count, locked_until, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(couple_name, device_id) DO UPDATE SET
         failed_count = excluded.failed_count, locked_until = excluded.locked_until, updated_at = excluded.updated_at`,
    ).bind(key, deviceId, next.device.failedCount, toIso(next.device.lockedUntil), iso),
    db.prepare(
      `INSERT INTO couple_login_windows (couple_name, window_start, failed_count, last_failed_at, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(couple_name) DO UPDATE SET
         window_start = excluded.window_start, failed_count = excluded.failed_count,
         last_failed_at = excluded.last_failed_at, updated_at = excluded.updated_at`,
    ).bind(key, toIso(next.window.windowStart), next.window.failedCount, toIso(next.window.lastFailedAt), iso),
  ];
};

/** A right PIN clears this device's count; the hourly count stays until it runs out. */
export const clearDeviceGuard = (db: D1Database, coupleName: string, deviceId: string): D1PreparedStatement =>
  db.prepare('DELETE FROM couple_login_devices WHERE couple_name = ? AND device_id = ?').bind(coupleNameKey(coupleName), deviceId);

/**
 * Every login count of a name: the per-device locks, the hourly window and the
 * table older versions used. Matches the name key and the name as typed.
 */
export const clearNameGuards = (db: D1Database, coupleName: string): D1PreparedStatement[] =>
  ['couple_login_devices', 'couple_login_windows', 'couple_login_attempts'].map((table) =>
    db.prepare(`DELETE FROM ${table} WHERE couple_name IN (?, ?)`).bind(coupleName, coupleNameKey(coupleName)));

/** Old rows of unknown names and quiet windows are dropped now and then. */
export const pruneGuards = (db: D1Database, now: number): D1PreparedStatement[] => {
  const dayAgo = new Date(now - 24 * 60 * 60 * 1000).toISOString();
  return [
    db.prepare('DELETE FROM couple_login_devices WHERE updated_at < ? AND (locked_until IS NULL OR locked_until < ?)').bind(dayAgo, dayAgo),
    db.prepare('DELETE FROM couple_login_windows WHERE updated_at < ?').bind(dayAgo),
    db.prepare('DELETE FROM rate_limits WHERE updated_at < ?').bind(dayAgo),
  ];
};

/**
 * A fixed window counter in `rate_limits`. Returns false when the bucket is
 * full; otherwise counts this call.
 */
export const takeRateLimit = async (
  db: D1Database,
  bucket: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): Promise<boolean> => {
  const row = await db.prepare('SELECT window_start, count FROM rate_limits WHERE bucket = ?')
    .bind(bucket).first<{ window_start: string; count: number }>();
  const iso = new Date(now).toISOString();
  const start = row ? Date.parse(row.window_start) : NaN;
  if (!row || !Number.isFinite(start) || now - start >= windowMs) {
    await db.prepare(
      `INSERT INTO rate_limits (bucket, window_start, count, updated_at) VALUES (?, ?, 1, ?)
       ON CONFLICT(bucket) DO UPDATE SET window_start = excluded.window_start, count = 1, updated_at = excluded.updated_at`,
    ).bind(bucket, iso, iso).run();
    return true;
  }
  if (Number(row.count) >= limit) return false;
  await db.prepare('UPDATE rate_limits SET count = count + 1, updated_at = ? WHERE bucket = ?').bind(iso, bucket).run();
  return true;
};
