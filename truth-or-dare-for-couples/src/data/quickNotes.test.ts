import assert from 'node:assert/strict';
import test from 'node:test';
import {
  QUICK_NOTES_DEFAULT_LINES,
  QUICK_NOTES_KEY,
  QUICK_NOTES_MAX_LENGTH,
  defaultQuickNotes,
  formatNoteDate,
  readQuickNotes,
  writeQuickNotes,
} from './quickNotes';

const memoryStorage = () => {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => { items.set(key, value); },
    items,
  };
};

test('the date reads like a Vietnamese notes app', () => {
  assert.equal(formatNoteDate(new Date(2026, 10, 29)), 'Chủ Nhật, 29 tháng 11');
  assert.equal(formatNoteDate(new Date(2026, 10, 28)), 'Thứ Bảy, 28 tháng 11');
  assert.equal(formatNoteDate(new Date(2027, 0, 4)), 'Thứ Hai, 4 tháng 1');
});

test('the first opening shows the everyday lines', () => {
  const storage = memoryStorage();
  assert.equal(readQuickNotes(storage), defaultQuickNotes());
  assert.equal(defaultQuickNotes().split('\n').length, QUICK_NOTES_DEFAULT_LINES.length);
});

test('what was typed comes back, and an emptied note stays empty', () => {
  const storage = memoryStorage();
  writeQuickNotes('Mua pin\nGọi cho bà', storage);
  assert.equal(storage.items.get(QUICK_NOTES_KEY), 'Mua pin\nGọi cho bà');
  assert.equal(readQuickNotes(storage), 'Mua pin\nGọi cho bà');
  writeQuickNotes('', storage);
  assert.equal(readQuickNotes(storage), '');
});

test('a note is capped, and broken storage never throws', () => {
  const storage = memoryStorage();
  writeQuickNotes('x'.repeat(QUICK_NOTES_MAX_LENGTH + 50), storage);
  assert.equal(readQuickNotes(storage).length, QUICK_NOTES_MAX_LENGTH);
  const broken = {
    getItem: () => { throw new Error('blocked'); },
    setItem: () => { throw new Error('blocked'); },
  };
  assert.equal(readQuickNotes(broken), defaultQuickNotes());
  assert.doesNotThrow(() => writeQuickNotes('a', broken));
  assert.equal(readQuickNotes(null), defaultQuickNotes());
});
