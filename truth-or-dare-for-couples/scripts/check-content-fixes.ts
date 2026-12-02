/**
 * Tries a content fix pack (data/content-fixes/*.json) on a copy of a catalog, in memory, and
 * prints what it changes: each item's status, then duplicates, the star tables and the content
 * advice before and after. It never writes anything; the owner applies a pack in Admin.
 *
 * Usage: npx tsx scripts/check-content-fixes.ts [catalog.json] [--pack=data/content-fixes/2026-12-02.json] [--all] [--list] [--out=after.json]
 *   catalog  an /api/catalog payload or a seed bundle (data/catalog/seed-bundle.json by default)
 *   --all    include the items that wait for the owner's call (optional)
 *   --list   print every item with its values before and after
 *   --out    write the catalog after the pack, in the shape of the input, e.g. for
 *            scripts/simulate-journey.ts --live=after.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { INITIAL_CARDS } from '../src/data/cards';
import { EXPANSION_CARDS } from '../src/data/expansionCards';
import {
  CONTENT_FIX_GROUP_LABELS,
  CONTENT_FIX_PATH_LABELS,
  applyContentFixStep,
  describeFixValue,
  findCatalogCard,
  getContentFixStatus,
  getFixPaths,
  planContentFix,
  validateContentFixPack,
  type ContentFixCatalog,
  type ContentFixPack,
} from '../src/utils/contentFixes';
import {
  CARD_ISSUE_LABELS,
  auditDeck,
  buildPlayableDeck,
  countDuplicateProblems,
  findDuplicateCards,
  findThinTiers,
  formatDeckTable,
  getDeckTables,
  type CardIssueKind,
} from '../src/utils/deckAudit';

const args = process.argv.slice(2);
const input = args.find((arg) => !arg.startsWith('--')) ?? 'data/catalog/seed-bundle.json';
const packPath = args.find((arg) => arg.startsWith('--pack='))?.split('=')[1] ?? 'data/content-fixes/2026-12-02.json';
const includeOptional = args.includes('--all');
const list = args.includes('--list');
const outPath = args.find((arg) => arg.startsWith('--out='))?.split('=')[1];

const SYSTEM = [...INITIAL_CARDS, ...EXPANSION_CARDS];
const catalog = JSON.parse(readFileSync(input, 'utf8')) as ContentFixCatalog;
const pack = JSON.parse(readFileSync(packPath, 'utf8')) as ContentFixPack;

const problems = validateContentFixPack(pack);
if (problems.length) {
  console.log(`Gói sửa không hợp lệ:\n   ${problems.join('\n   ')}`);
  process.exit(1);
}

const statuses = pack.items.map((item) => getContentFixStatus(item, findCatalogCard(item.cardId, catalog, SYSTEM)));
const count = (status: string) => statuses.filter((value) => value === status).length;
console.log(`${pack.title}: ${pack.items.length} mục (viết trên r${pack.catalogRevision}) · thử trên ${input}`);
console.log(`   chưa áp dụng ${count('ready')} · đã có ${count('done')} · lá đã đổi từ khi soạn ${count('changed')} · không thấy lá ${count('missing')}`);
for (const group of Object.keys(CONTENT_FIX_GROUP_LABELS) as (keyof typeof CONTENT_FIX_GROUP_LABELS)[]) {
  const inGroup = pack.items.filter((item) => item.group === group);
  if (inGroup.length) console.log(`   ${CONTENT_FIX_GROUP_LABELS[group]}: ${inGroup.length}${inGroup.some((item) => item.optional) ? ` (${inGroup.filter((item) => item.optional).length} chờ bạn chọn)` : ''}`);
}

let after: ContentFixCatalog = catalog;
for (const [index, item] of pack.items.entries()) {
  const status = statuses[index];
  if (list) {
    console.log(`\n#${index + 1} ${item.cardId} · ${CONTENT_FIX_GROUP_LABELS[item.group]} · ${item.action}${item.optional ? ' · chờ bạn chọn' : ''} · ${status}`);
    console.log(`   ${item.reason}`);
    for (const path of getFixPaths(item.after)) {
      console.log(`   ${CONTENT_FIX_PATH_LABELS[path]}: ${describeFixValue(path, item.before?.[path])}  →  ${describeFixValue(path, item.after?.[path])}`);
    }
    if (item.card) console.log(`   + ${item.card.content}`);
  }
  if (item.optional && !includeOptional) continue;
  after = applyContentFixStep(after, item, planContentFix(item, after, SYSTEM));
}

const deckBefore = buildPlayableDeck(catalog, SYSTEM);
const deckAfter = buildPlayableDeck(after, SYSTEM);
console.log(`\nBộ bài: ${deckBefore.length} → ${deckAfter.length} lá${includeOptional ? '' : ' (chưa tính mục chờ bạn chọn; --all để tính)'}`);

const duplicatesBefore = findDuplicateCards(deckBefore);
const duplicatesAfter = findDuplicateCards(deckAfter);
const problemsBefore = countDuplicateProblems(duplicatesBefore);
const problemsAfter = countDuplicateProblems(duplicatesAfter);
console.log(`Trùng hoàn toàn: ${problemsBefore.exact} → ${problemsAfter.exact} · gần trùng cần xem: ${problemsBefore.near} → ${problemsAfter.near} · cặp nam/nữ: ${duplicatesAfter.near.filter((pair) => pair.mirrored).length + duplicatesAfter.exact.length - problemsAfter.exact}`);
for (const pair of duplicatesAfter.near.filter((item) => !item.mirrored)) {
  console.log(`   còn ${(pair.score * 100).toFixed(0)}%: [${pair.first.id}] ${pair.first.content.slice(0, 60)} ⟷ [${pair.second.id}] ${pair.second.content.slice(0, 60)}`);
}

const issuesBefore = auditDeck(deckBefore);
const issuesAfter = auditDeck(deckAfter);
console.log('\nLời khuyên nội dung (trước → sau):');
for (const kind of Object.keys(CARD_ISSUE_LABELS) as CardIssueKind[]) {
  const before = issuesBefore.filter((issue) => issue.kind === kind).length;
  const remaining = issuesAfter.filter((issue) => issue.kind === kind);
  if (!before && !remaining.length) continue;
  console.log(`   ${CARD_ISSUE_LABELS[kind]}: ${before} → ${remaining.length}${remaining.length ? `  (${remaining.slice(0, 6).map((issue) => issue.cardId).join(', ')}${remaining.length > 6 ? ', …' : ''})` : ''}`);
}

console.log(`\nBậc sao mỏng (dưới 8 lá): ${findThinTiers(deckBefore).length} → ${findThinTiers(deckAfter).length}`);
for (const line of findThinTiers(deckAfter)) console.log(`   ${line}`);
console.log('');
for (const deckTable of getDeckTables(deckAfter)) console.log(`${formatDeckTable(deckTable)}\n`);

if (outPath) {
  writeFileSync(outPath, JSON.stringify({ ...catalog, ...after }));
  console.log(`Đã ghi catalog sau gói sửa: ${outPath}`);
}
