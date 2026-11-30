/// <reference types="@cloudflare/workers-types" />

import { coupleNameKey } from './coupleName';

/**
 * Tables and columns of couple accounts, sessions, login protection, admin
 * logs and anonymous play numbers.
 *
 * CI deploys without running D1 migrations, so the API creates what is missing
 * on first use, once per isolate. `migrations/0005_release_and_rotation.sql`
 * holds the same tables for local work; new columns are only added here,
 * because SQLite has no "ADD COLUMN IF NOT EXISTS".
 */

export const COUPLE_TABLES: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS couple_accounts (
    id TEXT PRIMARY KEY,
    couple_name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    pin_hash TEXT NOT NULL,
    unlocked_cards TEXT NOT NULL DEFAULT '[]',
    total_cards_opened INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    last_login_at TEXT NOT NULL,
    settings_json TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS couple_login_attempts (
    couple_name TEXT PRIMARY KEY COLLATE NOCASE,
    failed_count INTEGER NOT NULL DEFAULT 0,
    locked_until TEXT,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS couple_catalogs (
    couple_id TEXT PRIMARY KEY,
    json TEXT NOT NULL,
    revision INTEGER NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS couple_assets (
    couple_id TEXT NOT NULL,
    sha256 TEXT NOT NULL,
    r2_key TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (couple_id, sha256)
  )`,
  // One row per signed-in device. The cookie holds a random token; only its hash is stored.
  `CREATE TABLE IF NOT EXISTS couple_sessions (
    id TEXT PRIMARY KEY,
    couple_id TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    device_id TEXT,
    device_label TEXT,
    created_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL,
    revoked_at TEXT
  )`,
  'CREATE INDEX IF NOT EXISTS idx_couple_sessions_couple ON couple_sessions(couple_id)',
  // Wrong PINs per name and device: only that device is locked for a while.
  `CREATE TABLE IF NOT EXISTS couple_login_devices (
    couple_name TEXT NOT NULL COLLATE NOCASE,
    device_id TEXT NOT NULL,
    failed_count INTEGER NOT NULL DEFAULT 0,
    locked_until TEXT,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (couple_name, device_id)
  )`,
  // Wrong PINs per name across all devices in the current hour: attempts slow down, nobody is locked out.
  `CREATE TABLE IF NOT EXISTS couple_login_windows (
    couple_name TEXT PRIMARY KEY COLLATE NOCASE,
    window_start TEXT NOT NULL,
    failed_count INTEGER NOT NULL DEFAULT 0,
    last_failed_at TEXT,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS rate_limits (
    bucket TEXT PRIMARY KEY,
    window_start TEXT NOT NULL,
    count INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS admin_audit_log (
    id TEXT PRIMARY KEY,
    actor_email TEXT NOT NULL,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT,
    target_label TEXT,
    details_json TEXT,
    created_at TEXT NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS idx_admin_audit_created ON admin_audit_log(created_at DESC)',
  'CREATE INDEX IF NOT EXISTS idx_admin_audit_target ON admin_audit_log(target_id, created_at DESC)',
  // Counts per Vietnam calendar day; nothing in them points to an account.
  `CREATE TABLE IF NOT EXISTS account_stats_daily (
    day TEXT PRIMARY KEY,
    registrations INTEGER NOT NULL DEFAULT 0,
    logins INTEGER NOT NULL DEFAULT 0,
    failed_logins INTEGER NOT NULL DEFAULT 0,
    locked_devices INTEGER NOT NULL DEFAULT 0,
    deletions INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS card_stats_daily (
    day TEXT NOT NULL,
    card_id TEXT NOT NULL,
    shown INTEGER NOT NULL DEFAULT 0,
    completed INTEGER NOT NULL DEFAULT 0,
    skipped INTEGER NOT NULL DEFAULT 0,
    rerolled INTEGER NOT NULL DEFAULT 0,
    liked INTEGER NOT NULL DEFAULT 0,
    not_for_us INTEGER NOT NULL DEFAULT 0,
    broken INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (day, card_id)
  )`,
  `CREATE TABLE IF NOT EXISTS game_stats_daily (
    day TEXT NOT NULL,
    play_style TEXT NOT NULL,
    game_length TEXT NOT NULL,
    games INTEGER NOT NULL DEFAULT 0,
    minutes_total INTEGER NOT NULL DEFAULT 0,
    end_have_sex INTEGER NOT NULL DEFAULT 0,
    end_pink_complete INTEGER NOT NULL DEFAULT 0,
    end_no_cards INTEGER NOT NULL DEFAULT 0,
    end_manual INTEGER NOT NULL DEFAULT 0,
    end_abandoned INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (day, play_style, game_length)
  )`,
  `CREATE TABLE IF NOT EXISTS game_minutes_daily (
    day TEXT NOT NULL,
    bucket INTEGER NOT NULL,
    games INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (day, bucket)
  )`,
];

/** Columns added after the first release of each table. */
export const ADDED_COLUMNS: Readonly<Record<string, ReadonlyArray<readonly [string, string]>>> = {
  couple_accounts: [
    ['status', "TEXT NOT NULL DEFAULT 'active'"],
    ['locked_reason', 'TEXT'],
    ['locked_at', 'TEXT'],
    ['login_count', 'INTEGER NOT NULL DEFAULT 0'],
    ['last_seen_at', 'TEXT'],
    ['pin_reset_required', 'INTEGER NOT NULL DEFAULT 0'],
    ['admin_note', 'TEXT'],
    // Lookup key of couple_name (coupleName.ts); filled in for older rows by ensureCoupleSchema.
    ['name_key', 'TEXT'],
    // Xoay vòng (playHistoryStore.ts): card id → the last game it came up in, and the games so far.
    ['card_history', 'TEXT'],
    ['games_played', 'INTEGER NOT NULL DEFAULT 0'],
  ],
  couple_assets: [
    ['backed_up_at', 'TEXT'],
  ],
};

const addMissingColumns = async (db: D1Database, table: string, columns: ReadonlyArray<readonly [string, string]>) => {
  const info = await db.prepare(`PRAGMA table_info(${table})`).all<{ name: string }>();
  const present = new Set(info.results.map((row) => row.name));
  for (const [name, definition] of columns) {
    if (present.has(name)) continue;
    try {
      await db.prepare(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`).run();
    } catch (error) {
      // Another isolate added it a moment ago.
      if (!String(error).toLowerCase().includes('duplicate column')) throw error;
    }
  }
};

/**
 * Fills name_key for accounts made before it existed. Not unique in the
 * database, because two older accounts may differ only in the case of a
 * Vietnamese letter; registration and renaming check the key instead.
 */
const fillNameKeys = async (db: D1Database) => {
  await db.prepare('CREATE INDEX IF NOT EXISTS idx_couple_accounts_name_key ON couple_accounts(name_key)').run();
  const rows = await db.prepare('SELECT id, couple_name FROM couple_accounts WHERE name_key IS NULL LIMIT 200')
    .all<{ id: string; couple_name: string }>();
  if (!rows.results.length) return;
  await db.batch(rows.results.map((row) =>
    db.prepare('UPDATE couple_accounts SET name_key = ? WHERE id = ?').bind(coupleNameKey(row.couple_name), row.id)));
};

/**
 * The account a typed name belongs to. A key match comes first; NOCASE finds
 * accounts whose key is not filled in yet. If two older accounts share a key,
 * the one spelled exactly like this wins, then the oldest.
 */
export const findAccountByName = <T>(
  db: D1Database,
  columns: string,
  name: string,
  exceptId?: string,
): Promise<T | null> => db.prepare(
  `SELECT ${columns} FROM couple_accounts
    WHERE (name_key = ? OR couple_name = ? COLLATE NOCASE)${exceptId ? ' AND id <> ?' : ''}
    ORDER BY CASE WHEN couple_name = ? THEN 0 ELSE 1 END, created_at
    LIMIT 1`,
).bind(coupleNameKey(name), name, ...(exceptId ? [exceptId] : []), name).first<T>();

let ready: Promise<void> | null = null;

/** Idempotent; runs once per isolate and again after a failure. */
export const ensureCoupleSchema = (db: D1Database): Promise<void> => {
  ready ??= (async () => {
    await db.batch(COUPLE_TABLES.map((sql) => db.prepare(sql)));
    for (const [table, columns] of Object.entries(ADDED_COLUMNS)) await addMissingColumns(db, table, columns);
    await fillNameKeys(db);
  })().catch((error) => {
    ready = null;
    throw error;
  });
  return ready;
};

/** Calendar day in Vietnam (UTC+7), the day the admin pages count by. */
export const vietnamDay = (time = Date.now()): string =>
  new Date(time + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);

/** Adds to one counter of today's account numbers. */
export const bumpAccountStat = (
  db: D1Database,
  column: 'registrations' | 'logins' | 'failed_logins' | 'locked_devices' | 'deletions',
  time = Date.now(),
): D1PreparedStatement => db.prepare(
  `INSERT INTO account_stats_daily (day, ${column}) VALUES (?, 1)
   ON CONFLICT(day) DO UPDATE SET ${column} = ${column} + 1`,
).bind(vietnamDay(time));
