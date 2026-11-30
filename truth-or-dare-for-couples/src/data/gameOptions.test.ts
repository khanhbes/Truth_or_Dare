import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeProgressHint, describeSetup, hasLastSetup, LAST_SETUP_KEY, markLastSetup } from './gameOptions';

const memoryStorage = () => {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
};

test('a setup reads as one line: levels in order, length, limits', () => {
  assert.equal(
    describeSetup({ levels: ['passionate', 'gentle'], gameLength: 'short', limits: { excludedPositionFamilies: ['handjob'], keepUnderwear: true } }),
    'Nhẹ nhàng, Nồng nhiệt · Khoảng 40 phút · Bỏ Hand · Giữ đồ lót',
  );
  assert.equal(describeSetup({ levels: ['gentle', 'intimate', 'passionate'] }), 'Nhẹ nhàng, Thân mật, Nồng nhiệt · Khoảng 70 phút · Chưa đặt giới hạn');
});

test('"as last time" shows only after a game was started from Setup', () => {
  const storage = memoryStorage();
  assert.equal(hasLastSetup(storage), false);
  markLastSetup(storage);
  assert.equal(storage.getItem(LAST_SETUP_KEY), '1');
  assert.equal(hasLastSetup(storage), true);
});

test('broken storage never throws and never offers "as last time"', () => {
  const broken = {
    getItem: () => { throw new Error('denied'); },
    setItem: () => { throw new Error('denied'); },
  };
  assert.equal(hasLastSetup(broken), false);
  assert.doesNotThrow(() => markLastSetup(broken));
  assert.equal(hasLastSetup(null), false);
});

test('the hint under Tim Hồng says what is left before the Position deck', () => {
  assert.equal(describeProgressHint('standard', 40, 7), 'đầy thì mở Bộ Tư thế');
  assert.equal(describeProgressHint('standard', 100, 3), 'còn 3 món nữa là mở Bộ Tư thế');
  assert.equal(describeProgressHint('standard', 100, 0), 'đã đầy');
  assert.equal(describeProgressHint('consent', 100, 0), 'đã đầy');
  assert.equal(describeProgressHint('position', 60, 0), 'đầy thì tới lá cuối');
  assert.equal(describeProgressHint('position', 100, 0), 'đã đầy, tới lá cuối');
});

test('Biến tấu leads the setup line; Cổ điển adds nothing', async () => {
  const { describePlayStyle } = await import('./gameOptions');
  const base = { levels: ['gentle', 'intimate'] as const, gameLength: 'standard' as const };
  assert.equal(describeSetup({ ...base, levels: [...base.levels], playStyle: 'classic' }), 'Nhẹ nhàng, Thân mật · Khoảng 70 phút · Chưa đặt giới hạn');
  assert.equal(describeSetup({ ...base, levels: [...base.levels], playStyle: 'remix' }), 'Biến tấu · Nhẹ nhàng, Thân mật · Khoảng 70 phút · Chưa đặt giới hạn');
  assert.equal(describePlayStyle({ playStyle: 'remix', remix: { newEvents: true, partnerCards: false } }), 'Biến tấu · Sự kiện mới');
  assert.equal(describePlayStyle({ playStyle: 'remix', remix: { newEvents: false, partnerCards: true } }), 'Biến tấu · Lá tự viết cho nhau');
  assert.equal(describePlayStyle({ playStyle: 'remix', remix: { newEvents: false, partnerCards: false } }), 'Biến tấu · không thêm gì');
  assert.equal(describePlayStyle({}), '');
});
