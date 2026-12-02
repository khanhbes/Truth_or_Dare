/**
 * Read-only content check of the deck players draw from (merged as the app merges it): the
 * distribution of types, players and stars, then advice: levels and stars that disagree, timers
 * that differ from the words, text tidiness, cards that name bare skin without an outfit
 * condition, pictures used by several cards, thin star tiers. Run it again after content changes.
 *
 * Usage: npx tsx scripts/audit-card-content.ts [catalog.json] [--all]
 * The catalog is an /api/catalog payload or a seed bundle (data/catalog/seed-bundle.json by default).
 * Without --all, each kind of advice lists at most 12 cards.
 */
import { readFileSync } from 'node:fs';
import { INITIAL_CARDS } from '../src/data/cards';
import { EXPANSION_CARDS } from '../src/data/expansionCards';
import type { ContentFixCatalog } from '../src/utils/contentFixes';
import {
  CARD_ISSUE_LABELS,
  auditDeck,
  buildPlayableDeck,
  findThinTiers,
  formatDeckTable,
  getDeckTables,
  isPositionCard,
  type CardIssueKind,
} from '../src/utils/deckAudit';

const input = process.argv.slice(2).find((arg) => !arg.startsWith('--')) ?? 'data/catalog/seed-bundle.json';
const showAll = process.argv.includes('--all');
const catalog = JSON.parse(readFileSync(input, 'utf8')) as ContentFixCatalog & { datasetRevision?: number };
const cards = buildPlayableDeck(catalog, [...INITIAL_CARDS, ...EXPANSION_CARDS]);

console.log(`Bộ bài: ${cards.length} lá (${cards.filter((card) => !isPositionCard(card)).length} lá thường, ${cards.filter(isPositionCard).length} lá Tư thế) · ${input}${catalog.datasetRevision ? ` · r${catalog.datasetRevision}` : ''}\n`);
for (const deckTable of getDeckTables(cards)) console.log(`${formatDeckTable(deckTable)}\n`);

const timers = cards.filter((card) => card.timerSeconds).length;
const effects = cards.filter((card) => card.clothingEffect).length;
const conditions = cards.filter((card) => card.progression?.actorStages || card.progression?.partnerStages).length;
console.log(`Hẹn giờ: ${timers} lá · cởi/đổi đồ: ${effects} lá · điều kiện trang phục: ${conditions} lá\n`);

const issues = auditDeck(cards);
const kinds = Object.keys(CARD_ISSUE_LABELS) as CardIssueKind[];
for (const kind of kinds) {
  const list = issues.filter((issue) => issue.kind === kind);
  if (!list.length) continue;
  console.log(`${CARD_ISSUE_LABELS[kind]}: ${list.length}`);
  for (const issue of showAll ? list : list.slice(0, 12)) console.log(`   ${issue.cardId}  ${issue.detail}`);
  if (!showAll && list.length > 12) console.log(`   … thêm ${list.length - 12} lá (--all để xem hết)`);
}
if (!issues.length) console.log('Không có gì cần xem lại.');

const thin = findThinTiers(cards);
console.log(`\nBậc sao mỏng (dưới 8 lá):${thin.length ? `\n   ${thin.join('\n   ')}` : ' không có'}`);
