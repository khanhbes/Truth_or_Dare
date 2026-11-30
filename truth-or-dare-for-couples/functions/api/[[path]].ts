import type { CardItem } from '../../src/types';
import { strToU8, zipSync } from 'fflate';
import { isRecord, isStoredCard } from '../../src/utils/cardSchema';
import { validateAccountCatalogInput } from '../../src/utils/accountCatalog';
import { authenticateAdmin } from '../_shared/auth';
import {
  CATALOG_SCHEMA_VERSION,
  commitMutation,
  deleteCatalogCard,
  getCatalogMeta,
  readCatalog,
  restoreRevision,
  seedCatalog,
  upsertCard,
  upsertConfig,
  validateRecoveryBundle,
} from '../_shared/catalog';
import { createCatalogBackup } from '../_shared/backup';
import { errorResponse, jsonResponse, readJson, sha256Hex } from '../_shared/http';
import { hashPin, isLegacyEmptyPinHash, verifyPin } from '../_shared/pin';
import type { AppPagesFunction, AssetRow } from '../_shared/types';
import { bumpAccountStat, ensureCoupleSchema, findAccountByName } from '../_shared/coupleSchema';
import { coupleNameKey, normalizeCoupleName } from '../_shared/coupleName';
import {
  LEGACY_COOKIE_ACCEPTED_UNTIL,
  LEGACY_COUPLE_COOKIE,
  clearLegacyCookie,
  clearSessionCookie,
  createSession,
  describeDevice,
  deviceCookie,
  findSessionAccount,
  isLegacyCoupleId,
  isTrustedDevice,
  readCookie,
  readDeviceId,
  readSessionToken,
  revokeAccountSessions,
  revokeSession,
  sessionCookie,
  touchSession,
} from '../_shared/sessions';
import {
  afterWrongPin,
  blockMessage,
  checkLogin,
  clearDeviceGuard,
  clearNameGuards,
  pruneGuards,
  readGuards,
  takeRateLimit,
  writeGuards,
} from '../_shared/loginGuard';
import { deleteCoupleAccount } from '../_shared/accountDeletion';
import {
  type AccountSort,
  auditStatement,
  generateTemporaryPin,
  listAccounts,
  listAudit,
  readAccountDetail,
  readAccountSummary,
} from '../_shared/adminAccounts';
import { buildPlayReportStatements, readMetricsOverview } from '../_shared/metrics';
import { parsePlayReport } from '../../src/utils/playMetrics';
import {
  applyPlayHistorySync,
  carriesPlayHistory,
  readStoredPlayHistory,
  storedPlayHistoryValues,
} from '../_shared/playHistoryStore';

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const PLAYER_COOKIE = 'tod_player_id';
const PLAYER_ONLINE_WINDOW_MS = 2 * 60 * 1000;

const pathParts = (request: Request): string[] =>
  new URL(request.url).pathname.split('/').filter(Boolean).slice(1);

const validPlayerId = (value: string | null): value is string =>
  Boolean(value && /^player-[0-9a-f-]{36}$/i.test(value));

const playerCookie = (id: string, request: Request): string => {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${PLAYER_COOKIE}=${encodeURIComponent(id)}; Path=/; Max-Age=31536000; HttpOnly${secure}; SameSite=Lax`;
};

const normalizeDisplayName = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const normalized = value.replace(/\s+/g, ' ').trim();
  return normalized.length >= 1 && normalized.length <= 40 ? normalized : null;
};

const handlePlayer = async (
  request: Request,
  env: Parameters<AppPagesFunction>[0]['env'],
  parts: string[],
): Promise<Response> => {
  const now = new Date().toISOString();
  const cookieId = readCookie(request, PLAYER_COOKIE);
  const id = validPlayerId(cookieId) ? cookieId : null;
  if (parts[1] === 'session' && request.method === 'GET') {
    if (!id) return jsonResponse({ loggedIn: false }, { headers: { 'cache-control': 'no-store' } });
    const player = await env.DB.prepare(
      'SELECT display_name, is_active FROM player_presence WHERE id = ?',
    ).bind(id).first<{ display_name: string; is_active: number }>();
    return jsonResponse({
      loggedIn: Boolean(player?.is_active),
      displayName: player?.is_active ? player.display_name : undefined,
    }, { headers: { 'cache-control': 'no-store' } });
  }
  if (parts[1] === 'login' && request.method === 'POST') {
    const body = await readJson(request, 4_000);
    const displayName = isRecord(body) ? normalizeDisplayName(body.displayName) : null;
    if (!displayName) return errorResponse(400, 'INVALID_PLAYER_NAME', 'Tên hiển thị phải có từ 1 đến 40 ký tự.');
    const playerId = id || `player-${crypto.randomUUID()}`;
    await env.DB.prepare(
      `INSERT INTO player_presence (id, display_name, first_seen_at, last_seen_at, login_count, is_active)
       VALUES (?, ?, ?, ?, 1, 1)
       ON CONFLICT(id) DO UPDATE SET
         display_name = excluded.display_name,
         last_seen_at = excluded.last_seen_at,
         login_count = player_presence.login_count + 1,
         is_active = 1`,
    ).bind(playerId, displayName, now, now).run();
    return jsonResponse({ loggedIn: true, displayName }, {
      headers: { 'set-cookie': playerCookie(playerId, request), 'cache-control': 'no-store' },
    });
  }
  if (parts[1] === 'heartbeat' && request.method === 'POST') {
    if (!id) return errorResponse(401, 'PLAYER_SESSION_REQUIRED', 'Phiên người chơi không còn hiệu lực.');
    const result = await env.DB.prepare(
      'UPDATE player_presence SET last_seen_at = ? WHERE id = ? AND is_active = 1',
    ).bind(now, id).run();
    return result.meta.changes
      ? jsonResponse({ active: true }, { headers: { 'cache-control': 'no-store' } })
      : errorResponse(401, 'PLAYER_SESSION_REQUIRED', 'Phiên người chơi không còn hiệu lực.');
  }
  if (parts[1] === 'logout' && request.method === 'POST') {
    if (id) await env.DB.prepare(
      'UPDATE player_presence SET is_active = 0, last_seen_at = ? WHERE id = ?',
    ).bind(now, id).run();
    return jsonResponse({ loggedIn: false }, { headers: { 'cache-control': 'no-store' } });
  }
  return errorResponse(404, 'PLAYER_ROUTE_NOT_FOUND', 'Không tìm thấy API người chơi.');
};

const PIN_PATTERN = /^\d{4,8}$/;
const MAX_COUPLE_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_COUPLE_ASSETS = 300;
const REGISTER_LIMIT_PER_HOUR = 5;
const NO_STORE = { 'cache-control': 'no-store' } as const;
const LOCKED_NO_PIN_MESSAGE = 'Tài khoản này được tạo khi chưa bắt buộc mã PIN nên đã bị khóa để bảo vệ dữ liệu. Hãy tạo tài khoản mới có mã PIN.';
const ACCOUNT_LOCKED_MESSAGE = 'Tài khoản này đang tạm khóa. Hãy liên hệ người quản lý trò chơi.';
const INVALID_PIN_MESSAGE = 'Mã PIN phải gồm 4 đến 8 chữ số.';
const INVALID_CREDENTIALS_MESSAGE = 'Tên tài khoản hoặc mã PIN không đúng.';
const WRONG_PIN_MESSAGE = 'Mã PIN không đúng.';
const SESSION_REQUIRED_MESSAGE = 'Cần đăng nhập tài khoản cặp đôi.';

/** A valid PIN is 4–8 digits; an empty PIN is never accepted. */
const normalizePin = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const pin = value.trim();
  return PIN_PATTERN.test(pin) ? pin : null;
};

interface CoupleAuthRow {
  id: string;
  couple_name: string;
  pin_hash: string;
  unlocked_cards: string;
  total_cards_opened: number;
  status: string | null;
  pin_reset_required: number | null;
}

const ACCOUNT_AUTH_COLUMNS = 'id, couple_name, pin_hash, unlocked_cards, total_cards_opened, status, pin_reset_required';

const parseUnlockedCards = (json: string): string[] => {
  try {
    const value: unknown = JSON.parse(json);
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && item.length > 0) : [];
  } catch {
    return [];
  }
};

const isLockedAccount = (account: Pick<CoupleAuthRow, 'status'>): boolean => account.status === 'locked';

const sessionPayload = (
  account: Pick<CoupleAuthRow, 'id' | 'couple_name' | 'pin_reset_required'>,
  unlockedCardIds: string[],
) => ({
  loggedIn: true,
  coupleId: account.id,
  coupleName: account.couple_name,
  unlockedCardIds,
  totalCardsOpened: unlockedCardIds.length,
  mustChangePin: account.pin_reset_required === 1,
});

/** The app has no cookie jar: it gets the token in the body and sends it back as a bearer token. */
const isAppClient = (request: Request): boolean => request.headers.get('x-tod-client') === 'app';

/** Adds Set-Cookie headers to a response built elsewhere. */
const withCookies = (response: Response, cookies: readonly string[]): Response => {
  if (cookies.length === 0) return response;
  const headers = new Headers(response.headers);
  for (const cookie of cookies) headers.append('set-cookie', cookie);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
};

interface CoupleContext {
  account: CoupleAuthRow | null;
  sessionId: string | null;
  /** Cookies to send back whatever the route answers (a swapped legacy cookie, a cleared stale one). */
  cookies: string[];
  device: { id: string; isNew: boolean };
}

/**
 * Who is signed in: a live session token, or — until the cut-off — an old id
 * cookie, which is swapped for a token on the spot.
 */
const resolveCouple = async (
  request: Request,
  env: Parameters<AppPagesFunction>[0]['env'],
  now: number,
): Promise<CoupleContext> => {
  const device = readDeviceId(request);
  const cookies: string[] = [];
  const token = readSessionToken(request);
  if (token) {
    const row = await findSessionAccount(env.DB, token, now);
    if (row && !isLockedAccount(row) && !(await isLegacyEmptyPinHash(row.pin_hash))) {
      await touchSession(env.DB, row, now);
      return { account: row, sessionId: row.session_id, cookies, device };
    }
    if (row) await revokeSession(env.DB, row.session_id, now);
    cookies.push(clearSessionCookie(request));
  }
  const legacyId = readCookie(request, LEGACY_COUPLE_COOKIE);
  if (legacyId !== null) {
    cookies.push(clearLegacyCookie(request));
    if (!token && isLegacyCoupleId(legacyId) && now < LEGACY_COOKIE_ACCEPTED_UNTIL) {
      const account = await env.DB.prepare(`SELECT ${ACCOUNT_AUTH_COLUMNS} FROM couple_accounts WHERE id = ?`)
        .bind(legacyId).first<CoupleAuthRow>();
      if (account && !isLockedAccount(account) && !(await isLegacyEmptyPinHash(account.pin_hash))) {
        const created = await createSession(env.DB, account.id, device.id, describeDevice(request.headers.get('user-agent'), request.headers.get('x-tod-client')), now);
        await env.DB.batch([
          created.statement,
          env.DB.prepare('UPDATE couple_accounts SET last_seen_at = ? WHERE id = ?').bind(new Date(now).toISOString(), account.id),
        ]);
        cookies.push(sessionCookie(created.session.token, request));
        if (device.isNew) cookies.push(deviceCookie(device.id, request));
        return { account, sessionId: created.session.id, cookies, device };
      }
    }
  }
  return { account: null, sessionId: null, cookies, device };
};

const readCoupleCatalog = async (
  env: Parameters<AppPagesFunction>[0]['env'],
  coupleId: string,
) => {
  const row = await env.DB.prepare(
    'SELECT json, revision, updated_at FROM couple_catalogs WHERE couple_id = ?',
  ).bind(coupleId).first<{ json: string; revision: number; updated_at: string }>();
  if (!row) return { revision: 0, customCards: [], hiddenCardIds: [] };
  let stored: unknown = null;
  try { stored = JSON.parse(row.json); } catch { stored = null; }
  const parsed = validateAccountCatalogInput(stored);
  return parsed.ok && parsed.value
    ? { revision: row.revision, updatedAt: row.updated_at, ...parsed.value }
    : { revision: row.revision, updatedAt: row.updated_at, customCards: [], hiddenCardIds: [] };
};

const writeCoupleCatalog = (
  env: Parameters<AppPagesFunction>[0]['env'],
  coupleId: string,
  value: unknown,
  nextRevision: number,
  now: string,
  expectedRevision: number,
) => env.DB.prepare(
  `INSERT INTO couple_catalogs (couple_id, json, revision, updated_at) VALUES (?, ?, ?, ?)
   ON CONFLICT(couple_id) DO UPDATE SET json = excluded.json, revision = excluded.revision, updated_at = excluded.updated_at
   WHERE couple_catalogs.revision = ?`,
).bind(coupleId, JSON.stringify(value), nextRevision, now, expectedRevision);

/**
 * Checks a PIN for a known account with the same per-device and per-name
 * protection as login. Returns an error response, or null when the PIN is right.
 */
const checkAccountPin = async (
  env: Parameters<AppPagesFunction>[0]['env'],
  account: CoupleAuthRow,
  pin: string,
  deviceId: string,
  now: number,
): Promise<Response | null> => {
  const guards = await readGuards(env.DB, account.couple_name, deviceId);
  const trusted = await isTrustedDevice(env.DB, account.id, deviceId);
  const block = checkLogin(guards.device, guards.window, trusted, now);
  if (block.allowed === false) {
    return errorResponse(429, 'TOO_MANY_ATTEMPTS', blockMessage(block, now), { retryAfterSeconds: Math.ceil((block.retryAt - now) / 1000) });
  }
  const verification = await verifyPin(pin, account.pin_hash);
  if (!verification.ok) {
    const next = afterWrongPin(guards.device, guards.window, now);
    await env.DB.batch([
      ...writeGuards(env.DB, account.couple_name, deviceId, next, now),
      bumpAccountStat(env.DB, 'failed_logins', now),
      ...(next.lockedNow ? [bumpAccountStat(env.DB, 'locked_devices', now)] : []),
    ]);
    return errorResponse(401, 'WRONG_PIN', WRONG_PIN_MESSAGE);
  }
  await clearDeviceGuard(env.DB, account.couple_name, deviceId).run();
  return null;
};

const handleCouple = async (
  request: Request,
  env: Parameters<AppPagesFunction>[0]['env'],
  parts: string[],
): Promise<Response> => {
  await ensureCoupleSchema(env.DB);
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  const context: CoupleContext = await resolveCouple(request, env, nowMs);
  const reply = (response: Response): Response => withCookies(response, context.cookies);
  const deviceLabel = describeDevice(request.headers.get('user-agent'), request.headers.get('x-tod-client'));

  /** A device seen for the first time keeps its new id, so its wrong PINs count together. */
  const keepDeviceId = () => {
    if (!context.device.isNew) return;
    context.cookies.push(deviceCookie(context.device.id, request));
    context.device = { ...context.device, isNew: false };
  };

  /** Signs the account in on this device: a new session row, its cookie, and the token for the app. */
  const startSession = async (accountId: string, extra: D1PreparedStatement[]) => {
    const created = await createSession(env.DB, accountId, context.device.id, deviceLabel, nowMs);
    await env.DB.batch([...extra, created.statement]);
    context.cookies.push(sessionCookie(created.session.token, request));
    keepDeviceId();
    return created.session;
  };

  if (parts[1] === 'session' && request.method === 'GET') {
    if (!context.account) return reply(jsonResponse({ loggedIn: false }, { headers: NO_STORE }));
    return reply(jsonResponse(sessionPayload(context.account, parseUnlockedCards(context.account.unlocked_cards)), { headers: NO_STORE }));
  }

  if (parts[1] === 'register' && request.method === 'POST') {
    const body = await readJson(request, 4_000);
    if (!isRecord(body)) return reply(errorResponse(400, 'INVALID_PAYLOAD', 'Dữ liệu không hợp lệ.'));
    const coupleName = normalizeCoupleName(body.coupleName);
    if (!coupleName) return reply(errorResponse(400, 'INVALID_COUPLE_NAME', 'Tên cặp đôi phải có từ 2 đến 120 ký tự.'));
    const pin = normalizePin(body.pin);
    if (!pin) return reply(errorResponse(400, 'INVALID_PIN', INVALID_PIN_MESSAGE));
    keepDeviceId();
    if (!(await takeRateLimit(env.DB, `register:${context.device.id}`, REGISTER_LIMIT_PER_HOUR, 60 * 60 * 1000, nowMs))) {
      return reply(errorResponse(429, 'TOO_MANY_REGISTRATIONS', 'Máy này đã tạo nhiều tài khoản trong một giờ. Hãy thử lại sau.'));
    }

    const existing = await findAccountByName<{ id: string }>(env.DB, 'id', coupleName);
    if (existing) {
      return reply(errorResponse(409, 'COUPLE_ALREADY_EXISTS', 'Tên này không dùng được. Hãy đăng nhập hoặc chọn tên khác.'));
    }

    const coupleId = `couple-${crypto.randomUUID()}`;
    const session = await startSession(coupleId, [
      env.DB.prepare(
        `INSERT INTO couple_accounts
           (id, couple_name, name_key, pin_hash, unlocked_cards, total_cards_opened, created_at, last_login_at, last_seen_at, login_count, status)
         VALUES (?, ?, ?, ?, '[]', 0, ?, ?, ?, 1, 'active')`,
      ).bind(coupleId, coupleName, coupleNameKey(coupleName), await hashPin(pin), now, now, now),
      bumpAccountStat(env.DB, 'registrations', nowMs),
    ]);

    return reply(jsonResponse({
      ...sessionPayload({ id: coupleId, couple_name: coupleName, pin_reset_required: 0 }, []),
      ...(isAppClient(request) ? { sessionToken: session.token } : {}),
    }, { headers: NO_STORE }));
  }

  if (parts[1] === 'login' && request.method === 'POST') {
    const body = await readJson(request, 100_000);
    if (!isRecord(body)) return reply(errorResponse(400, 'INVALID_PAYLOAD', 'Dữ liệu không hợp lệ.'));
    const coupleName = normalizeCoupleName(body.coupleName);
    if (!coupleName) return reply(errorResponse(400, 'INVALID_COUPLE_NAME', 'Tên cặp đôi phải có từ 2 đến 120 ký tự.'));
    const pin = normalizePin(body.pin);
    if (!pin) return reply(errorResponse(400, 'INVALID_PIN', INVALID_PIN_MESSAGE));

    const deviceId = context.device.id;
    const [guards, account] = await Promise.all([
      readGuards(env.DB, coupleName, deviceId),
      findAccountByName<CoupleAuthRow>(env.DB, ACCOUNT_AUTH_COLUMNS, coupleName),
    ]);
    const trusted = account ? await isTrustedDevice(env.DB, account.id, deviceId) : false;
    const block = checkLogin(guards.device, guards.window, trusted, nowMs);
    keepDeviceId();
    if (block.allowed === false) {
      return reply(errorResponse(429, 'TOO_MANY_ATTEMPTS', blockMessage(block, nowMs), {
        retryAfterSeconds: Math.ceil((block.retryAt - nowMs) / 1000),
      }));
    }
    if (account && await isLegacyEmptyPinHash(account.pin_hash)) {
      return reply(errorResponse(403, 'ACCOUNT_LOCKED_NO_PIN', LOCKED_NO_PIN_MESSAGE));
    }
    // Unknown names and wrong PINs get the same answer and are counted the same way.
    const verification = account ? await verifyPin(pin, account.pin_hash) : { ok: false, needsUpgrade: false };
    if (!account || !verification.ok) {
      const next = afterWrongPin(guards.device, guards.window, nowMs);
      await env.DB.batch([
        ...writeGuards(env.DB, account?.couple_name ?? coupleName, deviceId, next, nowMs),
        bumpAccountStat(env.DB, 'failed_logins', nowMs),
        ...(next.lockedNow ? [bumpAccountStat(env.DB, 'locked_devices', nowMs)] : []),
        ...(Math.random() < 0.05 ? pruneGuards(env.DB, nowMs) : []),
      ]);
      return reply(errorResponse(401, 'INVALID_CREDENTIALS', INVALID_CREDENTIALS_MESSAGE));
    }
    if (isLockedAccount(account)) {
      return reply(errorResponse(403, 'ACCOUNT_LOCKED', ACCOUNT_LOCKED_MESSAGE));
    }

    let unlockedCardIds = parseUnlockedCards(account.unlocked_cards);
    const statements: D1PreparedStatement[] = [
      clearDeviceGuard(env.DB, account.couple_name, deviceId),
      bumpAccountStat(env.DB, 'logins', nowMs),
    ];
    if (verification.needsUpgrade) {
      // Legacy single SHA-256 hash: replace it with a salted PBKDF2 hash.
      statements.push(env.DB.prepare('UPDATE couple_accounts SET pin_hash = ? WHERE id = ?').bind(await hashPin(pin), account.id));
    }
    if (Array.isArray(body.clientUnlockedCardIds) && body.clientUnlockedCardIds.length > 0) {
      const incoming = body.clientUnlockedCardIds.filter(
        (item): item is string => typeof item === 'string' && item.length > 0 && item.length <= 120,
      );
      const merged = Array.from(new Set([...unlockedCardIds, ...incoming]));
      if (merged.length > unlockedCardIds.length) {
        unlockedCardIds = merged;
        statements.push(env.DB.prepare(
          'UPDATE couple_accounts SET unlocked_cards = ?, total_cards_opened = ? WHERE id = ?',
        ).bind(JSON.stringify(unlockedCardIds), unlockedCardIds.length, account.id));
      }
    }
    statements.push(env.DB.prepare(
      'UPDATE couple_accounts SET last_login_at = ?, last_seen_at = ?, login_count = COALESCE(login_count, 0) + 1 WHERE id = ?',
    ).bind(now, now, account.id));
    const session = await startSession(account.id, statements);
    const playHistory = await readStoredPlayHistory(env.DB, account.id).catch(() => null);

    return reply(jsonResponse({
      ...sessionPayload(account, unlockedCardIds),
      ...(playHistory && playHistory.gamesPlayed > 0 ? { playHistory } : {}),
      ...(isAppClient(request) ? { sessionToken: session.token } : {}),
    }, { headers: NO_STORE }));
  }

  if (parts[1] === 'logout' && request.method === 'POST') {
    if (context.sessionId) await revokeSession(env.DB, context.sessionId, nowMs);
    context.cookies.push(clearSessionCookie(request), clearLegacyCookie(request));
    return reply(jsonResponse({ loggedIn: false }, { headers: NO_STORE }));
  }

  // Everything below needs a signed-in couple.
  const account = context.account;
  if (!account || !context.sessionId) return reply(errorResponse(401, 'COUPLE_SESSION_REQUIRED', SESSION_REQUIRED_MESSAGE));

  if (parts[1] === 'sessions' && !parts[2] && request.method === 'GET') {
    const rows = await env.DB.prepare(
      `SELECT id, device_label, created_at, last_seen_at FROM couple_sessions
        WHERE couple_id = ? AND revoked_at IS NULL ORDER BY last_seen_at DESC LIMIT 50`,
    ).bind(account.id).all<{ id: string; device_label: string | null; created_at: string; last_seen_at: string }>();
    return reply(jsonResponse({
      sessions: rows.results.map((row) => ({
        deviceLabel: row.device_label ?? 'Thiết bị',
        createdAt: row.created_at,
        lastSeenAt: row.last_seen_at,
        current: row.id === context.sessionId,
      })),
    }, { headers: NO_STORE }));
  }

  if (parts[1] === 'sessions' && parts[2] === 'revoke-others' && request.method === 'POST') {
    const result = await revokeAccountSessions(env.DB, account.id, nowMs, context.sessionId).run();
    return reply(jsonResponse({ revoked: result.meta.changes ?? 0 }, { headers: NO_STORE }));
  }

  if (parts[1] === 'pin' && request.method === 'POST') {
    const body = await readJson(request, 4_000);
    if (!isRecord(body)) return reply(errorResponse(400, 'INVALID_PAYLOAD', 'Dữ liệu không hợp lệ.'));
    const currentPin = normalizePin(body.currentPin);
    const newPin = normalizePin(body.newPin);
    if (!currentPin || !newPin) return reply(errorResponse(400, 'INVALID_PIN', INVALID_PIN_MESSAGE));
    const pinError = await checkAccountPin(env, account, currentPin, context.device.id, nowMs);
    if (pinError) return reply(pinError);
    await env.DB.batch([
      env.DB.prepare('UPDATE couple_accounts SET pin_hash = ?, pin_reset_required = 0 WHERE id = ?').bind(await hashPin(newPin), account.id),
      // A new PIN signs the other devices out.
      revokeAccountSessions(env.DB, account.id, nowMs, context.sessionId),
    ]);
    return reply(jsonResponse({
      ...sessionPayload({ ...account, pin_reset_required: 0 }, parseUnlockedCards(account.unlocked_cards)),
    }, { headers: NO_STORE }));
  }

  if (parts[1] === 'account' && parts[2] === 'delete' && request.method === 'POST') {
    const body = await readJson(request, 4_000);
    const pin = isRecord(body) ? normalizePin(body.pin) : null;
    if (!pin) return reply(errorResponse(400, 'INVALID_PIN', INVALID_PIN_MESSAGE));
    const pinError = await checkAccountPin(env, account, pin, context.device.id, nowMs);
    if (pinError) return reply(pinError);
    await deleteCoupleAccount(env, account, [bumpAccountStat(env.DB, 'deletions', nowMs)]);
    context.cookies.push(clearSessionCookie(request), clearLegacyCookie(request));
    return reply(jsonResponse({ deleted: true, loggedIn: false }, { headers: NO_STORE }));
  }

  if (parts[1] === 'sync-unlocked' && request.method === 'POST') {
    // Room for the opened cards and the play history (at most PLAY_HISTORY_MAX_CARDS cards).
    const body = await readJson(request, 400_000);
    if (!isRecord(body) || !Array.isArray(body.unlockedCardIds)) {
      return reply(errorResponse(400, 'INVALID_PAYLOAD', 'Danh sách thẻ không hợp lệ.'));
    }
    const incomingCardIds = body.unlockedCardIds.filter(
      (item): item is string => typeof item === 'string' && item.length > 0 && item.length <= 120,
    );
    const unionIds = Array.from(new Set([...parseUnlockedCards(account.unlocked_cards), ...incomingCardIds]));
    // Xoay vòng: the device's copy of the history and the game it just finished, if it sent them.
    const playHistory = carriesPlayHistory(body)
      ? applyPlayHistorySync(await readStoredPlayHistory(env.DB, account.id), body)
      : null;
    if (playHistory) {
      await env.DB.prepare(
        'UPDATE couple_accounts SET unlocked_cards = ?, total_cards_opened = ?, last_seen_at = ?, card_history = ?, games_played = ? WHERE id = ?',
      ).bind(JSON.stringify(unionIds), unionIds.length, now, ...storedPlayHistoryValues(playHistory), account.id).run();
    } else {
      await env.DB.prepare(
        'UPDATE couple_accounts SET unlocked_cards = ?, total_cards_opened = ?, last_seen_at = ? WHERE id = ?',
      ).bind(JSON.stringify(unionIds), unionIds.length, now, account.id).run();
    }

    return reply(jsonResponse({
      success: true,
      unlockedCardIds: unionIds,
      totalCardsOpened: unionIds.length,
      ...(playHistory ? { playHistory } : {}),
    }, { headers: NO_STORE }));
  }

  if (parts[1] === 'catalog') {
    if (!parts[2] && request.method === 'GET') {
      return reply(jsonResponse(await readCoupleCatalog(env, account.id), { headers: NO_STORE }));
    }

    if (!parts[2] && request.method === 'PUT') {
      const body = await readJson(request, 2_000_000);
      if (!isRecord(body) || !Number.isInteger(body.expectedRevision)) {
        return reply(errorResponse(400, 'INVALID_PAYLOAD', 'Thiếu phiên bản bộ thẻ.'));
      }
      const validation = validateAccountCatalogInput(body);
      if (!validation.ok || !validation.value) {
        return reply(errorResponse(400, validation.code ?? 'INVALID_ACCOUNT_CATALOG', validation.message ?? 'Bộ thẻ không hợp lệ.'));
      }
      const current = await env.DB.prepare(
        'SELECT revision FROM couple_catalogs WHERE couple_id = ?',
      ).bind(account.id).first<{ revision: number }>();
      const currentRevision = current?.revision ?? 0;
      if (currentRevision !== Number(body.expectedRevision)) {
        return reply(errorResponse(409, 'STALE_ACCOUNT_CATALOG', 'Bộ thẻ vừa được đổi trên thiết bị khác. Đã tải bản mới nhất.', await readCoupleCatalog(env, account.id)));
      }
      const nextRevision = currentRevision + 1;
      const result = await writeCoupleCatalog(env, account.id, validation.value, nextRevision, now, currentRevision).run();
      if (!result.meta.changes) {
        return reply(errorResponse(409, 'STALE_ACCOUNT_CATALOG', 'Bộ thẻ vừa được đổi trên thiết bị khác. Đã tải bản mới nhất.', await readCoupleCatalog(env, account.id)));
      }
      return reply(jsonResponse({ revision: nextRevision, updatedAt: now, ...validation.value }, { headers: NO_STORE }));
    }

    if (parts[2] === 'reset' && request.method === 'POST') {
      const current = await env.DB.prepare(
        'SELECT revision FROM couple_catalogs WHERE couple_id = ?',
      ).bind(account.id).first<{ revision: number }>();
      const currentRevision = current?.revision ?? 0;
      const assets = await env.DB.prepare(
        'SELECT r2_key FROM couple_assets WHERE couple_id = ?',
      ).bind(account.id).all<{ r2_key: string }>();
      const keys = assets.results.map((row) => row.r2_key);
      if (keys.length > 0) await Promise.all([env.CARD_ASSETS.delete(keys), env.CARD_BACKUPS.delete(keys)]);
      const empty = { customCards: [], hiddenCardIds: [] };
      await env.DB.batch([
        env.DB.prepare('DELETE FROM couple_assets WHERE couple_id = ?').bind(account.id),
        env.DB.prepare(
          `INSERT INTO couple_catalogs (couple_id, json, revision, updated_at) VALUES (?, ?, ?, ?)
           ON CONFLICT(couple_id) DO UPDATE SET json = excluded.json, revision = excluded.revision, updated_at = excluded.updated_at`,
        ).bind(account.id, JSON.stringify(empty), currentRevision + 1, now),
      ]);
      return reply(jsonResponse({ revision: currentRevision + 1, updatedAt: now, ...empty }, { headers: NO_STORE }));
    }
  }

  if (parts[1] === 'assets') {
    if (!parts[2] && request.method === 'POST') {
      const mimeType = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() || '';
      if (!IMAGE_TYPES.has(mimeType)) return reply(errorResponse(415, 'INVALID_IMAGE_TYPE', 'Chỉ nhận PNG, JPEG, WebP hoặc GIF.'));
      const declaredLength = Number(request.headers.get('content-length') || 0);
      if (declaredLength > MAX_COUPLE_IMAGE_BYTES) return reply(errorResponse(413, 'IMAGE_TOO_LARGE', 'Ảnh tối đa 2 MB.'));
      const bytes = await request.arrayBuffer();
      if (!bytes.byteLength || bytes.byteLength > MAX_COUPLE_IMAGE_BYTES) {
        return reply(errorResponse(413, 'IMAGE_TOO_LARGE', 'Ảnh trống hoặc lớn hơn 2 MB.'));
      }
      const sha256 = await sha256Hex(bytes);
      const existing = await env.DB.prepare(
        'SELECT sha256 FROM couple_assets WHERE couple_id = ? AND sha256 = ?',
      ).bind(account.id, sha256).first();
      if (!existing) {
        const count = await env.DB.prepare(
          'SELECT COUNT(*) AS total FROM couple_assets WHERE couple_id = ?',
        ).bind(account.id).first<{ total: number }>();
        if (Number(count?.total ?? 0) >= MAX_COUPLE_ASSETS) {
          return reply(errorResponse(413, 'TOO_MANY_ACCOUNT_IMAGES', 'Tài khoản đã đạt giới hạn số ảnh.'));
        }
        const r2Key = `couple-assets/${account.id}/${sha256}`;
        // The backup bucket gets its copy at once, like card images.
        await Promise.all([
          env.CARD_ASSETS.put(r2Key, bytes, { httpMetadata: { contentType: mimeType } }),
          env.CARD_BACKUPS.put(r2Key, bytes, { httpMetadata: { contentType: mimeType } }),
        ]);
        await env.DB.prepare(
          `INSERT INTO couple_assets (couple_id, sha256, r2_key, mime_type, size, created_at, backed_up_at) VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(couple_id, sha256) DO NOTHING`,
        ).bind(account.id, sha256, r2Key, mimeType, bytes.byteLength, now, now).run();
      }
      return reply(jsonResponse(
        { id: `couple-asset:${sha256}`, url: `/api/couple/assets/${sha256}` },
        { status: existing ? 200 : 201, headers: NO_STORE },
      ));
    }

    if (parts[2] && (request.method === 'GET' || request.method === 'HEAD')) {
      const sha256 = decodeURIComponent(parts[2]);
      if (!/^[a-f0-9]{64}$/.test(sha256)) return reply(errorResponse(404, 'ASSET_NOT_FOUND', 'Không tìm thấy ảnh.'));
      const row = await env.DB.prepare(
        'SELECT r2_key, mime_type FROM couple_assets WHERE couple_id = ? AND sha256 = ?',
      ).bind(account.id, sha256).first<{ r2_key: string; mime_type: string }>();
      if (!row) return reply(errorResponse(404, 'ASSET_NOT_FOUND', 'Không tìm thấy ảnh.'));
      const object = await env.CARD_ASSETS.get(row.r2_key);
      if (!object) return reply(errorResponse(404, 'ASSET_NOT_FOUND', 'Ảnh không còn trong kho.'));
      const headers = new Headers();
      headers.set('content-type', row.mime_type);
      headers.set('etag', object.httpEtag);
      // Private: only this couple's session can read it, so shared caches must not keep it.
      headers.set('cache-control', 'private, max-age=86400');
      headers.set('x-content-type-options', 'nosniff');
      return reply(new Response(request.method === 'HEAD' ? null : object.body, { headers }));
    }
  }

  return reply(errorResponse(404, 'COUPLE_ROUTE_NOT_FOUND', 'Không tìm thấy API cặp đôi.'));
};

const handleMetrics = async (request: Request, env: Parameters<AppPagesFunction>[0]['env']): Promise<Response> => {
  if (request.method !== 'POST') return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Chỉ nhận POST.');
  await ensureCoupleSchema(env.DB);
  const body = await readJson(request, 64_000).catch(() => null);
  const report = parsePlayReport(body);
  if (!report) return errorResponse(400, 'INVALID_PLAY_REPORT', 'Báo cáo ván chơi không hợp lệ.');
  const device = readDeviceId(request);
  const nowMs = Date.now();
  // The device key only counts reports; it is never stored next to the numbers.
  if (!(await takeRateLimit(env.DB, `metrics:${device.isNew ? 'anonymous' : device.id}`, device.isNew ? 600 : 30, 60 * 60 * 1000, nowMs))) {
    return new Response(null, { status: 204 });
  }
  await env.DB.batch(buildPlayReportStatements(env.DB, report, nowMs));
  return new Response(null, { status: 204, headers: NO_STORE });
};

const handleCatalog = async (request: Request, env: Parameters<AppPagesFunction>[0]['env']): Promise<Response> => {
  try {
    const catalog = await readCatalog(env);
    const etag = `\"catalog-${catalog.datasetRevision}\"`;
    if (request.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers: { etag } });
    return jsonResponse(catalog, {
      headers: {
        etag,
        'cache-control': 'public, max-age=5, stale-while-revalidate=5',
      },
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : 'CATALOG_UNAVAILABLE';
    return errorResponse(503, code, code === 'CATALOG_NOT_SEEDED'
      ? 'Catalog cloud chưa được seed; cache hợp lệ trên thiết bị sẽ không bị thay thế.'
      : 'Không thể đọc catalog cloud.');
  }
};

const handleAsset = async (
  request: Request,
  env: Parameters<AppPagesFunction>[0]['env'],
  id: string,
): Promise<Response> => {
  const asset = await env.DB.prepare(
    'SELECT id, r2_key, sha256, mime_type, size, revision, created_at FROM card_assets WHERE id = ?',
  ).bind(id).first<AssetRow>();
  if (!asset) return errorResponse(404, 'ASSET_NOT_FOUND', 'Không tìm thấy ảnh.');
  const object = await env.CARD_ASSETS.get(asset.r2_key, {
    onlyIf: { etagDoesNotMatch: request.headers.get('if-none-match')?.replaceAll('"', '') || '' },
  });
  if (!object) return errorResponse(404, 'ASSET_NOT_FOUND', 'Ảnh không còn trong kho R2.');
  if (!('body' in object)) return new Response(null, { status: 304, headers: { etag: object.httpEtag } });
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  headers.set('cache-control', 'public, max-age=31536000, immutable');
  headers.set('x-content-type-options', 'nosniff');
  return new Response(request.method === 'HEAD' ? null : object.body, { headers });
};

const requireAdmin = async (
  request: Request,
  env: Parameters<AppPagesFunction>[0]['env'],
): Promise<string | Response> => {
  const email = await authenticateAdmin(request, env);
  return email ?? errorResponse(401, 'ADMIN_AUTH_REQUIRED', 'Cần đăng nhập Cloudflare Access để chỉnh dữ liệu.');
};

const uploadAsset = async (
  request: Request,
  env: Parameters<AppPagesFunction>[0]['env'],
  actorEmail: string,
): Promise<Response> => {
  const expectedRevision = Number(request.headers.get('if-match'));
  if (!Number.isInteger(expectedRevision) || expectedRevision < 0) {
    return errorResponse(400, 'INVALID_ASSET_REVISION', 'Thiếu revision catalog khi tải ảnh.');
  }
  const mimeType = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() || '';
  if (!IMAGE_TYPES.has(mimeType)) return errorResponse(415, 'INVALID_IMAGE_TYPE', 'Chỉ nhận PNG, JPEG, WebP hoặc GIF.');
  const declaredLength = Number(request.headers.get('content-length') || 0);
  if (declaredLength > MAX_IMAGE_BYTES) return errorResponse(413, 'IMAGE_TOO_LARGE', 'Ảnh tối đa 8 MB.');
  const bytes = await request.arrayBuffer();
  if (!bytes.byteLength || bytes.byteLength > MAX_IMAGE_BYTES) {
    return errorResponse(413, 'IMAGE_TOO_LARGE', 'Ảnh trống hoặc lớn hơn 8 MB.');
  }
  const sha256 = await sha256Hex(bytes);
  const id = `asset:${sha256}`;
  const r2Key = `card-assets/${sha256}`;
  const existing = await env.DB.prepare('SELECT id FROM card_assets WHERE sha256 = ?').bind(sha256).first<{ id: string }>();
  if (existing) {
    const meta = await getCatalogMeta(env.DB);
    return jsonResponse({
      id: existing.id,
      url: `/api/assets/${encodeURIComponent(existing.id)}`,
      datasetRevision: meta.dataset_revision,
      created: false,
    });
  }
  const meta = await getCatalogMeta(env.DB);
  if (meta.dataset_revision !== expectedRevision) throw new Error('STALE_REVISION');
  await Promise.all([
    env.CARD_ASSETS.put(r2Key, bytes, { httpMetadata: { contentType: mimeType } }),
    env.CARD_BACKUPS.put(`assets/${sha256}`, bytes, { httpMetadata: { contentType: mimeType } }),
  ]);
  const nextRevision = await commitMutation(env, {
    expectedRevision,
    actorEmail,
    entityType: 'asset',
    entityId: id,
    operation: 'create',
    before: null,
    after: { id, sha256, mimeType, size: bytes.byteLength },
    statements: [env.DB.prepare(
      `INSERT INTO card_assets (id, r2_key, sha256, mime_type, size, revision, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).bind(id, r2Key, sha256, mimeType, bytes.byteLength, expectedRevision + 1, new Date().toISOString())],
  });
  return jsonResponse({
    id,
    url: `/api/assets/${encodeURIComponent(id)}`,
    datasetRevision: nextRevision,
    created: true,
  }, { status: 201 });
};

const importCatalog = async (
  request: Request,
  env: Parameters<AppPagesFunction>[0]['env'],
  actorEmail: string,
): Promise<Response> => {
  const body = await readJson(request, 80_000_000);
  if (!isRecord(body)) return errorResponse(400, 'INVALID_BACKUP', 'Gói backup không hợp lệ.');
  const bundle = validateRecoveryBundle(body.bundle ?? body);
  if (!bundle || bundle.schemaVersion !== CATALOG_SCHEMA_VERSION) {
    return errorResponse(400, 'INVALID_BACKUP', 'Schema hoặc dữ liệu backup không hợp lệ.');
  }
  const dryRun = body.dryRun !== false;
  const replace = body.replace === true;
  const assetErrors: string[] = [];
  for (const asset of bundle.assets) {
    if (!asset.dataBase64) {
      const present = await env.CARD_BACKUPS.head(`assets/${asset.sha256}`);
      if (!present) assetErrors.push(asset.id);
      continue;
    }
    const bytes = Uint8Array.from(atob(asset.dataBase64), (value) => value.charCodeAt(0)).buffer;
    const digest = await sha256Hex(bytes);
    if (digest !== asset.sha256 || bytes.byteLength !== asset.size) assetErrors.push(asset.id);
  }
  if (assetErrors.length) return errorResponse(400, 'ASSET_CHECKSUM_MISMATCH', 'Một số ảnh thiếu hoặc sai checksum.', assetErrors);
  const counts = {
    customCards: bundle.customCards.length,
    editedCards: bundle.editedCards.length,
    deletedSystemCards: bundle.deletedSystemCardIds.length,
    assets: bundle.assets.length,
  };
  if (dryRun) return jsonResponse({ valid: true, counts, willReplace: replace });
  const meta = await getCatalogMeta(env.DB);
  if (meta.seeded_at && !replace) {
    return errorResponse(409, 'CATALOG_ALREADY_SEEDED', 'Database đã có catalog; dùng replace sau khi tạo backup.');
  }
  if (meta.seeded_at && replace) await createCatalogBackup(env, 'pre_restore');
  for (const asset of bundle.assets) {
    if (!asset.dataBase64) continue;
    const bytes = Uint8Array.from(atob(asset.dataBase64), (value) => value.charCodeAt(0)).buffer;
    await Promise.all([
      env.CARD_ASSETS.put(`card-assets/${asset.sha256}`, bytes, { httpMetadata: { contentType: asset.mimeType } }),
      env.CARD_BACKUPS.put(`assets/${asset.sha256}`, bytes, { httpMetadata: { contentType: asset.mimeType } }),
    ]);
  }
  await seedCatalog(env, bundle, actorEmail, replace);
  const catalog = await readCatalog(env);
  return jsonResponse({ imported: true, counts: catalog.counts, datasetRevision: catalog.datasetRevision });
};

const ACCOUNT_SORTS: readonly AccountSort[] = ['created', 'last_seen', 'name'];

/**
 * Admin: account numbers, the account list and every action on one account.
 * Each action is written to admin_audit_log in the same batch as the change.
 */
const handleAdminAccounts = async (
  request: Request,
  env: Parameters<AppPagesFunction>[0]['env'],
  parts: string[],
  actor: string,
): Promise<Response> => {
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  const url = new URL(request.url);

  if (parts[1] === 'metrics' && request.method === 'GET') {
    const days = url.searchParams.get('days') === '30' ? 30 : url.searchParams.get('days') === '90' ? 90 : 7;
    return jsonResponse(await readMetricsOverview(env.DB, days, nowMs), { headers: NO_STORE });
  }

  if (parts[1] === 'audit' && request.method === 'GET') {
    return jsonResponse({
      entries: await listAudit(env.DB, {
        targetType: url.searchParams.get('type') || undefined,
        action: url.searchParams.get('action') || undefined,
        before: url.searchParams.get('before') || undefined,
        limit: Number(url.searchParams.get('limit')) || 100,
      }),
    }, { headers: NO_STORE });
  }

  if (parts[2] === 'summary' && request.method === 'GET') {
    return jsonResponse(await readAccountSummary(env.DB, nowMs), { headers: NO_STORE });
  }

  if (!parts[2] && request.method === 'GET') {
    const sort = url.searchParams.get('sort') as AccountSort | null;
    return jsonResponse(await listAccounts(env.DB, {
      query: url.searchParams.get('query') ?? '',
      sort: sort && ACCOUNT_SORTS.includes(sort) ? sort : 'created',
      status: url.searchParams.get('status') === 'locked' ? 'locked' : 'all',
      limit: Number(url.searchParams.get('limit')) || 50,
      offset: Number(url.searchParams.get('offset')) || 0,
    }), { headers: NO_STORE });
  }

  const accountId = parts[2] ? decodeURIComponent(parts[2]) : '';
  if (!/^couple-[0-9a-f-]{36}$/i.test(accountId)) return errorResponse(404, 'ACCOUNT_NOT_FOUND', 'Không tìm thấy tài khoản.');

  if (!parts[3] && request.method === 'GET') {
    const detail = await readAccountDetail(env.DB, accountId);
    return detail ? jsonResponse(detail, { headers: NO_STORE }) : errorResponse(404, 'ACCOUNT_NOT_FOUND', 'Không tìm thấy tài khoản.');
  }

  if (request.method !== 'POST' || !parts[3]) return errorResponse(404, 'ADMIN_ROUTE_NOT_FOUND', 'Không tìm thấy API quản trị.');
  const account = await env.DB.prepare(
    "SELECT id, couple_name, COALESCE(status, 'active') AS status FROM couple_accounts WHERE id = ?",
  ).bind(accountId).first<{ id: string; couple_name: string; status: string }>();
  if (!account) return errorResponse(404, 'ACCOUNT_NOT_FOUND', 'Không tìm thấy tài khoản.');
  const body = await readJson(request, 8_000).catch(() => ({}));
  const input = isRecord(body) ? body : {};
  const audit = (action: string, details?: Record<string, unknown>) => auditStatement(env.DB, {
    actor,
    action,
    targetType: 'account',
    targetId: account.id,
    targetLabel: account.couple_name,
    details: details ?? null,
  }, nowMs);
  const clearLoginLocks = clearNameGuards(env.DB, account.couple_name);

  switch (parts[3]) {
    case 'lock': {
      const reason = typeof input.reason === 'string' ? input.reason.replace(/\s+/g, ' ').trim().slice(0, 200) : '';
      await env.DB.batch([
        env.DB.prepare("UPDATE couple_accounts SET status = 'locked', locked_reason = ?, locked_at = ? WHERE id = ?")
          .bind(reason || null, now, account.id),
        revokeAccountSessions(env.DB, account.id, nowMs),
        audit('account.lock', reason ? { reason } : undefined),
      ]);
      return jsonResponse({ ok: true, status: 'locked' });
    }
    case 'unlock': {
      await env.DB.batch([
        env.DB.prepare("UPDATE couple_accounts SET status = 'active', locked_reason = NULL, locked_at = NULL WHERE id = ?").bind(account.id),
        audit('account.unlock'),
      ]);
      return jsonResponse({ ok: true, status: 'active' });
    }
    case 'logout-all': {
      const [revoked] = await env.DB.batch([revokeAccountSessions(env.DB, account.id, nowMs), audit('account.logout_all')]);
      return jsonResponse({ ok: true, revoked: revoked.meta.changes ?? 0 });
    }
    case 'temp-pin': {
      const pin = generateTemporaryPin();
      await env.DB.batch([
        env.DB.prepare('UPDATE couple_accounts SET pin_hash = ?, pin_reset_required = 1 WHERE id = ?').bind(await hashPin(pin), account.id),
        revokeAccountSessions(env.DB, account.id, nowMs),
        ...clearLoginLocks,
        // The PIN itself is never written to the log.
        audit('account.temp_pin'),
      ]);
      return jsonResponse({ ok: true, temporaryPin: pin }, { headers: NO_STORE });
    }
    case 'clear-login-locks': {
      await env.DB.batch([...clearLoginLocks, audit('account.clear_login_locks')]);
      return jsonResponse({ ok: true });
    }
    case 'rename': {
      const name = normalizeCoupleName(input.name);
      if (!name) return errorResponse(400, 'INVALID_COUPLE_NAME', 'Tên phải có từ 2 đến 120 ký tự.');
      const taken = await findAccountByName(env.DB, 'id', name, account.id);
      if (taken) return errorResponse(409, 'COUPLE_ALREADY_EXISTS', 'Đã có tài khoản khác dùng tên này.');
      await env.DB.batch([
        env.DB.prepare('UPDATE couple_accounts SET couple_name = ?, name_key = ? WHERE id = ?').bind(name, coupleNameKey(name), account.id),
        ...clearLoginLocks,
        ...clearNameGuards(env.DB, name),
        audit('account.rename', { from: account.couple_name, to: name }),
      ]);
      return jsonResponse({ ok: true, coupleName: name });
    }
    case 'note': {
      const note = typeof input.note === 'string' ? input.note.trim().slice(0, 1000) : '';
      await env.DB.batch([
        env.DB.prepare('UPDATE couple_accounts SET admin_note = ? WHERE id = ?').bind(note || null, account.id),
        audit('account.note'),
      ]);
      return jsonResponse({ ok: true, note });
    }
    case 'delete': {
      if (typeof input.confirmName !== 'string' || coupleNameKey(input.confirmName) !== coupleNameKey(account.couple_name)) {
        return errorResponse(400, 'CONFIRM_NAME_MISMATCH', 'Gõ đúng tên tài khoản để xác nhận xóa.');
      }
      await deleteCoupleAccount(env, account, [
        bumpAccountStat(env.DB, 'deletions', nowMs),
        audit('account.delete'),
      ]);
      return jsonResponse({ ok: true, deleted: true });
    }
    default:
      return errorResponse(404, 'ADMIN_ROUTE_NOT_FOUND', 'Không tìm thấy thao tác quản trị.');
  }
};

const handleAdmin = async (
  request: Request,
  env: Parameters<AppPagesFunction>[0]['env'],
  parts: string[],
): Promise<Response> => {
  const auth = await requireAdmin(request, env);
  if (auth instanceof Response) return auth;
  if (parts[1] === 'session' && request.method === 'GET') {
    const meta = await getCatalogMeta(env.DB);
    return jsonResponse({ authenticated: true, email: auth, datasetRevision: meta.dataset_revision, seeded: Boolean(meta.seeded_at) });
  }
  if (parts[1] === 'players' && request.method === 'GET') {
    const now = Date.now();
    const onlineSince = new Date(now - PLAYER_ONLINE_WINDOW_MS).toISOString();
    const todaySince = new Date(now - 24 * 60 * 60 * 1000).toISOString();
    const [counts, recent] = await Promise.all([
      env.DB.prepare(
        `SELECT
           COUNT(*) AS total,
           SUM(CASE WHEN is_active = 1 AND last_seen_at >= ? THEN 1 ELSE 0 END) AS online,
           SUM(CASE WHEN last_seen_at >= ? THEN 1 ELSE 0 END) AS active_today
         FROM player_presence`,
      ).bind(onlineSince, todaySince).first<{ total: number; online: number; active_today: number }>(),
      env.DB.prepare(
        `SELECT display_name, first_seen_at, last_seen_at, login_count,
                CASE WHEN is_active = 1 AND last_seen_at >= ? THEN 1 ELSE 0 END AS online
           FROM player_presence
          ORDER BY last_seen_at DESC
          LIMIT 12`,
      ).bind(onlineSince).all(),
    ]);
    return jsonResponse({
      online: Number(counts?.online || 0),
      activeToday: Number(counts?.active_today || 0),
      total: Number(counts?.total || 0),
      recent: recent.results,
      measuredAt: new Date(now).toISOString(),
    }, { headers: { 'cache-control': 'private, no-store' } });
  }
  if (parts[1] === 'accounts' || parts[1] === 'audit' || parts[1] === 'metrics') {
    await ensureCoupleSchema(env.DB);
    return handleAdminAccounts(request, env, parts, auth);
  }
  if (parts[1] === 'assets' && request.method === 'POST') return uploadAsset(request, env, auth);
  if (parts[1] === 'import' && request.method === 'POST') return importCatalog(request, env, auth);
  if (parts[1] === 'revisions') {
    if (request.method === 'GET' && !parts[2]) {
      const revisions = await env.DB.prepare(
        `SELECT id, dataset_revision, entity_type, entity_id, operation, actor_email, created_at
           FROM catalog_revisions ORDER BY dataset_revision DESC LIMIT 200`,
      ).all();
      return jsonResponse({ revisions: revisions.results });
    }
    if (parts[2] && parts[3] === 'restore' && request.method === 'POST') {
      const body = await readJson(request);
      if (!isRecord(body) || !Number.isInteger(body.expectedRevision)) {
        return errorResponse(400, 'INVALID_REVISION_RESTORE', 'Revision phục hồi không hợp lệ.');
      }
      const datasetRevision = await restoreRevision(
        env,
        decodeURIComponent(parts[2]),
        Number(body.expectedRevision),
        auth,
      );
      return jsonResponse({ restored: true, datasetRevision });
    }
  }
  if (parts[1] === 'cards' && parts[2]) {
    const cardId = decodeURIComponent(parts[2]);
    const body = request.method === 'PUT' ? await readJson(request) : null;
    if (request.method === 'PUT') {
      if (!isRecord(body) || !isStoredCard(body.card) || body.card.id !== cardId ||
          !Number.isInteger(body.expectedRevision) ||
          (body.kind !== 'custom' && body.kind !== 'system_override')) {
        return errorResponse(400, 'INVALID_CARD_MUTATION', 'Dữ liệu lưu thẻ không hợp lệ.');
      }
      const revision = await upsertCard(env, body.kind, body.card as CardItem, Number(body.expectedRevision), auth);
      return jsonResponse({ saved: true, datasetRevision: revision });
    }
    if (request.method === 'DELETE') {
      const url = new URL(request.url);
      const kind = url.searchParams.get('kind');
      const expectedRevision = Number(request.headers.get('if-match'));
      if ((kind !== 'custom' && kind !== 'system') || !Number.isInteger(expectedRevision)) {
        return errorResponse(400, 'INVALID_CARD_DELETE', 'Yêu cầu xóa thẻ không hợp lệ.');
      }
      const revision = await deleteCatalogCard(env, kind, cardId, expectedRevision, auth);
      return jsonResponse({ deleted: true, datasetRevision: revision });
    }
  }
  if (parts[1] === 'config' && parts[2] && request.method === 'PUT') {
    const key = parts[2] === 'progression' ? 'progression' :
      parts[2] === 'luxury_progression' ? 'luxury_progression' : null;
    const body = await readJson(request);
    if (!key || !isRecord(body) || !isRecord(body.value) || !Number.isInteger(body.expectedRevision)) {
      return errorResponse(400, 'INVALID_CONFIG_MUTATION', 'Cấu hình không hợp lệ.');
    }
    const revision = await upsertConfig(env, key, body.value, Number(body.expectedRevision), auth);
    return jsonResponse({ saved: true, datasetRevision: revision });
  }
  if (parts[1] === 'backups') {
    if (request.method === 'POST') {
      const backup = await createCatalogBackup(env, 'manual');
      return jsonResponse({ id: backup.id, key: backup.key, datasetRevision: backup.snapshot.catalog.datasetRevision }, { status: 201 });
    }
    if (request.method === 'GET' && parts[2]) {
      const run = await env.DB.prepare(
        `SELECT r2_key FROM backup_runs WHERE id = ? AND status = 'completed'`,
      ).bind(decodeURIComponent(parts[2])).first<{ r2_key: string }>();
      if (!run?.r2_key) return errorResponse(404, 'BACKUP_NOT_FOUND', 'Không tìm thấy backup.');
      const object = await env.CARD_BACKUPS.get(run.r2_key);
      if (!object?.body) return errorResponse(404, 'BACKUP_OBJECT_MISSING', 'File backup không còn trong R2.');
      const snapshot = await object.json<{
        createdAt: string;
        catalog: Awaited<ReturnType<typeof readCatalog>>;
        revisions: unknown[];
      }>();
      const files: Record<string, Uint8Array> = {};
      const assetEntries: Array<{ id: string; sha256: string; mimeType: string; size: number }> = [];
      for (const asset of snapshot.catalog.assets) {
        const stored = await env.CARD_BACKUPS.get(`assets/${asset.sha256}`);
        if (!stored?.body) return errorResponse(409, 'BACKUP_ASSET_MISSING', `Backup thiếu ảnh ${asset.id}.`);
        const bytes = new Uint8Array(await stored.arrayBuffer());
        if (bytes.byteLength !== asset.size || await sha256Hex(bytes.buffer) !== asset.sha256) {
          return errorResponse(409, 'BACKUP_ASSET_CHECKSUM_MISMATCH', `Checksum ảnh ${asset.id} không đúng.`);
        }
        const extension = asset.mimeType === 'image/jpeg' ? 'jpg' : asset.mimeType.split('/')[1] || 'bin';
        files[`assets/${asset.sha256}.${extension}`] = bytes;
        assetEntries.push({ id: asset.id, sha256: asset.sha256, mimeType: asset.mimeType, size: asset.size });
      }
      const bundle = {
        schemaVersion: snapshot.catalog.schemaVersion,
        createdAt: snapshot.createdAt,
        customCards: snapshot.catalog.customCards,
        editedCards: snapshot.catalog.editedCards,
        deletedSystemCardIds: snapshot.catalog.deletedSystemCardIds,
        progressionConfig: snapshot.catalog.progressionConfig,
        luxuryProgressionConfig: snapshot.catalog.luxuryProgressionConfig,
        assets: assetEntries,
      };
      const bundleBytes = strToU8(JSON.stringify(bundle, null, 2));
      const revisionsBytes = strToU8(JSON.stringify(snapshot.revisions, null, 2));
      files['bundle.json'] = bundleBytes;
      files['revisions.json'] = revisionsBytes;
      files['manifest.json'] = strToU8(JSON.stringify({
        format: 'todbackup',
        version: 1,
        createdAt: snapshot.createdAt,
        datasetRevision: snapshot.catalog.datasetRevision,
        counts: snapshot.catalog.counts,
        checksums: {
          'bundle.json': await sha256Hex(bundleBytes.buffer),
          'revisions.json': await sha256Hex(revisionsBytes.buffer),
          ...Object.fromEntries(assetEntries.map((asset) => {
            const extension = asset.mimeType === 'image/jpeg' ? 'jpg' : asset.mimeType.split('/')[1] || 'bin';
            return [`assets/${asset.sha256}.${extension}`, asset.sha256];
          })),
        },
      }, null, 2));
      const archive = zipSync(files, { level: 6 });
      return new Response(archive.buffer.slice(archive.byteOffset, archive.byteOffset + archive.byteLength), {
        headers: {
          'content-type': 'application/zip',
          'content-disposition': `attachment; filename=truth-or-dare-${parts[2]}.todbackup.zip`,
        },
      });
    }
    if (request.method === 'GET') {
      const runs = await env.DB.prepare(
        `SELECT id, kind, dataset_revision, status, error, created_at, completed_at
           FROM backup_runs ORDER BY created_at DESC LIMIT 100`,
      ).all();
      return jsonResponse({ backups: runs.results });
    }
  }
  return errorResponse(404, 'ADMIN_ROUTE_NOT_FOUND', 'Không tìm thấy API quản trị.');
};

export const onRequest: AppPagesFunction = async ({ request, env }) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204 });
  const parts = pathParts(request);
  try {
    // `return await`: a handler that throws (a body too large, bad JSON) lands in the catch below,
    // not in a bare 500 page.
    if (parts[0] === 'catalog' && request.method === 'GET') return await handleCatalog(request, env);
    if (parts[0] === 'assets' && parts[1] && (request.method === 'GET' || request.method === 'HEAD')) {
      return await handleAsset(request, env, decodeURIComponent(parts[1]));
    }
    if (parts[0] === 'player') return await handlePlayer(request, env, parts);
    if (parts[0] === 'couple') return await handleCouple(request, env, parts);
    if (parts[0] === 'metrics') return await handleMetrics(request, env);
    if (parts[0] === 'admin') return await handleAdmin(request, env, parts);
    return errorResponse(404, 'API_ROUTE_NOT_FOUND', 'Không tìm thấy API.');
  } catch (error) {
    const code = error instanceof Error ? error.message : 'INTERNAL_ERROR';
    if (code === 'STALE_REVISION') return errorResponse(409, code, 'Catalog đã đổi trên thiết bị khác. Hãy tải lại trước khi lưu.');
    if (code === 'PAYLOAD_TOO_LARGE') return errorResponse(413, code, 'Dữ liệu gửi lên quá lớn.');
    if (code.startsWith('INVALID_')) return errorResponse(400, code, 'Dữ liệu gửi lên không hợp lệ.');
    if (code.includes('NOT_FOUND')) return errorResponse(404, code, 'Không tìm thấy dữ liệu yêu cầu.');
    console.error('API error', error);
    return errorResponse(500, 'INTERNAL_ERROR', 'Không thể hoàn tất thao tác; dữ liệu cũ vẫn được giữ nguyên.');
  }
};
