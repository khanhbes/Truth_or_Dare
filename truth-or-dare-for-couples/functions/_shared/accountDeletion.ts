/// <reference types="@cloudflare/workers-types" />

import { coupleNameKey } from './coupleName';

/**
 * What deleting a couple account removes. Kept as plain data so a test can
 * check that every table holding the account's data is covered.
 *
 * Images live under `couple-assets/<id>/` in the asset bucket and, once
 * backed up, under the same key in the backup bucket. Daily and weekly
 * snapshots keep a copy until they expire (30 days and 12 weeks); the privacy
 * page says so.
 */

export interface DeletionStep {
  table: string;
  /** Column matched against the account id, or against the name and its key (coupleName.ts). */
  column: string;
  by: 'id' | 'name';
}

export const ACCOUNT_DELETION_STEPS: readonly DeletionStep[] = [
  { table: 'couple_catalogs', column: 'couple_id', by: 'id' },
  { table: 'couple_assets', column: 'couple_id', by: 'id' },
  { table: 'couple_sessions', column: 'couple_id', by: 'id' },
  { table: 'couple_login_attempts', column: 'couple_name', by: 'name' },
  { table: 'couple_login_devices', column: 'couple_name', by: 'name' },
  { table: 'couple_login_windows', column: 'couple_name', by: 'name' },
  // The account row goes last, so a failure part-way leaves it in place to try again.
  { table: 'couple_accounts', column: 'id', by: 'id' },
];

export const accountAssetPrefix = (coupleId: string): string => `couple-assets/${coupleId}/`;

export const buildAccountDeletion = (
  db: D1Database,
  account: { id: string; couple_name: string },
): D1PreparedStatement[] => ACCOUNT_DELETION_STEPS.map((step) => db.prepare(
  step.by === 'name'
    ? `DELETE FROM ${step.table} WHERE ${step.column} IN (?, ?)`
    : `DELETE FROM ${step.table} WHERE ${step.column} = ?`,
).bind(...(step.by === 'name' ? [account.couple_name, coupleNameKey(account.couple_name)] : [account.id])));

const deletePrefix = async (bucket: R2Bucket, prefix: string): Promise<number> => {
  let removed = 0;
  let cursor: string | undefined;
  do {
    const listed = await bucket.list({ prefix, cursor, limit: 1000 });
    const keys = listed.objects.map((object) => object.key);
    if (keys.length) {
      await bucket.delete(keys);
      removed += keys.length;
    }
    cursor = listed.truncated ? listed.cursor : undefined;
  } while (cursor);
  return removed;
};

/** Removes the account's images from both buckets, then every row. */
export const deleteCoupleAccount = async (
  env: { DB: D1Database; CARD_ASSETS: R2Bucket; CARD_BACKUPS: R2Bucket },
  account: { id: string; couple_name: string },
  extraStatements: D1PreparedStatement[] = [],
): Promise<{ images: number }> => {
  const prefix = accountAssetPrefix(account.id);
  const images = await deletePrefix(env.CARD_ASSETS, prefix);
  await deletePrefix(env.CARD_BACKUPS, prefix);
  await env.DB.batch([...buildAccountDeletion(env.DB, account), ...extraStatements]);
  return { images };
};
