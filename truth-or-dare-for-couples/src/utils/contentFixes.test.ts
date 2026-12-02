import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { INITIAL_CARDS } from '../data/cards';
import { EXPANSION_CARDS } from '../data/expansionCards';
import type { CardItem } from '../types';
import { isStoredCard } from './cardSchema';
import {
  applyContentFixStep,
  applyFixValues,
  buildSystemCardEdit,
  findCatalogCard,
  getContentFixStatus,
  planContentFix,
  validateContentFixPack,
  type ContentFixCatalog,
  type ContentFixItem,
  type ContentFixPack,
} from './contentFixes';
import { auditDeck, buildPlayableDeck, countDuplicateProblems, findDuplicateCards, findThinTiers } from './deckAudit';

const SYSTEM: readonly CardItem[] = [...INITIAL_CARDS, ...EXPANSION_CARDS];
const readJson = <T>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as T;
/** The cards of staging revision 300, which the pack of 02/12 was written against. */
const seed = (): ContentFixCatalog => readJson<ContentFixCatalog>('../../data/catalog/seed-bundle.json');
const packs = readdirSync(new URL('../../data/content-fixes/', import.meta.url))
  .filter((name) => name.endsWith('.json'))
  .map((name) => readJson<ContentFixPack>(`../../data/content-fixes/${name}`));

const applyAll = (catalog: ContentFixCatalog, items: readonly ContentFixItem[]): ContentFixCatalog =>
  items.reduce((state, item) => applyContentFixStep(state, item, planContentFix(item, state, SYSTEM)), catalog);

test('every content fix pack is well formed', () => {
  assert.ok(packs.length > 0);
  for (const pack of packs) assert.deepEqual(validateContentFixPack(pack), [], pack.id);
});

test('a broken pack is refused in words', () => {
  const item: ContentFixItem = {
    id: 'x', group: 'timer', action: 'update', cardId: 'g-d-2', source: 'system', reason: 'r',
    before: { timerSeconds: 19 }, after: { timerSeconds: 20, appearance: { iconScale: 2 } } as ContentFixItem['after'],
  };
  const problems = validateContentFixPack({ id: 'p', title: 't', catalogRevision: 1, items: [item, { ...item, id: 'y' }] });
  assert.ok(problems.some((line) => line.includes('appearance')));
  assert.ok(problems.some((line) => line.includes('hai mục')));
});

test('the pack of 02/12 fits the catalog it was written for and gives cards the server accepts', () => {
  const pack = packs.find((candidate) => candidate.id === '2026-12-02');
  assert.ok(pack);
  const catalog = seed();
  for (const item of pack.items) {
    const status = getContentFixStatus(item, findCatalogCard(item.cardId, catalog, SYSTEM));
    // A seed bundle exported after the pack was applied would show its items as done.
    assert.ok(status === 'ready' || status === 'done', `${item.id}: ${status}`);
    const step = planContentFix(item, catalog, SYSTEM);
    if (step.kind === 'save') assert.ok(isStoredCard(step.card), `${item.id} saves an invalid card`);
  }
});

test('applying a pack twice changes nothing the second time', () => {
  for (const pack of packs) {
    const once = applyAll(seed(), pack.items);
    for (const item of pack.items) {
      const step = planContentFix(item, once, SYSTEM);
      assert.equal(step.kind, 'skip', `${item.id} would be applied again`);
      assert.equal(getContentFixStatus(item, findCatalogCard(item.cardId, once, SYSTEM)), 'done', item.id);
    }
  }
});

test('after the pack of 02/12 the deck has no duplicates, level and star mismatches or thin tiers', () => {
  const pack = packs.find((candidate) => candidate.id === '2026-12-02');
  assert.ok(pack);
  const before = buildPlayableDeck(seed(), SYSTEM);
  const after = buildPlayableDeck(applyAll(seed(), pack.items.filter((item) => !item.optional)), SYSTEM);
  assert.equal(after.length, before.length + 10 - 1, 'ten new cards, one removed');
  assert.equal(countDuplicateProblems(findDuplicateCards(after)).exact, 0);
  const issues = auditDeck(after);
  for (const kind of ['level-stars', 'lowercase-start', 'sentence-start', 'double-space', 'truth-end'] as const) {
    assert.deepEqual(issues.filter((issue) => issue.kind === kind).map((issue) => issue.cardId), [], kind);
  }
  assert.deepEqual(findThinTiers(after), []);
  const passTurn = after.filter((card) => card.gameplayEffect?.kind === 'pass_turn');
  assert.deepEqual(passTurn.map((card) => card.progression?.turnAudience ?? card.progression?.audience).sort(), ['female', 'male']);
  assert.ok(after.every((card) => card.position?.family !== 'have_sex' || card.position.difficultyStars === 10));
});

test('a built-in card is saved as the card editor saves it: untouched fields keep following the code', () => {
  const card = SYSTEM.find((candidate) => candidate.id === 'g-d-4');
  assert.ok(card);
  const words = buildSystemCardEdit(applyFixValues(card, { content: 'Mới' }), undefined, {
    clothingEffectTouched: false, illustrationTouched: false, timerTouched: false, progressionTouched: false, positionTouched: false,
  });
  assert.equal(words.content, 'Mới');
  for (const key of ['icon', 'timerSeconds', 'progression', 'position', 'deck', 'illustrationOverride'] as const) {
    assert.equal(key in words, false, `${key} stays with the code`);
  }
  const picture = buildSystemCardEdit(applyFixValues(card, { icon: 'couple_slow_dance', timerSeconds: null }), undefined, {
    clothingEffectTouched: false, illustrationTouched: true, timerTouched: true, progressionTouched: false, positionTouched: false,
  });
  assert.equal(picture.icon, 'couple_slow_dance');
  assert.equal(picture.illustrationOverride, true);
  assert.equal(picture.timerSeconds, null, 'a timer turned off is kept as null');
});

test('a missing progression is filled in as the card plays before one field changes', () => {
  const custom: CardItem = { id: 'custom-a', type: 'truth', level: 'intimate', content: 'Câu hỏi?', isCustom: true };
  const next = applyFixValues(custom, { 'progression.difficultyStars': 4 });
  assert.deepEqual(next.progression, { difficultyStars: 4, turnAudience: 'both' });
  assert.ok(isStoredCard(next));
});
