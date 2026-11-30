/// <reference types="@cloudflare/workers-types" />

import { coupleNameKey } from './coupleName';
import { vietnamDay } from './coupleSchema';

/**
 * Account numbers, the account list and the admin log.
 *
 * The admin sees counts, never content: not which cards a couple opened, not
 * their own cards or images. Deleting an account is still possible.
 */

export type AuditTargetType = 'account' | 'sales' | 'promotion' | 'system';

export interface AuditEntry {
  actor: string;
  action: string;
  targetType: AuditTargetType;
  targetId?: string | null;
  targetLabel?: string | null;
  details?: Record<string, unknown> | null;
}

export const auditStatement = (db: D1Database, entry: AuditEntry, now = Date.now()): D1PreparedStatement => db.prepare(
  `INSERT INTO admin_audit_log (id, actor_email, action, target_type, target_id, target_label, details_json, created_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
).bind(
  `audit-${now}-${crypto.randomUUID()}`,
  entry.actor,
  entry.action,
  entry.targetType,
  entry.targetId ?? null,
  entry.targetLabel ?? null,
  entry.details ? JSON.stringify(entry.details) : null,
  new Date(now).toISOString(),
);

/** A 6-digit PIN from the crypto random source, shown to the admin once. */
export const generateTemporaryPin = (): string => {
  const values = crypto.getRandomValues(new Uint32Array(1));
  return String(values[0] % 1_000_000).padStart(6, '0');
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** UTC instant at which a Vietnam calendar day starts. */
export const vietnamDayStart = (day: string): string => new Date(`${day}T00:00:00+07:00`).toISOString();

export interface AccountSummary {
  total: number;
  newToday: number;
  new7: number;
  new30: number;
  active7: number;
  active30: number;
  locked: number;
  pinResetPending: number;
  lockedDevices: number;
  signedInDevices: number;
  days: Array<{ day: string; registrations: number; logins: number; failedLogins: number; lockedDevices: number; deletions: number }>;
}

export const readAccountSummary = async (db: D1Database, now = Date.now()): Promise<AccountSummary> => {
  const today = vietnamDayStart(vietnamDay(now));
  const since7 = vietnamDayStart(vietnamDay(now - 6 * DAY_MS));
  const since30 = vietnamDayStart(vietnamDay(now - 29 * DAY_MS));
  const nowIso = new Date(now).toISOString();
  const [counts, devices, sessions, days] = await Promise.all([
    db.prepare(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS new_today,
              SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS new_7,
              SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS new_30,
              SUM(CASE WHEN COALESCE(last_seen_at, last_login_at) >= ? THEN 1 ELSE 0 END) AS active_7,
              SUM(CASE WHEN COALESCE(last_seen_at, last_login_at) >= ? THEN 1 ELSE 0 END) AS active_30,
              SUM(CASE WHEN status = 'locked' THEN 1 ELSE 0 END) AS locked,
              SUM(CASE WHEN pin_reset_required = 1 THEN 1 ELSE 0 END) AS pin_reset
         FROM couple_accounts`,
    ).bind(today, since7, since30, since7, since30).first<Record<string, number | null>>(),
    db.prepare('SELECT COUNT(*) AS locked FROM couple_login_devices WHERE locked_until > ?').bind(nowIso).first<{ locked: number }>(),
    db.prepare('SELECT COUNT(*) AS live FROM couple_sessions WHERE revoked_at IS NULL').first<{ live: number }>(),
    db.prepare(
      `SELECT day, registrations, logins, failed_logins, locked_devices, deletions
         FROM account_stats_daily WHERE day >= ? ORDER BY day`,
    ).bind(vietnamDay(now - 29 * DAY_MS)).all<Record<string, number | string>>(),
  ]);
  const value = (key: string) => Number(counts?.[key] ?? 0) || 0;
  return {
    total: value('total'),
    newToday: value('new_today'),
    new7: value('new_7'),
    new30: value('new_30'),
    active7: value('active_7'),
    active30: value('active_30'),
    locked: value('locked'),
    pinResetPending: value('pin_reset'),
    lockedDevices: Number(devices?.locked ?? 0) || 0,
    signedInDevices: Number(sessions?.live ?? 0) || 0,
    days: days.results.map((row) => ({
      day: String(row.day),
      registrations: Number(row.registrations) || 0,
      logins: Number(row.logins) || 0,
      failedLogins: Number(row.failed_logins) || 0,
      lockedDevices: Number(row.locked_devices) || 0,
      deletions: Number(row.deletions) || 0,
    })),
  };
};

export interface AdminAccountRow {
  id: string;
  couple_name: string;
  created_at: string;
  last_login_at: string;
  last_seen_at: string | null;
  login_count: number;
  total_cards_opened: number;
  games_played: number;
  status: string;
  locked_reason: string | null;
  pin_reset_required: number;
  active_sessions: number;
  custom_cards: number | null;
  hidden_cards: number | null;
  images: number;
}

const accountSelect = (extraColumns = ''): string => `
  SELECT ${extraColumns}a.id, a.couple_name, a.created_at, a.last_login_at, a.last_seen_at, a.login_count,
         a.total_cards_opened, COALESCE(a.games_played, 0) AS games_played, COALESCE(a.status, 'active') AS status, a.locked_reason, a.pin_reset_required,
         (SELECT COUNT(*) FROM couple_sessions s WHERE s.couple_id = a.id AND s.revoked_at IS NULL) AS active_sessions,
         (SELECT CASE WHEN json_valid(c.json) THEN json_array_length(c.json, '$.customCards') END
            FROM couple_catalogs c WHERE c.couple_id = a.id) AS custom_cards,
         (SELECT CASE WHEN json_valid(c.json) THEN json_array_length(c.json, '$.hiddenCardIds') END
            FROM couple_catalogs c WHERE c.couple_id = a.id) AS hidden_cards,
         (SELECT COUNT(*) FROM couple_assets ca WHERE ca.couple_id = a.id) AS images
    FROM couple_accounts a`;

export type AccountSort = 'created' | 'last_seen' | 'name';

const ORDER: Record<AccountSort, string> = {
  created: 'a.created_at DESC',
  last_seen: 'COALESCE(a.last_seen_at, a.last_login_at) DESC',
  name: 'a.couple_name COLLATE NOCASE ASC',
};

const likePattern = (query: string): string => `%${query.replace(/[\\%_]/g, (match) => `\\${match}`)}%`;

export const listAccounts = async (
  db: D1Database,
  options: { query?: string; sort?: AccountSort; status?: 'all' | 'locked'; limit?: number; offset?: number },
): Promise<{ total: number; accounts: AdminAccountRow[] }> => {
  const query = (options.query ?? '').trim().slice(0, 120);
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (query) {
    // LIKE only ignores the case of A–Z, so the lowercase name key is searched too.
    conditions.push("(a.name_key LIKE ? ESCAPE '\\' OR a.couple_name LIKE ? ESCAPE '\\')");
    params.push(likePattern(coupleNameKey(query)), likePattern(query));
  }
  if (options.status === 'locked') conditions.push("a.status = 'locked'");
  const where = conditions.length ? ` WHERE ${conditions.join(' AND ')}` : '';
  const limit = Math.max(1, Math.min(200, Math.floor(options.limit ?? 50)));
  const offset = Math.max(0, Math.floor(options.offset ?? 0));
  const [count, rows] = await Promise.all([
    db.prepare(`SELECT COUNT(*) AS total FROM couple_accounts a${where}`).bind(...params).first<{ total: number }>(),
    db.prepare(`${accountSelect()}${where} ORDER BY ${ORDER[options.sort ?? 'created']} LIMIT ? OFFSET ?`)
      .bind(...params, limit, offset).all<AdminAccountRow>(),
  ]);
  return { total: Number(count?.total ?? 0) || 0, accounts: rows.results };
};

export interface AdminAccountDetail {
  account: AdminAccountRow & { admin_note: string | null; locked_at: string | null };
  sessions: Array<{ id: string; device_label: string | null; created_at: string; last_seen_at: string; revoked_at: string | null }>;
  audit: AuditRow[];
}

export interface AuditRow {
  id: string;
  actor_email: string;
  action: string;
  target_type: string;
  target_id: string | null;
  target_label: string | null;
  details_json: string | null;
  created_at: string;
}

export const readAccountDetail = async (db: D1Database, id: string): Promise<AdminAccountDetail | null> => {
  const account = await db.prepare(
    `${accountSelect('a.admin_note, a.locked_at, ')} WHERE a.id = ?`,
  ).bind(id).first<AdminAccountDetail['account']>();
  if (!account) return null;
  const [sessions, audit] = await Promise.all([
    db.prepare(
      `SELECT id, device_label, created_at, last_seen_at, revoked_at FROM couple_sessions
        WHERE couple_id = ? ORDER BY COALESCE(revoked_at, '9999') DESC, last_seen_at DESC LIMIT 30`,
    ).bind(id).all<AdminAccountDetail['sessions'][number]>(),
    db.prepare('SELECT * FROM admin_audit_log WHERE target_id = ? ORDER BY created_at DESC LIMIT 50').bind(id).all<AuditRow>(),
  ]);
  return { account, sessions: sessions.results, audit: audit.results };
};

export const listAudit = async (
  db: D1Database,
  options: { targetType?: string; action?: string; limit?: number; before?: string },
): Promise<AuditRow[]> => {
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (options.targetType) {
    conditions.push('target_type = ?');
    params.push(options.targetType);
  }
  if (options.action) {
    conditions.push('action LIKE ?');
    params.push(`${options.action.replace(/[%_]/g, '')}%`);
  }
  if (options.before) {
    conditions.push('created_at < ?');
    params.push(options.before);
  }
  const where = conditions.length ? ` WHERE ${conditions.join(' AND ')}` : '';
  const limit = Math.max(1, Math.min(200, Math.floor(options.limit ?? 100)));
  const rows = await db.prepare(`SELECT * FROM admin_audit_log${where} ORDER BY created_at DESC LIMIT ?`)
    .bind(...params, limit).all<AuditRow>();
  return rows.results;
};
