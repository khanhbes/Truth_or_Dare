/// <reference types="@cloudflare/workers-types" />

/**
 * Couple sign-in sessions.
 *
 * The cookie used to hold the account id itself, so a session could never be
 * ended from the server and anyone who learnt the id was signed in. Now the
 * cookie holds a random token; the database keeps only its SHA-256 hash, the
 * device label and when it was last used. Ending a session (log out, "log
 * out other devices", an admin lock) marks the row as revoked.
 *
 * Old cookies (`tod_couple_id`) are still taken until LEGACY_COOKIE_ACCEPTED_UNTIL
 * and swapped for a token at once, so nobody is signed out by the change.
 */

export const SESSION_COOKIE = 'tod_couple_session';
export const LEGACY_COUPLE_COOKIE = 'tod_couple_id';
export const DEVICE_COOKIE = 'tod_device_id';
/** After this date the old id cookie no longer signs anybody in. */
export const LEGACY_COOKIE_ACCEPTED_UNTIL = Date.parse('2027-01-31T17:00:00.000Z');
export const SESSION_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;
/** A session not used for this long has ended. */
export const SESSION_IDLE_LIMIT_MS = 180 * 24 * 60 * 60 * 1000;
/** last_seen_at is written at most this often per session. */
export const SESSION_TOUCH_MS = 10 * 60 * 1000;

const encoder = new TextEncoder();

const toHex = (bytes: ArrayBuffer): string =>
  Array.from(new Uint8Array(bytes), (value) => value.toString(16).padStart(2, '0')).join('');

const base64Url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');

export const newSessionToken = (): string => base64Url(crypto.getRandomValues(new Uint8Array(32)));

export const isSessionToken = (value: string | null | undefined): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);

export const hashSessionToken = async (token: string): Promise<string> =>
  toHex(await crypto.subtle.digest('SHA-256', encoder.encode(`tod-session:${token}`)));

export const isDeviceId = (value: string | null | undefined): value is string =>
  typeof value === 'string' && /^device-[0-9a-f-]{36}$/i.test(value);

export const newDeviceId = (): string => `device-${crypto.randomUUID()}`;

export const isLegacyCoupleId = (value: string | null | undefined): value is string =>
  typeof value === 'string' && /^couple-[0-9a-f-]{36}$/i.test(value);

/** "iPhone · Safari": enough for a couple to recognise their own devices, nothing finer. */
export const describeDevice = (userAgent: string | null, client?: string | null): string => {
  if (client === 'app') return 'App';
  const ua = userAgent ?? '';
  const os = /iPhone/i.test(ua) ? 'iPhone'
    : /iPad/i.test(ua) ? 'iPad'
      : /Android/i.test(ua) ? 'Android'
        : /Windows/i.test(ua) ? 'Windows'
          : /Macintosh|Mac OS X/i.test(ua) ? 'Mac'
            : /CrOS/i.test(ua) ? 'Chromebook'
              : /Linux/i.test(ua) ? 'Linux'
                : 'Thiết bị khác';
  const browser = /EdgA?\//i.test(ua) ? 'Edge'
    : /SamsungBrowser/i.test(ua) ? 'Samsung Internet'
      : /CocCoc/i.test(ua) ? 'Cốc Cốc'
        : /Zalo/i.test(ua) ? 'Zalo'
          : /FBAN|FBAV|FB_IAB/i.test(ua) ? 'Facebook'
            : /Firefox|FxiOS/i.test(ua) ? 'Firefox'
              : /CriOS|Chrome/i.test(ua) ? 'Chrome'
                : /Safari/i.test(ua) ? 'Safari'
                  : '';
  return browser ? `${os} · ${browser}` : os;
};

const secureFlag = (request: Request): string =>
  new URL(request.url).protocol === 'https:' ? '; Secure' : '';

export const sessionCookie = (token: string, request: Request): string =>
  `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${SESSION_MAX_AGE_SECONDS}; HttpOnly${secureFlag(request)}; SameSite=Lax`;

export const clearSessionCookie = (request: Request): string =>
  `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly${secureFlag(request)}; SameSite=Lax`;

export const clearLegacyCookie = (request: Request): string =>
  `${LEGACY_COUPLE_COOKIE}=; Path=/; Max-Age=0; HttpOnly${secureFlag(request)}; SameSite=Lax`;

export const deviceCookie = (id: string, request: Request): string =>
  `${DEVICE_COOKIE}=${id}; Path=/; Max-Age=${SESSION_MAX_AGE_SECONDS}; HttpOnly${secureFlag(request)}; SameSite=Lax`;

export const readCookie = (request: Request, name: string): string | null => {
  const prefix = `${name}=`;
  for (const part of (request.headers.get('cookie') || '').split(';')) {
    const value = part.trim();
    if (value.startsWith(prefix)) {
      try {
        return decodeURIComponent(value.slice(prefix.length));
      } catch {
        return null;
      }
    }
  }
  return null;
};

/** The session token from the cookie, or from `Authorization: Bearer` (the app has no cookies). */
export const readSessionToken = (request: Request): string | null => {
  const cookie = readCookie(request, SESSION_COOKIE);
  if (isSessionToken(cookie)) return cookie;
  const header = request.headers.get('authorization');
  const bearer = header?.startsWith('Bearer ') ? header.slice(7).trim() : null;
  return isSessionToken(bearer) ? bearer : null;
};

/** The device id from its cookie or the app's header; a new one when there is none. */
export const readDeviceId = (request: Request): { id: string; isNew: boolean } => {
  const cookie = readCookie(request, DEVICE_COOKIE);
  if (isDeviceId(cookie)) return { id: cookie, isNew: false };
  const header = request.headers.get('x-tod-device');
  if (isDeviceId(header)) return { id: header, isNew: false };
  return { id: newDeviceId(), isNew: true };
};

export interface SessionAccountRow {
  session_id: string;
  session_last_seen_at: string;
  id: string;
  couple_name: string;
  pin_hash: string;
  unlocked_cards: string;
  total_cards_opened: number;
  status: string | null;
  pin_reset_required: number | null;
}

const ACCOUNT_COLUMNS = `a.id, a.couple_name, a.pin_hash, a.unlocked_cards, a.total_cards_opened,
  a.status, a.pin_reset_required`;

/** The account behind a live session token, or null. */
export const findSessionAccount = async (db: D1Database, token: string, now = Date.now()): Promise<SessionAccountRow | null> => {
  const row = await db.prepare(
    `SELECT s.id AS session_id, s.last_seen_at AS session_last_seen_at, ${ACCOUNT_COLUMNS}
       FROM couple_sessions s JOIN couple_accounts a ON a.id = s.couple_id
      WHERE s.token_hash = ? AND s.revoked_at IS NULL`,
  ).bind(await hashSessionToken(token)).first<SessionAccountRow>();
  if (!row) return null;
  if (now - Date.parse(row.session_last_seen_at) > SESSION_IDLE_LIMIT_MS) {
    await revokeSession(db, row.session_id, now);
    return null;
  }
  return row;
};

export interface CreatedSession {
  id: string;
  token: string;
}

export const createSession = async (
  db: D1Database,
  coupleId: string,
  deviceId: string | null,
  deviceLabel: string,
  now = Date.now(),
): Promise<{ session: CreatedSession; statement: D1PreparedStatement }> => {
  const token = newSessionToken();
  const id = `session-${crypto.randomUUID()}`;
  const iso = new Date(now).toISOString();
  return {
    session: { id, token },
    statement: db.prepare(
      `INSERT INTO couple_sessions (id, couple_id, token_hash, device_id, device_label, created_at, last_seen_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).bind(id, coupleId, await hashSessionToken(token), deviceId, deviceLabel.slice(0, 60), iso, iso),
  };
};

/** Writes "last used" when the stored time is older than SESSION_TOUCH_MS. */
export const touchSession = async (db: D1Database, row: SessionAccountRow, now = Date.now()): Promise<void> => {
  if (now - Date.parse(row.session_last_seen_at) < SESSION_TOUCH_MS) return;
  const iso = new Date(now).toISOString();
  await db.batch([
    db.prepare('UPDATE couple_sessions SET last_seen_at = ? WHERE id = ?').bind(iso, row.session_id),
    db.prepare('UPDATE couple_accounts SET last_seen_at = ? WHERE id = ?').bind(iso, row.id),
  ]);
};

export const revokeSession = (db: D1Database, sessionId: string, now = Date.now()) =>
  db.prepare('UPDATE couple_sessions SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL')
    .bind(new Date(now).toISOString(), sessionId).run();

/** Ends every session of the account, or every one but `keepSessionId`. */
export const revokeAccountSessions = (db: D1Database, coupleId: string, now = Date.now(), keepSessionId?: string) =>
  keepSessionId
    ? db.prepare('UPDATE couple_sessions SET revoked_at = ? WHERE couple_id = ? AND revoked_at IS NULL AND id <> ?')
      .bind(new Date(now).toISOString(), coupleId, keepSessionId)
    : db.prepare('UPDATE couple_sessions SET revoked_at = ? WHERE couple_id = ? AND revoked_at IS NULL')
      .bind(new Date(now).toISOString(), coupleId);

/**
 * Sign-ins that ended, or were not used, more than 180 days ago are deleted,
 * as the privacy page says. Runs daily from the backup worker.
 */
export const pruneSessions = (db: D1Database, now = Date.now()): D1PreparedStatement => {
  const cutoff = new Date(now - SESSION_IDLE_LIMIT_MS).toISOString();
  return db.prepare('DELETE FROM couple_sessions WHERE (revoked_at IS NOT NULL AND revoked_at < ?) OR last_seen_at < ?')
    .bind(cutoff, cutoff);
};

/** A device that has signed in to this account before is trusted (no account-wide slow-down). */
export const isTrustedDevice = async (db: D1Database, coupleId: string, deviceId: string): Promise<boolean> =>
  Boolean(await db.prepare('SELECT 1 AS ok FROM couple_sessions WHERE couple_id = ? AND device_id = ? LIMIT 1')
    .bind(coupleId, deviceId).first());
