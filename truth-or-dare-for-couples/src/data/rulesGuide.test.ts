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
      case 'section':
        out.push(block.title, ...(block.description ? [block.description] : []));
        block.blocks.forEach(walk);
        break;
      case 'flow': block.steps.forEach((s) => out.push(s.title, s.text)); break;
      case 'panels': block.items.forEach((i) => out.push(i.title, i.text)); break;
      case 'steps': out.push(...block.items); break;
      case 'terms': block.items.forEach((i) => out.push(i.term, i.text)); break;
      case 'facts': block.items.forEach((i) => out.push(i.title, i.text)); break;
      case 'iconList': block.items.forEach((i) => out.push(i.text)); break;
      case 'note': out.push(block.title, block.text); break;
      case 'notes': block.items.forEach((i) => out.push(i.title, i.text)); break;
      case 'callout': out.push(block.text); break;
      case 'meter': out.push(block.label); break;
      case 'levels': block.items.forEach((l) => out.push(l.name, l.meta, l.text, ...l.examples)); break;
      case 'table': out.push(...block.head.map((h) => h.text), ...block.rows.flat()); break;
      case 'outfits': block.people.forEach((p) => out.push(p.name, ...p.slots.flatMap((s) => [s.slot, s.after ?? '']))); break;
      case 'keys': block.items.forEach((k) => out.push(k.key, k.text)); break;
      default: break;
    }
  };
  tabs.forEach((tab) => { out.push(tab.label); tab.blocks.forEach(walk); });
  return out;
};

test('the web shows all six tabs with every feature', () => {
  const tabs = selectGuideTabs(web);
  assert.deepEqual(tabs.map((tab) => tab.id), ['overview', 'levels', 'progression', 'wardrobe', 'rewards', 'consent']);
  const text = textsOf(tabs).join('\n');
  for (const phrase of ['Phím tắt trên bàn chơi', 'Lượt sự kiện ở 25%, 50% và 75%', 'Rút 2 chọn 1 · 12★', 'Ba cách kết thúc ván', 'phím H', 'Hoàn tác']) {
    assert.ok(text.includes(phrase), `web guide is missing "${phrase}"`);
  }
  assert.ok(!text.includes('Rời app giữa ván'), 'web guide must not use the app wording');
});

test('an app without the extra features never mentions them', () => {
  const tabs = selectGuideTabs(bareApp);
  assert.equal(tabs.length, 6, 'every tab still has content');
  const text = textsOf(tabs).join('\n');
  for (const phrase of ['Phím tắt', 'phím', 'tab', 'sự kiện', 'Hoàn tác', 'Lá nhẹ hơn', 'Ẩn nhanh', '3 lá Have Sex', 'Rút 2 chọn 1', 'Chọn nhóm', 'Tăng khó', 'nhật ký', 'Tạm dừng']) {
    assert.ok(!text.toLowerCase().includes(phrase.toLowerCase()), `bare app guide mentions "${phrase}"`);
  }
  assert.ok(text.includes('Hai cách kết thúc ván'));
  assert.ok(text.includes('Chơi Bộ Tư thế tới khi hai bạn muốn khép ván'));
});

test('each feature switches on its own parts only', () => {
  const withFeature = (feature: GuideFeature) =>
    textsOf(selectGuideTabs({ platform: 'app', features: new Set([feature]) })).join('\n');
  assert.ok(withFeature('quickHide').includes('bật **Nút Ẩn nhanh** ở Thiết lập'));
  assert.ok(withFeature('pause').includes('Bỏ qua hoặc tạm dừng'));
  assert.ok(!withFeature('pause').includes('Không muốn làm thì bấm Bỏ qua, không cần giải thích.'));
  assert.ok(withFeature('finalChoice').includes('Ba cách kết thúc ván'));
  assert.ok(withFeature('closing').includes('Cách nào cũng có vài phút nghỉ'));
  assert.ok(withFeature('gameOptions').includes('Hỏi nhịp ở 50% Tim Hồng'));
  assert.ok(withFeature('gameOptions').includes('Giữ đồ lót'));
  assert.ok(!textsOf(selectGuideTabs(bareApp)).join('\n').includes('Giới hạn của hai bạn'));
  assert.ok(!withFeature('closing').includes('Phím tắt'), 'shortcuts are web-only');
});

test('every ** emphasis is closed', () => {
  const all: string[] = [];
  const collect = (block: GuideBlock) => {
    const pushText = (value: unknown) => {
      if (typeof value === 'string') all.push(value);
      else if (Array.isArray(value)) value.forEach((v) => all.push(typeof v === 'string' ? v : v.text));
    };
    if (block.kind === 'section') { pushText(block.title); pushText(block.description); block.blocks.forEach(collect); }
    if (block.kind === 'note') pushText(block.text);
    if (block.kind === 'callout') pushText(block.text);
    if (block.kind === 'steps') block.items.forEach(pushText);
  };
  RULES_GUIDE.forEach((tab) => tab.blocks.forEach(collect));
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
