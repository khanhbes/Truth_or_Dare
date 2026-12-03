import type { CardItem, CardLevel, TurnAudience } from '../types';
import { isCardFrame } from './cardFrames';
import { mergeEditedSystemCard } from './cardSelection';
import type { ContentFixCatalog } from './contentFixes';
import { deriveDifficultyStars, derivePositionDifficultyStars, getCardDeck, getCardTurnAudience } from './progression';

/**
 * Read-only checks of the deck players draw from, for the content scripts
 * (find-duplicate-cards, audit-card-content, check-content-fixes) and their tests.
 */

/** As App builds it: built-in cards minus the removed ones, with their cloud edits, then the cards made in Admin, no frames. */
export const buildPlayableDeck = (catalog: ContentFixCatalog, systemCards: readonly CardItem[]): CardItem[] => {
  const deleted = new Set(catalog.deletedSystemCardIds);
  const edits = new Map(catalog.editedCards.map((card) => [card.id, card]));
  return [
    ...systemCards.filter((card) => !deleted.has(card.id)).map((card) => mergeEditedSystemCard(card, edits.get(card.id))),
    ...catalog.customCards,
  ].filter((card) => !isCardFrame(card));
};

export const isPositionCard = (card: CardItem): boolean => getCardDeck(card) === 'position';
export const getPlayedStars = (card: CardItem): number =>
  isPositionCard(card) ? derivePositionDifficultyStars(card) : deriveDifficultyStars(card);

const normalizeText = (text: string): string => text
  .toLowerCase()
  .normalize('NFC')
  .replace(/[^\p{L}\p{N}\s]/gu, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const bigrams = (words: readonly string[]): Set<string> => {
  const set = new Set<string>();
  for (let index = 0; index < words.length - 1; index += 1) set.add(`${words[index]} ${words[index + 1]}`);
  return set;
};

const jaccard = (first: ReadonlySet<string>, second: ReadonlySet<string>): number => {
  if (first.size === 0 || second.size === 0) return 0;
  let shared = 0;
  for (const item of first) if (second.has(item)) shared += 1;
  return shared / (first.size + second.size - shared);
};

/** One card for him and one for her: the same words on purpose. */
export const isMirroredPair = (first: CardItem, second: CardItem): boolean => {
  const audiences = new Set<TurnAudience>([getCardTurnAudience(first), getCardTurnAudience(second)]);
  return audiences.size === 2 && audiences.has('male') && audiences.has('female');
};

export interface DuplicatePair {
  first: CardItem;
  second: CardItem;
  /** 1 when one text holds the other, else words and word pairs shared (0–1). */
  score: number;
  mirrored: boolean;
}

export interface DuplicateReport {
  /** The same words once case and punctuation are set aside. */
  exact: CardItem[][];
  /** Close words, most alike first. */
  near: DuplicatePair[];
  /** Position cards with the same position name (the hint before "·"). */
  positionNames: CardItem[][];
}

export const findDuplicateCards = (cards: readonly CardItem[], threshold = 0.6): DuplicateReport => {
  const items = cards.map((card) => {
    const norm = normalizeText(card.content);
    const words = norm.split(' ').filter(Boolean);
    return { card, norm, words: new Set(words), pairs: bigrams(words) };
  });
  const byText = new Map<string, CardItem[]>();
  for (const item of items) byText.set(item.norm, [...(byText.get(item.norm) ?? []), item.card]);
  const exact = [...byText.values()].filter((group) => group.length > 1);

  const near: DuplicatePair[] = [];
  for (let first = 0; first < items.length; first += 1) {
    for (let second = first + 1; second < items.length; second += 1) {
      const a = items[first];
      const b = items[second];
      if (a.norm === b.norm) continue;
      const contains = a.norm.length > 12 && b.norm.length > 12 && (a.norm.includes(b.norm) || b.norm.includes(a.norm));
      const score = contains ? 1 : jaccard(a.words, b.words) * 0.6 + jaccard(a.pairs, b.pairs) * 0.4;
      if (score >= threshold) near.push({ first: a.card, second: b.card, score, mirrored: isMirroredPair(a.card, b.card) });
    }
  }
  near.sort((x, y) => y.score - x.score);

  const byName = new Map<string, CardItem[]>();
  for (const card of cards) {
    if (!isPositionCard(card) || !card.hint) continue;
    const key = normalizeText(card.hint.split('·')[0]);
    byName.set(key, [...(byName.get(key) ?? []), card]);
  }
  return { exact, near, positionNames: [...byName.values()].filter((group) => group.length > 1) };
};

/** Duplicates that need a look: mirrored pairs (one for him, one for her) are left out. */
export const countDuplicateProblems = (report: DuplicateReport): { exact: number; near: number; positionNames: number } => ({
  exact: report.exact.filter((group) => !(group.length === 2 && isMirroredPair(group[0], group[1]))).length,
  near: report.near.filter((pair) => !pair.mirrored).length,
  positionNames: report.positionNames.length,
});

export interface DeckTable {
  title: string;
  columns: string[];
  rows: { label: string; counts: number[]; total: number }[];
}

const table = (
  title: string,
  cards: readonly CardItem[],
  row: (card: CardItem) => string,
  column: (card: CardItem) => string,
  columns: readonly string[],
): DeckTable => {
  const labels = [...new Set(cards.map(row))].sort();
  return {
    title,
    columns: [...columns],
    rows: labels.map((label) => {
      const inRow = cards.filter((card) => row(card) === label);
      return { label, counts: columns.map((key) => inRow.filter((card) => column(card) === key).length), total: inRow.length };
    }),
  };
};

const AUDIENCE_NAMES: Readonly<Record<TurnAudience, string>> = { both: 'cả hai', male: 'nam', female: 'nữ' };

/** Cards by type and player × stars, by level × stars, and Position cards by family and performer × played stars. */
export const getDeckTables = (cards: readonly CardItem[]): DeckTable[] => {
  const standard = cards.filter((card) => !isPositionCard(card));
  const positions = cards.filter(isPositionCard);
  const stars = (card: CardItem) => `${getPlayedStars(card)}★`;
  return [
    table('Lá thường: loại, người rút × sao', standard,
      (card) => `${card.type === 'truth' ? 'Sự thật' : 'Thử thách'}, ${AUDIENCE_NAMES[getCardTurnAudience(card)]}`,
      stars, ['1★', '2★', '3★', '4★', '5★']),
    table('Lá thường: mức × sao', standard, (card) => card.level, stars, ['1★', '2★', '3★', '4★', '5★']),
    table('Tư thế: nhóm, người làm × sao khi chơi', positions,
      (card) => `${card.position?.family ?? '?'}, ${AUDIENCE_NAMES[getCardTurnAudience(card)]}`,
      stars, ['6★', '7★', '8★', '9★', '10★']),
  ];
};

export const formatDeckTable = (deckTable: DeckTable): string => {
  const width = Math.max(12, ...deckTable.rows.map((row) => row.label.length)) + 2;
  const lines = [
    deckTable.title,
    `${''.padEnd(width)}${deckTable.columns.map((column) => column.padStart(6)).join('')}  tổng`,
    ...deckTable.rows.map((row) => `${row.label.padEnd(width)}${row.counts.map((count) => String(count || '·').padStart(6)).join('')}  ${row.total}`),
  ];
  return lines.join('\n');
};

/** Stars a level is expected to carry (standard cards): one either side of its usual stars (progression.deriveDifficultyStars). */
export const LEVEL_STAR_RANGE: Readonly<Record<CardLevel, readonly [number, number]>> = {
  gentle: [1, 3],
  intimate: [2, 4],
  passionate: [3, 5],
};

export type CardIssueKind =
  | 'level-stars'
  | 'timer-differs'
  | 'time-without-timer'
  | 'lowercase-start'
  | 'sentence-start'
  | 'double-space'
  | 'truth-end'
  | 'bare-skin-no-condition'
  | 'shared-picture'
  | 'spelling'
  | 'too-long';

export const CARD_ISSUE_LABELS: Readonly<Record<CardIssueKind, string>> = {
  'level-stars': 'Mức và sao lệch nhau',
  'timer-differs': 'Hẹn giờ khác số giây trong chữ',
  'time-without-timer': 'Chữ ghi thời gian nhưng không hẹn giờ',
  'lowercase-start': 'Chữ đầu viết thường',
  'sentence-start': 'Đầu câu viết thường',
  'double-space': 'Dấu cách thừa',
  'truth-end': 'Lá Sự thật thiếu dấu câu cuối',
  'bare-skin-no-condition': 'Nhắc chỗ kín nhưng không có điều kiện trang phục (xem lại)',
  'shared-picture': 'Nhiều lá dùng chung một ảnh',
  spelling: 'Chính tả cần sửa',
  'too-long': 'Chữ dài (lá thường trên 120, lá Tư thế trên 150 ký tự)',
};

/** Words the deck has misspelt before, and how they are written (pack 03/12: "Mát - xa"). */
export const SPELLING_FIXES: readonly { pattern: RegExp; fix: string }[] = [
  { pattern: /(^|[^\p{L}])m[aá]t(\s+-\s*|\s*-\s+|\s+)xa(?![\p{L}])/iu, fix: 'Mát-xa' },
];

/** The most characters a card reads well with on the table (the pack of 03/12 shortened the longer ones). */
export const MAX_CARD_CHARS = { standard: 120, position: 150 } as const;

export interface CardIssue {
  kind: CardIssueKind;
  cardId: string;
  detail: string;
}

const SECONDS_IN_WORDS = /(\d+)\s*(giây|phút)/u;
/** Words for intimate body parts and bare skin: a card naming them without any outfit condition is worth a look. */
const BARE_SKIN = /(^|[^\p{L}])(ti|vú|cobe|caube|đùi trong|thò tay vào|bên trong đồ|da trần|khỏa thân|nude)(?=$|[^\p{L}])/iu;

/** Text and rule problems of the playable deck. Advice, not errors: some are on purpose. */
export const auditDeck = (cards: readonly CardItem[]): CardIssue[] => {
  const issues: CardIssue[] = [];
  const pictures = new Map<string, string[]>();
  for (const card of cards) {
    const position = isPositionCard(card);
    const text = card.content;
    if (!position) {
      const [low, high] = LEVEL_STAR_RANGE[card.level];
      const stars = deriveDifficultyStars(card);
      if (stars < low || stars > high) issues.push({ kind: 'level-stars', cardId: card.id, detail: `${card.level} ${stars}★` });
    }
    const time = SECONDS_IN_WORDS.exec(text);
    if (time) {
      const seconds = Number(time[1]) * (time[2] === 'phút' ? 60 : 1);
      if (!card.timerSeconds) issues.push({ kind: 'time-without-timer', cardId: card.id, detail: `"${time[0]}"` });
      else if (card.timerSeconds !== seconds) issues.push({ kind: 'timer-differs', cardId: card.id, detail: `"${time[0]}", hẹn ${card.timerSeconds}s` });
    }
    if (/^\s*["“(]?\p{Ll}/u.test(text)) issues.push({ kind: 'lowercase-start', cardId: card.id, detail: text.slice(0, 40) });
    const sentence = /[.!?]\s+["“(]?\p{Ll}/u.exec(text);
    if (sentence) issues.push({ kind: 'sentence-start', cardId: card.id, detail: `…${text.slice(Math.max(0, sentence.index - 12), sentence.index + 12)}…` });
    if (/\s{2,}/.test(text) || /\s{2,}/.test(card.hint ?? '')) issues.push({ kind: 'double-space', cardId: card.id, detail: text.slice(0, 40) });
    if (!position && card.type === 'truth' && !/[.?!…)"”]\s*$/.test(text)) issues.push({ kind: 'truth-end', cardId: card.id, detail: text.slice(-40) });
    for (const { pattern, fix } of SPELLING_FIXES) {
      const found = pattern.exec(text);
      if (found) issues.push({ kind: 'spelling', cardId: card.id, detail: `"${found[0].trim()}" → "${fix}"` });
    }
    const limit = position ? MAX_CARD_CHARS.position : MAX_CARD_CHARS.standard;
    if (text.length > limit) issues.push({ kind: 'too-long', cardId: card.id, detail: `${text.length} ký tự` });
    if (!position && BARE_SKIN.test(text) && card.type === 'dare' && !card.clothingEffect
      && !card.progression?.actorStages && !card.progression?.partnerStages) {
      issues.push({ kind: 'bare-skin-no-condition', cardId: card.id, detail: text.slice(0, 60) });
    }
    if (card.customImageId) pictures.set(card.customImageId, [...(pictures.get(card.customImageId) ?? []), card.id]);
  }
  for (const ids of pictures.values()) {
    if (ids.length > 1) issues.push({ kind: 'shared-picture', cardId: ids[0], detail: ids.join(', ') });
  }
  return issues;
};

/** Star tiers of a type and player with fewer cards than `minimum`. */
export const findThinTiers = (cards: readonly CardItem[], minimum = 8): string[] => {
  const standard = cards.filter((card) => !isPositionCard(card) && getCardTurnAudience(card) === 'both');
  const thin: string[] = [];
  for (const type of ['truth', 'dare'] as const) {
    for (let stars = 1; stars <= 5; stars += 1) {
      const count = standard.filter((card) => card.type === type && deriveDifficultyStars(card) === stars).length;
      if (count < minimum) thin.push(`${type === 'truth' ? 'Sự thật' : 'Thử thách'} ${stars}★ cho cả hai: ${count} lá`);
    }
  }
  return thin;
};
