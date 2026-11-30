import assert from 'node:assert/strict';
import test from 'node:test';
import { ACCOUNT_DELETION_STEPS, accountAssetPrefix } from './accountDeletion';
import { generateTemporaryPin, vietnamDayStart } from './adminAccounts';
import { ACCOUNT_BACKUP_TABLES } from './backup';
import { coupleNameKey, normalizeCoupleName } from './coupleName';
import { ADDED_COLUMNS, COUPLE_TABLES, vietnamDay } from './coupleSchema';
import { medianFromBuckets } from './metrics';
import {
  describeDevice,
  hashSessionToken,
  isDeviceId,
  isLegacyCoupleId,
  isSessionToken,
  newSessionToken,
  readCookie,
  readDeviceId,
  readSessionToken,
} from './sessions';

const tablesIn = (statements: readonly string[]): string[] =>
  statements.map((sql) => /CREATE TABLE IF NOT EXISTS (\w+)/.exec(sql)?.[1]).filter((name): name is string => Boolean(name));

test('deleting an account covers every table that holds account data', () => {
  const created = tablesIn(COUPLE_TABLES);
  const byAccount = created.filter((name) => name.startsWith('couple_'));
  const deleted = ACCOUNT_DELETION_STEPS.map((step) => step.table);
  assert.deepEqual([...byAccount].sort(), [...deleted].sort());
  assert.equal(deleted.at(-1), 'couple_accounts', 'the account row goes last');
  assert.equal(accountAssetPrefix('couple-1'), 'couple-assets/couple-1/');
});

test('backups keep accounts and their decks, never sessions or login counters', () => {
  for (const table of ['couple_accounts', 'couple_catalogs', 'couple_assets', 'admin_audit_log']) {
    assert.ok((ACCOUNT_BACKUP_TABLES as readonly string[]).includes(table), table);
  }
  for (const table of ['couple_sessions', 'couple_login_devices', 'couple_login_windows', 'rate_limits']) {
    assert.ok(!(ACCOUNT_BACKUP_TABLES as readonly string[]).includes(table), table);
  }
});

test('new account columns all have defaults or allow NULL, so ADD COLUMN works on old rows', () => {
  for (const [table, columns] of Object.entries(ADDED_COLUMNS)) {
    for (const [name, definition] of columns) {
      assert.ok(!/NOT NULL/.test(definition) || /DEFAULT/.test(definition), `${table}.${name}`);
    }
  }
});

test('session tokens are long random strings and only their hash is stored', async () => {
  const first = newSessionToken();
  const second = newSessionToken();
  assert.ok(isSessionToken(first));
  assert.notEqual(first, second);
  const hash = await hashSessionToken(first);
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.notEqual(hash, await hashSessionToken(second));
  assert.ok(!hash.includes(first));
  assert.equal(isSessionToken('couple-123'), false);
  assert.equal(isSessionToken(''), false);
});

test('the session comes from the cookie, or from a bearer token for the app', () => {
  const token = newSessionToken();
  const fromCookie = new Request('https://x.test/api/couple/session', { headers: { cookie: `a=1; tod_couple_session=${token}` } });
  assert.equal(readSessionToken(fromCookie), token);
  const fromHeader = new Request('https://x.test/api/couple/session', { headers: { authorization: `Bearer ${token}` } });
  assert.equal(readSessionToken(fromHeader), token);
  const bad = new Request('https://x.test/api/couple/session', { headers: { cookie: 'tod_couple_session=%E0%A4%A' } });
  assert.equal(readCookie(bad, 'tod_couple_session'), null, 'a broken cookie is ignored, not thrown');
  assert.equal(readSessionToken(bad), null);
});

test('devices get an id that sticks; old account cookies are recognised', () => {
  const fresh = readDeviceId(new Request('https://x.test/'));
  assert.equal(fresh.isNew, true);
  assert.ok(isDeviceId(fresh.id));
  const known = readDeviceId(new Request('https://x.test/', { headers: { cookie: `tod_device_id=${fresh.id}` } }));
  assert.deepEqual(known, { id: fresh.id, isNew: false });
  assert.ok(isLegacyCoupleId(`couple-${crypto.randomUUID()}`));
  assert.equal(isLegacyCoupleId('couple-../../x'), false);
});

test('device labels stay coarse', () => {
  assert.equal(describeDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'), 'iPhone · Safari');
  assert.equal(describeDevice('Mozilla/5.0 (Linux; Android 15; SM-S928B) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36'), 'Android · Chrome');
  assert.equal(describeDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36 Edg/131.0'), 'Windows · Edge');
  assert.equal(describeDevice(null, 'app'), 'App');
  assert.equal(describeDevice(null), 'Thiết bị khác');
});

test('names match without regard to case, Vietnamese letters included', () => {
  assert.equal(coupleNameKey('Cặp Thử'), coupleNameKey('CẶP THỬ'));
  assert.equal(coupleNameKey('Đại & Ngọc'), coupleNameKey('ĐẠI & NGỌC'));
  // The same letters typed as base letter + combining marks, as some keyboards do.
  assert.equal(coupleNameKey('Cặp Thử'.normalize('NFD')), coupleNameKey('Cặp Thử'));
  assert.equal(coupleNameKey('  Cặp   Thử '), 'cặp thử');
  assert.notEqual(coupleNameKey('Cặp Thử'), coupleNameKey('Cap Thu'), 'other accents make another name');
  assert.equal(normalizeCoupleName('  Cặp\n Thử '.normalize('NFD')), 'Cặp Thử');
  assert.equal(normalizeCoupleName('A'), null);
  assert.equal(normalizeCoupleName(42), null);
});

test('temporary PINs are 6 digits', () => {
  for (let index = 0; index < 50; index += 1) assert.match(generateTemporaryPin(), /^\d{6}$/);
});

test('days are counted in Vietnam time', () => {
  // 18:30 UTC on 30/11 is already 1/12 in Vietnam.
  assert.equal(vietnamDay(Date.parse('2026-11-30T18:30:00.000Z')), '2026-12-01');
  assert.equal(vietnamDay(Date.parse('2026-11-30T16:59:00.000Z')), '2026-11-30');
  assert.equal(vietnamDayStart('2026-12-01'), '2026-11-30T17:00:00.000Z');
});

test('the median game length comes from the 5-minute buckets', () => {
  assert.equal(medianFromBuckets([]), null);
  assert.equal(medianFromBuckets([{ bucket: 70, games: 1 }]), 70);
  assert.equal(medianFromBuckets([{ bucket: 40, games: 2 }, { bucket: 70, games: 5 }, { bucket: 90, games: 1 }]), 70);
  assert.equal(medianFromBuckets([{ bucket: 65, games: 2 }, { bucket: 40, games: 3 }]), 40);
});

test('migration 0005 creates every table the API creates on first use', async () => {
  const { readFileSync } = await import('node:fs');
  const migration = readFileSync(new URL('../../migrations/0005_release_and_rotation.sql', import.meta.url), 'utf8');
  const earlier = ['couple_accounts', 'couple_login_attempts', 'couple_catalogs', 'couple_assets'];
  for (const table of tablesIn(COUPLE_TABLES).filter((name) => !earlier.includes(name))) {
    assert.ok(migration.includes(`CREATE TABLE IF NOT EXISTS ${table} (`), table);
  }
});
