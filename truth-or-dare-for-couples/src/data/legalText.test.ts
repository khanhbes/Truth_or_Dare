import assert from 'node:assert/strict';
import test from 'node:test';
import { BACKUP_RETENTION } from '../../functions/_shared/backup';
import { SESSION_IDLE_LIMIT_MS } from '../../functions/_shared/sessions';
import { LEGAL_CONTACT, LEGAL_DOCUMENTS, PRIVACY_POLICY, TERMS_OF_USE, legalDocumentForPath } from './legalText';

const DAY = 24 * 60 * 60 * 1000;
const textOf = (value: unknown) => JSON.stringify(value);

test('each document has its own address', () => {
  assert.equal(legalDocumentForPath('/rieng-tu'), PRIVACY_POLICY);
  assert.equal(legalDocumentForPath('/dieu-khoan/'), TERMS_OF_USE);
  assert.equal(legalDocumentForPath('/'), null);
  assert.equal(legalDocumentForPath('/admin'), null);
  assert.equal(new Set(LEGAL_DOCUMENTS.map((document) => document.path)).size, LEGAL_DOCUMENTS.length);
});

test('the only address in the text is the contact the owner fills in', () => {
  const emails = textOf(LEGAL_DOCUMENTS).match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g) ?? [];
  assert.ok(emails.every((email) => LEGAL_CONTACT.includes(email)), emails.join(', '));
  assert.ok(textOf(PRIVACY_POLICY).includes(LEGAL_CONTACT));
});

test('the privacy page states the retention the code uses', () => {
  const text = textOf(PRIVACY_POLICY);
  const [daily, weekly] = BACKUP_RETENTION;
  assert.equal(daily.maxAgeMs, 30 * DAY);
  assert.equal(weekly.maxAgeMs, 12 * 7 * DAY);
  assert.match(text, /hằng ngày giữ 30 ngày/);
  assert.match(text, /hằng tuần giữ 12 tuần/);
  assert.equal(SESSION_IDLE_LIMIT_MS, 180 * DAY);
  assert.match(text, /180 ngày không dùng/);
});

test('the privacy page says what the admin cannot see, and that play numbers carry no name', () => {
  const text = textOf(PRIVACY_POLICY);
  assert.match(text, /không hiện lá nào hai bạn đã mở/);
  assert.match(text, /không có tên, tài khoản, mã thiết bị hay nội dung lá/);
  assert.match(textOf(TERMS_OF_USE), /18 tuổi/);
});
