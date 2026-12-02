/**
 * Read-only duplicate finder for the deck players draw from: the built-in and expansion cards with
 * their cloud edits, and the cards made in Admin, merged as the app merges them (frames left out).
 * Reports exact and near duplicates; a pair with one card for him and one for her is marked as a
 * mirrored pair, which is on purpose. It never writes to data/catalog.
 *
 * Usage: npx tsx scripts/find-duplicate-cards.ts [catalog.json] [--threshold=0.6] [--json=out.json]
 * The catalog is an /api/catalog payload or a seed bundle (data/catalog/seed-bundle.json by default).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { INITIAL_CARDS } from '../src/data/cards';
import { EXPANSION_CARDS } from '../src/data/expansionCards';
import type { CardItem } from '../src/types';
import type { ContentFixCatalog } from '../src/utils/contentFixes';
import { buildPlayableDeck, countDuplicateProblems, findDuplicateCards, getPlayedStars, isPositionCard } from '../src/utils/deckAudit';

const input = process.argv.slice(2).find((arg) => !arg.startsWith('--')) ?? 'data/catalog/seed-bundle.json';
const threshold = Number(process.argv.find((arg) => arg.startsWith('--threshold='))?.split('=')[1] ?? 0.6);
const jsonOut = process.argv.find((arg) => arg.startsWith('--json='))?.split('=')[1];

const catalog = JSON.parse(readFileSync(input, 'utf8')) as ContentFixCatalog & { datasetRevision?: number };
const cards = buildPlayableDeck(catalog, [...INITIAL_CARDS, ...EXPANSION_CARDS]);
const report = findDuplicateCards(cards, threshold);

const label = (card: CardItem): string => {
  const kind = isPositionCard(card) ? `tư thế/${card.position?.family}` : `${card.type}/${card.level}`;
  return `[${card.id}] (${kind} ${getPlayedStars(card)}★)`;
};

console.log(JSON.stringify({
  catalog: input,
  datasetRevision: catalog.datasetRevision,
  totalCards: cards.length,
  standard: cards.filter((card) => !isPositionCard(card)).length,
  position: cards.filter(isPositionCard).length,
  threshold,
  needLook: countDuplicateProblems(report),
  mirroredPairs: report.near.filter((pair) => pair.mirrored).length,
}, null, 2));

console.log('\n=== TRÙNG HOÀN TOÀN (sau khi bỏ hoa thường, dấu câu) ===');
report.exact.forEach((group, index) => {
  console.log(`#${index + 1}: "${group[0].content}"`);
  group.forEach((card) => console.log(`   - ${label(card)}`));
});

console.log('\n=== GẦN TRÙNG (cặp nam/nữ đánh dấu ⇄) ===');
report.near.forEach(({ first, second, score, mirrored }, index) => {
  console.log(`#${index + 1} ${(score * 100).toFixed(0)}%${mirrored ? ' ⇄ cặp nam/nữ' : ''}`);
  console.log(`   A ${label(first)}: ${first.content}`);
  console.log(`   B ${label(second)}: ${second.content}`);
});

console.log('\n=== TRÙNG TÊN TƯ THẾ (gợi ý) ===');
report.positionNames.forEach((group) => {
  console.log(`"${group[0].hint}"`);
  group.forEach((card) => console.log(`   - ${label(card)}: ${card.content.slice(0, 90)}`));
});

if (jsonOut) writeFileSync(jsonOut, JSON.stringify(report, null, 2));
