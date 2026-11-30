-- Release preparation (2026-12): sessions, login protection, admin log, account and play numbers.
-- The API creates the same tables on first use (functions/_shared/coupleSchema.ts), so applying
-- this migration before or after a deploy is safe. Columns added to older tables
-- (couple_accounts.status, login_count, last_seen_at, pin_reset_required, admin_note, locked_*,
-- name_key, card_history, games_played, couple_assets.backed_up_at) are added by the API only:
-- SQLite has no ADD COLUMN IF NOT EXISTS.

CREATE TABLE IF NOT EXISTS couple_sessions (
    id TEXT PRIMARY KEY,
    couple_id TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    device_id TEXT,
    device_label TEXT,
    created_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL,
    revoked_at TEXT
  );

CREATE INDEX IF NOT EXISTS idx_couple_sessions_couple ON couple_sessions(couple_id);

CREATE TABLE IF NOT EXISTS couple_login_devices (
    couple_name TEXT NOT NULL COLLATE NOCASE,
    device_id TEXT NOT NULL,
    failed_count INTEGER NOT NULL DEFAULT 0,
    locked_until TEXT,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (couple_name, device_id)
  );

CREATE TABLE IF NOT EXISTS couple_login_windows (
    couple_name TEXT PRIMARY KEY COLLATE NOCASE,
    window_start TEXT NOT NULL,
    failed_count INTEGER NOT NULL DEFAULT 0,
    last_failed_at TEXT,
    updated_at TEXT NOT NULL
  );

CREATE TABLE IF NOT EXISTS rate_limits (
    bucket TEXT PRIMARY KEY,
    window_start TEXT NOT NULL,
    count INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

CREATE TABLE IF NOT EXISTS admin_audit_log (
    id TEXT PRIMARY KEY,
    actor_email TEXT NOT NULL,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT,
    target_label TEXT,
    details_json TEXT,
    created_at TEXT NOT NULL
  );

CREATE INDEX IF NOT EXISTS idx_admin_audit_created ON admin_audit_log(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_admin_audit_target ON admin_audit_log(target_id, created_at DESC);

CREATE TABLE IF NOT EXISTS account_stats_daily (
    day TEXT PRIMARY KEY,
    registrations INTEGER NOT NULL DEFAULT 0,
    logins INTEGER NOT NULL DEFAULT 0,
    failed_logins INTEGER NOT NULL DEFAULT 0,
    locked_devices INTEGER NOT NULL DEFAULT 0,
    deletions INTEGER NOT NULL DEFAULT 0
  );

CREATE TABLE IF NOT EXISTS card_stats_daily (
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
  );

CREATE TABLE IF NOT EXISTS game_stats_daily (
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
  );

CREATE TABLE IF NOT EXISTS game_minutes_daily (
    day TEXT NOT NULL,
    bucket INTEGER NOT NULL,
    games INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (day, bucket)
  );
