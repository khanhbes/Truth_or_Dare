/**
 * Read-only duplicate finder. Merges a cloud /api/catalog payload with the built-in
 * system cards (same merge as pull_cloud_catalog.ts) in memory and reports exact and
 * near-duplicate card contents. It never writes to data/catalog.
 *
 * Usage: npx tsx scripts/find-duplicate-cards.ts <cloud_catalog.json> [--threshold=0.6] [--json=out.json]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { INITIAL_CARDS } from '../src/data/cards';
import type { CardItem } from '../src/types';
import { mergeEditedSystemCard } from '../src/utils/cardSelection';

const input = process.argv[2];
if (!input) throw new Error('Thiếu đường dẫn file cloud catalog JSON.');
const threshold = Number(process.argv.find((a) => a.startsWith('--threshold='))?.split('=')[1] ?? 0.6);
const jsonOut = process.argv.find((a) => a.startsWith('--json='))?.split('=')[1];

const payload = JSON.parse(readFileSync(input, 'utf8')) as {
  customCards: CardItem[];
  editedCards: CardItem[];
  deletedSystemCardIds: string[];
  datasetRevision: number;
};
const overrides = new Map(payload.editedCards.map((card) => [card.id, card]));
const deleted = new Set(payload.deletedSystemCardIds);
const cards: CardItem[] = [
  ...INITIAL_CARDS.filter((card) => !deleted.has(card.id)).map((card) => mergeEditedSystemCard(card, overrides.get(card.id))),
  ...payload.customCards,
];

const normalize = (text: string): string => text
  .toLowerCase()
  .normalize('NFC')
  .replace(/[^\p{L}\p{N}\s]/gu, ' ')
  .replace(/\s+/g, ' ')
  .trim();
const tokens = (text: string): string[] => normalize(text).split(' ').filter(Boolean);
const bigrams = (list: string[]): Set<string> => {
  const set = new Set<string>();
  for (let i = 0; i < list.length - 1; i += 1) set.add(`${list[i]} ${list[i + 1]}`);
  return set;
};
const jaccard = (a: Set<string>, b: Set<string>): number => {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const item of a) if (b.has(item)) inter += 1;
  return inter / (a.size + b.size - inter);
};

const label = (card: CardItem): string => {
  const deck = card.deck === 'position' ? `pos/${card.position?.family}` : `${card.type}/${card.level}`;
  return `[${card.id}] (${deck})`;
};

const items = cards.map((card) => {
  const words = tokens(card.content);
  return { card, norm: normalize(card.content), words, wordSet: new Set(words), bi: bigrams(words) };
});

const exact = new Map<string, CardItem[]>();
for (const item of items) {
  exact.set(item.norm, [...(exact.get(item.norm) ?? []), item.card]);
}
const exactGroups = [...exact.values()].filter((group) => group.length > 1);

const near: Array<{ a: CardItem; b: CardItem; score: number }> = [];
for (let i = 0; i < items.length; i += 1) {
  for (let j = i + 1; j < items.length; j += 1) {
    if (items[i].norm === items[j].norm) continue;
    const word = jaccard(items[i].wordSet, items[j].wordSet);
    const bi = jaccard(items[i].bi, items[j].bi);
    const contains = items[i].norm.length > 12 && items[j].norm.length > 12 &&
      (items[i].norm.includes(items[j].norm) || items[j].norm.includes(items[i].norm));
    const score = contains ? 1 : Math.max(word * 0.6 + bi * 0.4, 0);
    if (score >= threshold) near.push({ a: items[i].card, b: items[j].card, score });
  }
}
near.sort((x, y) => y.score - x.score);

const hintDup = new Map<string, CardItem[]>();
for (const card of cards) {
  if (card.deck !== 'position' || !card.hint) continue;
  const key = normalize(card.hint.split('·')[0]);
  hintDup.set(key, [...(hintDup.get(key) ?? []), card]);
}
const hintGroups = [...hintDup.values()].filter((group) => group.length > 1);

console.log(JSON.stringify({
  datasetRevision: payload.datasetRevision,
  totalCards: cards.length,
  standard: cards.filter((c) => c.deck !== 'position').length,
  position: cards.filter((c) => c.deck === 'position').length,
  exactDuplicateGroups: exactGroups.length,
  nearDuplicatePairs: near.length,
  duplicatePositionNames: hintGroups.length,
  threshold,
}, null, 2));

console.log('\n=== TRÙNG HOÀN TOÀN (sau khi chuẩn hóa chữ/dấu câu) ===');
exactGroups.forEach((group, index) => {
  console.log(`#${index + 1}: "${group[0].content}"`);
  group.forEach((card) => console.log(`   - ${label(card)}`));
});

console.log('\n=== GIỐNG NHAU CAO (gần trùng) ===');
near.forEach(({ a, b, score }, index) => {
  console.log(`#${index + 1} ${(score * 100).toFixed(0)}%`);
  console.log(`   A ${label(a)}: ${a.content}`);
  console.log(`   B ${label(b)}: ${b.content}`);
});

console.log('\n=== TRÙNG TÊN TƯ THẾ (hint) ===');
hintGroups.forEach((group) => {
  console.log(`"${group[0].hint}"`);
  group.forEach((card) => console.log(`   - ${label(card)}: ${card.content.slice(0, 90)}`));
});

if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ exactGroups, near, hintGroups }, null, 2));
