import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_GUIDE_FEATURES,
  RULES_GUIDE,
  pickGuideText,
  selectGuideTabs,
  splitEmphasis,
  type GuideBlock,
  type GuideContext,
  type GuideFeature,
  type ShownGuideBlock,
  type ShownGuideTab,
} from './rulesGuide';

const web: GuideContext = { platform: 'web', features: new Set(ALL_GUIDE_FEATURES) };
const bareApp: GuideContext = { platform: 'app', features: new Set<GuideFeature>() };

/** Every visible string of a selected guide, in order. */
const textsOf = (tabs: ShownGuideTab[]): string[] => {
  const out: string[] = [];
  const walk = (block: ShownGuideBlock) => {
    switch (block.kind) {
      case 'lead': out.push(block.text); break;
      case 'scene':
        out.push(block.title, block.text);
        block.chips?.forEach((chip) => out.push(chip.label));
        break;
      case 'tools': out.push(block.title); block.items.forEach((item) => out.push(item.title, item.text ?? '')); break;
      case 'prices': block.items.forEach((item) => out.push(item.title, item.cost, item.text ?? '')); break;
      case 'outfits': out.push(block.title); block.people.forEach((person) => out.push(person.name, ...person.outer, ...person.inner)); break;
      case 'note': out.push(block.text); break;
      case 'golden': out.push(block.title, ...block.lines); break;
      case 'keys': out.push(block.title); block.items.forEach((item) => out.push(item.key, item.text)); break;
      default: break;
    }
  };
  tabs.forEach((tab) => { out.push(tab.label); tab.blocks.forEach(walk); });
  return out;
};

const wordCount = (texts: string[]): number =>
  texts.join(' ').replace(/\*\*/g, '').split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;

test('the web shows the four tabs with every feature', () => {
  const tabs = selectGuideTabs(web);
  assert.deepEqual(tabs.map((tab) => tab.id), ['overview', 'penalty', 'stars', 'safety']);
  const text = textsOf(tabs).join('\n');
  for (const phrase of ['Phím tắt', 'Bất ngờ ở 25 · 50 · 75%', 'Đoán ý nhau', 'Rút 2 chọn 1', 'Chọn lá cuối', 'phím H', 'Hoàn tác', 'giữ đồ lót']) {
    assert.ok(text.includes(phrase), `web guide is missing "${phrase}"`);
  }
});

test('an app without the extra features never mentions them', () => {
  const tabs = selectGuideTabs(bareApp);
  assert.equal(tabs.length, 4, 'every tab still has content');
  const text = textsOf(tabs).join('\n');
  for (const phrase of [
    'Phím tắt', 'phím', 'Bất ngờ', 'Đoán ý nhau', 'Hoàn tác', 'Lá nhẹ hơn', 'Ẩn nhanh', 'Phòng tối', 'Tạm dừng',
    'Have Sex', 'Rút 2 chọn 1', 'Chọn nhóm', 'Tăng khó', 'Đổi lá', 'Lật lá cuối', 'giữ đồ lót',
  ]) {
    assert.ok(!text.toLowerCase().includes(phrase.toLowerCase()), `bare app guide mentions "${phrase}"`);
  }
  assert.ok(text.includes('Khép ván'));
  assert.ok(text.includes('Chơi Bộ Tư thế tới khi muốn dừng'));
  // The star tab still says what stars are, even with nothing to buy yet.
  assert.ok(text.includes('Lá mấy ★, nhận mấy ★'));
});

test('each feature switches on its own parts only', () => {
  const withFeatures = (...features: GuideFeature[]) =>
    textsOf(selectGuideTabs({ platform: 'app', features: new Set(features) })).join('\n');
  assert.ok(withFeatures('quickHide').includes('bật ở Thiết lập'));
  assert.ok(!withFeatures('quickHide').includes('phím H'), 'the app has no keyboard');
  assert.ok(withFeatures('pause').includes('Tạm dừng'));
  assert.ok(withFeatures('finalChoice').includes('Ba lá Have Sex úp'));
  assert.ok(withFeatures('finalChoice').includes('Lật lá cuối'));
  assert.ok(withFeatures('events').includes('Đoán ý nhau'));
  assert.ok(withFeatures('gameOptions').includes('giữ đồ lót'));
  assert.ok(!withFeatures('shortcuts').includes('Phím tắt'), 'shortcuts are web-only');
});

test('the scenes of "Cách chơi" are numbered in the order a platform shows them', () => {
  const steps = (context: GuideContext) => selectGuideTabs(context)[0].blocks
    .filter((block) => block.kind === 'scene')
    .map((block) => (block.kind === 'scene' ? `${block.step}:${block.scene}` : ''));
  assert.deepEqual(steps(web), ['1:draw', '2:fill', '3:heat', '4:undress', '5:events', '6:unlock', '7:finale']);
  assert.deepEqual(steps(bareApp), ['1:draw', '2:fill', '3:heat', '4:undress', '5:unlock', '6:finale']);
  // Other tabs are not numbered.
  const penalty = selectGuideTabs(web)[1].blocks.find((block) => block.kind === 'scene');
  assert.equal(penalty?.kind === 'scene' ? penalty.step : 'missing', undefined);
});

test('the guide stays short: one short line per picture, a few words per button', () => {
  const tabs = selectGuideTabs(web);
  const plain = (text: string) => text.replace(/\*\*/g, '');
  for (const tab of tabs) {
    for (const block of tab.blocks) {
      if (block.kind === 'scene') {
        assert.ok(block.title.length <= 32, `scene title too long: "${block.title}"`);
        assert.ok(plain(block.text).length <= 64, `scene text too long: "${block.text}"`);
        block.chips?.forEach((chip) => assert.ok(chip.label.length <= 16, `chip too long: "${chip.label}"`));
      }
      if (block.kind === 'tools') block.items.forEach((item) => assert.ok((item.text ?? '').length <= 28, `tool text too long: "${item.text}"`));
      if (block.kind === 'prices') block.items.forEach((item) => assert.ok((item.text ?? '').length <= 28, `price text too long: "${item.text}"`));
      if (block.kind === 'note') assert.ok(plain(block.text).length <= 64, `note too long: "${block.text}"`);
      if (block.kind === 'golden') block.lines.forEach((line) => assert.ok(line.length <= 48, `golden line too long: "${line}"`));
    }
  }
  // Words as Vietnamese writes them, one syllable each. The six-tab guide before had 1,762;
  // this one stays under 20% of that.
  const budget = Math.round(1762 * 0.2);
  const words = wordCount(textsOf(tabs));
  assert.ok(words <= budget, `the whole web guide has ${words} words; keep it under ${budget}`);
});

test('every ** emphasis is closed', () => {
  const all: string[] = [];
  const pushText = (value: unknown) => {
    if (typeof value === 'string') all.push(value);
    else if (Array.isArray(value)) value.forEach((v) => all.push(typeof v === 'string' ? v : v.text));
  };
  const collect = (block: GuideBlock) => {
    if (block.kind === 'lead' || block.kind === 'note') pushText(block.text);
    if (block.kind === 'scene') {
      pushText(block.title);
      pushText(block.text);
    }
    if (block.kind === 'tools') block.items.forEach((item) => pushText(item.text));
  };
  RULES_GUIDE.forEach((tab) => tab.blocks.forEach(collect));
  assert.ok(all.length > 10);
  for (const text of all) assert.equal((text.match(/\*\*/g) ?? []).length % 2, 0, `unbalanced ** in "${text}"`);
});

test('splitEmphasis and pickGuideText', () => {
  assert.deepEqual(splitEmphasis('a **b** c'), [{ text: 'a ', strong: false }, { text: 'b', strong: true }, { text: ' c', strong: false }]);
  assert.deepEqual(splitEmphasis('**x**'), [{ text: 'x', strong: true }]);
  assert.deepEqual(splitEmphasis('no ** close'), [{ text: 'no ** close', strong: false }]);
  assert.equal(pickGuideText([{ feature: 'events', text: 'A' }, { text: 'B' }], bareApp), 'B');
  assert.equal(pickGuideText([{ feature: 'events', text: 'A' }], bareApp), null);
  assert.equal(pickGuideText('plain', bareApp), 'plain');
});
