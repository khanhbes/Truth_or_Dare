import type { CloudflareEnv } from './types';
import { createId, sha256Hex } from './http';
import { readCatalog } from './catalog';
import { ensureCoupleSchema } from './coupleSchema';

export type BackupKind = 'daily' | 'weekly' | 'manual' | 'pre_restore';

/**
 * Tables copied whole into the `accounts` part of a snapshot (schema 2), when
 * they exist. Sessions and login counters are left out: they are short-lived
 * and a session table would only hold token hashes nobody needs back.
 */
export const ACCOUNT_BACKUP_TABLES = [
  'couple_accounts',
  'couple_catalogs',
  'couple_assets',
  'admin_audit_log',
  'couple_entitlements',
  'payment_orders',
  'gift_codes',
  'promotions',
  'promotion_redemptions',
  'sales_items',
  'sales_config',
  'announcements',
] as const;

/** Images of couple accounts copied to the backup bucket per run; the rest wait for the next run. */
export const ACCOUNT_IMAGES_PER_RUN = 100;

export interface AccountsBackup {
  tables: Record<string, Record<string, unknown>[]>;
}

export interface BackupSnapshot {
  format: 'truth-or-dare-cloud-backup';
  /** 1: catalog and revisions only; 2: also couple accounts and sales. */
  schemaVersion: 1 | 2;
  createdAt: string;
  kind: BackupKind;
  catalog: Awaited<ReturnType<typeof readCatalog>>;
  revisions: unknown[];
  accounts?: AccountsBackup;
  checksums: { catalog: string; revisions: string; accounts?: string };
}

export const readAccountsBackup = async (db: D1Database): Promise<AccountsBackup> => {
  const listed = await db.prepare(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name IN (${ACCOUNT_BACKUP_TABLES.map(() => '?').join(', ')})`,
  ).bind(...ACCOUNT_BACKUP_TABLES).all<{ name: string }>();
  const present = new Set(listed.results.map((row) => row.name));
  const tables: AccountsBackup['tables'] = {};
  for (const table of ACCOUNT_BACKUP_TABLES) {
    if (!present.has(table)) continue;
    tables[table] = (await db.prepare(`SELECT * FROM ${table}`).all<Record<string, unknown>>()).results;
  }
  return { tables };
};

/**
 * Copies couple images not yet in the backup bucket (same key there), a
 * limited number per run. New uploads are copied right away by the API.
 */
export const mirrorAccountImages = async (
  env: CloudflareEnv,
  limit = ACCOUNT_IMAGES_PER_RUN,
): Promise<{ copied: number; missing: number }> => {
  const rows = await env.DB.prepare(
    'SELECT couple_id, sha256, r2_key, mime_type FROM couple_assets WHERE backed_up_at IS NULL LIMIT ?',
  ).bind(limit).all<{ couple_id: string; sha256: string; r2_key: string; mime_type: string }>();
  let copied = 0;
  let missing = 0;
  for (const row of rows.results) {
    const object = await env.CARD_ASSETS.get(row.r2_key);
    const stamp = new Date().toISOString();
    if (!object) {
      missing += 1;
      // Gone from the asset bucket: nothing to copy; marking it stops endless retries.
      await env.DB.prepare('UPDATE couple_assets SET backed_up_at = ? WHERE couple_id = ? AND sha256 = ?')
        .bind(`missing:${stamp}`, row.couple_id, row.sha256).run();
      continue;
    }
    await env.CARD_BACKUPS.put(row.r2_key, await object.arrayBuffer(), { httpMetadata: { contentType: row.mime_type } });
    await env.DB.prepare('UPDATE couple_assets SET backed_up_at = ? WHERE couple_id = ? AND sha256 = ?')
      .bind(stamp, row.couple_id, row.sha256).run();
    copied += 1;
  }
  return { copied, missing };
};

export const createCatalogBackup = async (
  env: CloudflareEnv,
  kind: BackupKind,
  forcedId?: string,
): Promise<{ id: string; key: string; snapshot: BackupSnapshot }> => {
  await ensureCoupleSchema(env.DB);
  const catalog = await readCatalog(env);
  const accounts = await readAccountsBackup(env.DB);
  const id = forcedId ?? createId(`backup-${kind}`);
  const now = new Date().toISOString();
  const prefix = kind === 'weekly' ? 'snapshots/weekly' :
    kind === 'daily' ? 'snapshots/daily' : `snapshots/${kind}`;
  const key = `${prefix}/${now.slice(0, 10)}/${id}.json`;
  const revisions = await env.DB.prepare(
    `SELECT id, dataset_revision, entity_type, entity_id, operation,
            before_json, after_json, actor_email, created_at
       FROM catalog_revisions ORDER BY dataset_revision`,
  ).all();
  const encoder = new TextEncoder();
  const checksums = {
    catalog: await sha256Hex(encoder.encode(JSON.stringify(catalog)).buffer),
    revisions: await sha256Hex(encoder.encode(JSON.stringify(revisions.results)).buffer),
    accounts: await sha256Hex(encoder.encode(JSON.stringify(accounts)).buffer),
  };
  const snapshot: BackupSnapshot = {
    format: 'truth-or-dare-cloud-backup',
    schemaVersion: 2,
    createdAt: now,
    kind,
    catalog,
    revisions: revisions.results,
    accounts,
    checksums,
  };
  await env.DB.prepare(
    `INSERT INTO backup_runs
      (id, kind, dataset_revision, r2_key, status, created_at)
     VALUES (?, ?, ?, ?, 'running', ?)`,
  ).bind(id, kind, catalog.datasetRevision, key, now).run();
  try {
    await env.CARD_BACKUPS.put(key, JSON.stringify(snapshot), {
      httpMetadata: { contentType: 'application/json; charset=utf-8' },
      customMetadata: {
        datasetRevision: String(catalog.datasetRevision),
        backupKind: kind,
      },
    });
    await env.DB.batch([
      env.DB.prepare(
        `UPDATE backup_runs SET status = 'completed', completed_at = ? WHERE id = ?`,
      ).bind(new Date().toISOString(), id),
      env.DB.prepare(
        'UPDATE catalog_meta SET last_backup_at = ? WHERE singleton = 1',
      ).bind(now),
    ]);
  } catch (error) {
    await env.DB.prepare(
      `UPDATE backup_runs SET status = 'failed', error = ?, completed_at = ? WHERE id = ?`,
    ).bind(String(error), new Date().toISOString(), id).run();
    throw error;
  }
  return { id, key, snapshot };
};

const listAll = async (bucket: R2Bucket, prefix: string): Promise<R2Object[]> => {
  const objects: R2Object[] = [];
  let cursor: string | undefined;
  do {
    const listed = await bucket.list({ prefix, cursor, limit: 1000 });
    objects.push(...listed.objects);
    cursor = listed.truncated ? listed.cursor : undefined;
  } while (cursor);
  return objects;
};

/** How long snapshots stay. The privacy page (src/data/legalText.ts) states the same. */
export const BACKUP_RETENTION = [
  { prefix: 'snapshots/daily/', maxAgeMs: 30 * 24 * 60 * 60 * 1000 },
  { prefix: 'snapshots/weekly/', maxAgeMs: 12 * 7 * 24 * 60 * 60 * 1000 },
] as const;

export const pruneBackups = async (env: CloudflareEnv, now = Date.now()): Promise<number> => {
  let removed = 0;
  for (const policy of BACKUP_RETENTION) {
    const objects = await listAll(env.CARD_BACKUPS, policy.prefix);
    const expired = objects.filter((object) => now - object.uploaded.getTime() > policy.maxAgeMs);
    for (let index = 0; index < expired.length; index += 1000) {
      const keys = expired.slice(index, index + 1000).map((object) => object.key);
      if (keys.length) {
        await env.CARD_BACKUPS.delete(keys);
        removed += keys.length;
      }
    }
  }
  return removed;
};
