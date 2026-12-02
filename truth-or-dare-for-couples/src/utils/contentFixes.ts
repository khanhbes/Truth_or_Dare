import type { CardItem, OutfitStage } from '../types';
import { isStoredCard } from './cardSchema';
import { mergeEditedSystemCard } from './cardSelection';
import { deriveDifficultyStars, getCardTurnAudience } from './progression';

/**
 * A content fix pack: changes to cards written down as a file (data/content-fixes/*.json), read
 * and applied by the owner in Admin ("Gói sửa nội dung"). Each item changes, adds or removes one
 * card. An item keeps the values it changes as they were when the pack was written, so Admin can
 * tell an item that is still to do from one already done, and from a card someone changed since.
 *
 * Cards live on the cloud: a built-in card is changed through its override, exactly as the card
 * editor saves it (buildSystemCardEdit), a card made in Admin is saved whole.
 */

export type ContentFixGroup = 'duplicate' | 'stars' | 'condition' | 'timer' | 'position' | 'wording' | 'tidy' | 'new';

export const CONTENT_FIX_GROUP_LABELS: Readonly<Record<ContentFixGroup, string>> = {
  duplicate: 'Trùng nội dung',
  stars: 'Mức & sao',
  condition: 'Điều kiện trang phục',
  timer: 'Hẹn giờ',
  position: 'Tư thế',
  wording: 'Chính tả & câu chữ',
  tidy: 'Dọn chữ',
  new: 'Lá mới',
};

/** The fields an item may change, as paths into the card. */
export const CONTENT_FIX_PATHS = [
  'content',
  'hint',
  'type',
  'level',
  /** The pacing phase and heat (cardDirector): set with a new level, so the card is paced as that level. */
  'phaseTag',
  'heat',
  'timerSeconds',
  'icon',
  'gameplayEffect',
  'progression.difficultyStars',
  'progression.turnAudience',
  'progression.actorStages',
  'progression.partnerStages',
  'position.family',
  'position.turnAudience',
  'position.difficultyStars',
  'position.orderGroup',
  'position.customLabel',
] as const;

export type ContentFixPath = (typeof CONTENT_FIX_PATHS)[number];
export type ContentFixValues = Partial<Record<ContentFixPath, unknown>>;

export interface ContentFixItem {
  /** Stable within the pack. */
  id: string;
  group: ContentFixGroup;
  action: 'update' | 'create' | 'delete';
  cardId: string;
  /** A built-in card (changed through its override) or a card made in Admin. */
  source: 'system' | 'custom';
  reason: string;
  /** Waits for the owner's call: listed unticked. */
  optional?: boolean;
  /** update, delete: the values as players saw them when the pack was written. */
  before?: ContentFixValues;
  /** update: the new values. `null` turns a timer off and removes any other field. */
  after?: ContentFixValues;
  /** create: the new card. */
  card?: CardItem;
}

export interface ContentFixPack {
  id: string;
  title: string;
  createdAt: string;
  /** The catalog revision the pack was written against. */
  catalogRevision: number;
  note?: string;
  items: ContentFixItem[];
}

/** The cloud catalog as /api/catalog returns it. */
export interface ContentFixCatalog {
  customCards: readonly CardItem[];
  editedCards: readonly CardItem[];
  deletedSystemCardIds: readonly string[];
}

/** Not applied yet / already applied / the card changed since the pack was written / no such card. */
export type ContentFixStatus = 'ready' | 'done' | 'changed' | 'missing';

const GROUPS = new Set(Object.keys(CONTENT_FIX_GROUP_LABELS));
const PATHS = new Set<string>(CONTENT_FIX_PATHS);

const stableJson = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort()
      .filter((key) => (value as Record<string, unknown>)[key] !== undefined)
      .map((key) => `${JSON.stringify(key)}:${stableJson((value as Record<string, unknown>)[key])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value ?? null);
};

/** Equal values; a missing value and `null` count as the same. */
export const sameFixValue = (first: unknown, second: unknown): boolean => stableJson(first) === stableJson(second);

export const readFixPath = (card: CardItem, path: ContentFixPath): unknown => {
  const [head, leaf] = path.split('.') as [keyof CardItem, string | undefined];
  const value = card[head];
  if (!leaf) return value;
  return value && typeof value === 'object' ? (value as unknown as Record<string, unknown>)[leaf] : undefined;
};

/** The card with the new values: a missing progression is first filled in as the card plays now. */
export const applyFixValues = (card: CardItem, values: ContentFixValues): CardItem => {
  const next: CardItem = { ...card };
  for (const [path, value] of Object.entries(values) as [ContentFixPath, unknown][]) {
    const [head, leaf] = path.split('.') as [keyof CardItem, string | undefined];
    if (!leaf) {
      const target = next as unknown as Record<string, unknown>;
      if (value === null && head !== 'timerSeconds') delete target[head];
      else target[head] = value;
      continue;
    }
    const base = head === 'progression'
      ? (next.progression ?? { difficultyStars: deriveDifficultyStars(card), turnAudience: getCardTurnAudience(card) })
      : next[head];
    if (!base || typeof base !== 'object') continue;
    const parent = { ...(base as Record<string, unknown>) };
    if (value === null) delete parent[leaf];
    else parent[leaf] = value;
    (next as unknown as Record<string, unknown>)[head] = parent;
  }
  return next;
};

export const getFixPaths = (values?: ContentFixValues): ContentFixPath[] =>
  Object.keys(values ?? {}).filter((path): path is ContentFixPath => PATHS.has(path));

export const getContentFixStatus = (item: ContentFixItem, card: CardItem | undefined): ContentFixStatus => {
  if (item.action === 'create') {
    if (!card) return 'ready';
    return item.card && card.content.trim() === item.card.content.trim() ? 'done' : 'changed';
  }
  if (!card) return item.action === 'delete' ? 'done' : 'missing';
  const matches = (values?: ContentFixValues) =>
    getFixPaths(values).every((path) => sameFixValue(readFixPath(card, path), values?.[path]));
  if (item.action === 'update' && matches(item.after)) return 'done';
  return matches(item.before) ? 'ready' : 'changed';
};

/** What the card editor marks as changed when it saves a built-in card (App.handleUpdateCard). */
export interface SystemCardEditTouched {
  clothingEffectTouched: boolean;
  illustrationTouched: boolean;
  timerTouched: boolean;
  progressionTouched: boolean;
  positionTouched: boolean;
}

export const getTouchedForPaths = (paths: readonly ContentFixPath[]): SystemCardEditTouched => ({
  clothingEffectTouched: false,
  illustrationTouched: paths.includes('icon'),
  timerTouched: paths.includes('timerSeconds'),
  progressionTouched: paths.some((path) => path.startsWith('progression.')),
  positionTouched: paths.some((path) => path.startsWith('position.')),
});

/**
 * The override saved for a built-in card: the card as edited, minus what was not touched, so that
 * later changes to the built-in card still come through for those fields. Used by the card editor
 * and by content fix packs alike.
 */
export const buildSystemCardEdit = (
  updatedCard: CardItem,
  previousRawEdit: CardItem | undefined,
  touched: SystemCardEditTouched,
): CardItem => {
  const nextRawEdit: CardItem = { ...updatedCard };

  if (touched.illustrationTouched) {
    nextRawEdit.illustrationOverride = true;
  } else if (previousRawEdit?.illustrationOverride) {
    nextRawEdit.illustrationOverride = true;
    nextRawEdit.icon = previousRawEdit.icon;
    nextRawEdit.customImage = previousRawEdit.customImage;
  } else {
    // Keep inherited system artwork absent so later curated updates still flow through.
    delete nextRawEdit.icon;
    delete nextRawEdit.customImage;
    delete nextRawEdit.customImageId;
    delete nextRawEdit.illustrationOverride;
  }

  if (!touched.clothingEffectTouched) {
    if (previousRawEdit?.clothingEffect !== undefined) {
      nextRawEdit.clothingEffect = previousRawEdit.clothingEffect;
    } else {
      delete nextRawEdit.clothingEffect;
    }
  }

  if (!touched.timerTouched) {
    if (previousRawEdit && Object.prototype.hasOwnProperty.call(previousRawEdit, 'timerSeconds')) {
      nextRawEdit.timerSeconds = previousRawEdit.timerSeconds;
    } else {
      delete nextRawEdit.timerSeconds;
    }
  }

  if (!touched.progressionTouched) {
    if (previousRawEdit && Object.prototype.hasOwnProperty.call(previousRawEdit, 'progression')) {
      nextRawEdit.progression = previousRawEdit.progression;
    } else {
      delete nextRawEdit.progression;
    }
  }

  if (!touched.positionTouched) {
    if (previousRawEdit && Object.prototype.hasOwnProperty.call(previousRawEdit, 'position')) {
      nextRawEdit.position = previousRawEdit.position;
      nextRawEdit.deck = previousRawEdit.deck;
    } else {
      delete nextRawEdit.position;
      delete nextRawEdit.deck;
    }
  }
  return nextRawEdit;
};

/** The card as players see it, from the cloud catalog: undefined when there is none (or it was removed). */
export const findCatalogCard = (
  cardId: string,
  catalog: ContentFixCatalog,
  systemCards: readonly CardItem[],
): CardItem | undefined => {
  const custom = catalog.customCards.find((card) => card.id === cardId);
  if (custom) return custom;
  if (catalog.deletedSystemCardIds.includes(cardId)) return undefined;
  const system = systemCards.find((card) => card.id === cardId);
  if (!system) return undefined;
  return mergeEditedSystemCard(system, catalog.editedCards.find((card) => card.id === cardId));
};

export type ContentFixStep =
  | { kind: 'skip'; status: ContentFixStatus }
  | { kind: 'save'; table: 'custom' | 'system_override'; card: CardItem }
  | { kind: 'delete'; table: 'custom' | 'system' };

/**
 * What applying an item takes on the catalog as it is now. An item already done, or whose card is
 * gone, is skipped; an item whose card changed since the pack was written is applied over it (the
 * owner saw both values and ticked it).
 */
export const planContentFix = (
  item: ContentFixItem,
  catalog: ContentFixCatalog,
  systemCards: readonly CardItem[],
): ContentFixStep => {
  const current = findCatalogCard(item.cardId, catalog, systemCards);
  const status = getContentFixStatus(item, current);
  if (status === 'done' || status === 'missing') return { kind: 'skip', status };
  if (item.action === 'create') {
    if (!item.card || current) return { kind: 'skip', status };
    return { kind: 'save', table: 'custom', card: item.card };
  }
  if (item.action === 'delete') return { kind: 'delete', table: item.source === 'custom' ? 'custom' : 'system' };
  const updated = applyFixValues(current as CardItem, item.after ?? {});
  // As the card editor saves it: Have Sex ends the game and never takes off a garment.
  if (updated.deck === 'position' && updated.position?.family === 'have_sex') delete updated.clothingEffect;
  if (item.source === 'custom') return { kind: 'save', table: 'custom', card: updated };
  const previousRawEdit = catalog.editedCards.find((card) => card.id === item.cardId);
  return {
    kind: 'save',
    table: 'system_override',
    card: buildSystemCardEdit(updated, previousRawEdit, getTouchedForPaths(getFixPaths(item.after))),
  };
};

/** The catalog after a step: lets a whole pack be tried on a copy (scripts/check-content-fixes.ts, tests). */
export const applyContentFixStep = (
  catalog: ContentFixCatalog,
  item: ContentFixItem,
  step: ContentFixStep,
): ContentFixCatalog => {
  if (step.kind === 'skip') return catalog;
  if (step.kind === 'delete') {
    return step.table === 'custom'
      ? { ...catalog, customCards: catalog.customCards.filter((card) => card.id !== item.cardId) }
      : {
        ...catalog,
        editedCards: catalog.editedCards.filter((card) => card.id !== item.cardId),
        deletedSystemCardIds: [...catalog.deletedSystemCardIds, item.cardId],
      };
  }
  const list = step.table === 'custom' ? catalog.customCards : catalog.editedCards;
  const next = list.some((card) => card.id === step.card.id)
    ? list.map((card) => (card.id === step.card.id ? step.card : card))
    : [...list, step.card];
  return step.table === 'custom' ? { ...catalog, customCards: next } : { ...catalog, editedCards: next };
};

const isRecordValue = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Problems with a pack, in words; empty when it can be shown and applied. */
export const validateContentFixPack = (pack: unknown): string[] => {
  if (!isRecordValue(pack) || !Array.isArray(pack.items)) return ['Gói sửa không đúng cấu trúc.'];
  const problems: string[] = [];
  if (typeof pack.id !== 'string' || typeof pack.title !== 'string') problems.push('Gói sửa thiếu mã hoặc tên.');
  if (typeof pack.catalogRevision !== 'number') problems.push('Gói sửa thiếu số revision của catalog.');
  const itemIds = new Set<string>();
  const cardIds = new Set<string>();
  for (const [index, raw] of pack.items.entries()) {
    const label = `Mục ${index + 1}`;
    if (!isRecordValue(raw)) { problems.push(`${label}: không đúng cấu trúc.`); continue; }
    const item = raw as unknown as ContentFixItem;
    if (typeof item.id !== 'string' || itemIds.has(item.id)) problems.push(`${label}: mã mục trống hoặc trùng.`);
    itemIds.add(item.id);
    if (typeof item.cardId !== 'string' || !item.cardId.trim()) problems.push(`${label}: thiếu mã lá.`);
    else if (cardIds.has(item.cardId)) problems.push(`${label}: lá ${item.cardId} có hai mục.`);
    cardIds.add(item.cardId);
    if (!GROUPS.has(item.group)) problems.push(`${label}: nhóm "${String(item.group)}" lạ.`);
    if (item.source !== 'system' && item.source !== 'custom') problems.push(`${label}: nguồn lá phải là system hoặc custom.`);
    if (typeof item.reason !== 'string' || !item.reason.trim()) problems.push(`${label}: thiếu lý do.`);
    for (const values of [item.before, item.after]) {
      if (values === undefined) continue;
      if (!isRecordValue(values)) { problems.push(`${label}: giá trị không đúng cấu trúc.`); continue; }
      for (const path of Object.keys(values)) if (!PATHS.has(path)) problems.push(`${label}: trường "${path}" không được sửa.`);
    }
    if (item.action === 'update') {
      if (!getFixPaths(item.after).length) problems.push(`${label}: không có gì để sửa.`);
      if (getFixPaths(item.before).sort().join() !== getFixPaths(item.after).sort().join()) {
        problems.push(`${label}: trước và sau phải cùng các trường.`);
      }
    } else if (item.action === 'create') {
      if (item.source !== 'custom' || !isStoredCard(item.card) || item.card.id !== item.cardId || item.card.isCustom !== true) {
        problems.push(`${label}: lá mới không hợp lệ.`);
      }
    } else if (item.action !== 'delete') {
      problems.push(`${label}: thao tác "${String(item.action)}" lạ.`);
    }
  }
  return problems;
};

const LEVEL_NAMES: Readonly<Record<string, string>> = { gentle: 'Nhẹ nhàng', intimate: 'Thân mật', passionate: 'Nồng nhiệt' };
const TYPE_NAMES: Readonly<Record<string, string>> = { truth: 'Sự thật', dare: 'Thử thách' };
const AUDIENCE_NAMES: Readonly<Record<string, string>> = { male: 'Nam', female: 'Nữ', both: 'Cả hai' };
const FAMILY_NAMES: Readonly<Record<string, string>> = {
  oral: 'Oral cùng lúc',
  blowjob: 'Oral một người',
  handjob: 'Hand',
  have_sex: 'Have Sex',
  other: 'Tư thế khác',
};
const STAGE_NAMES: Readonly<Record<OutfitStage, string>> = {
  dressed: 'còn mặc đồ',
  underwear_only: 'chỉ còn đồ lót',
  empty: 'đã cởi hết',
};

export const CONTENT_FIX_PATH_LABELS: Readonly<Record<ContentFixPath, string>> = {
  content: 'Nội dung',
  hint: 'Gợi ý',
  type: 'Loại',
  level: 'Mức',
  phaseTag: 'Nhịp rút bài',
  heat: 'Độ nóng',
  timerSeconds: 'Hẹn giờ',
  icon: 'Hình',
  gameplayEffect: 'Hiệu ứng',
  'progression.difficultyStars': 'Sao',
  'progression.turnAudience': 'Lượt của',
  'progression.actorStages': 'Người rút lá phải',
  'progression.partnerStages': 'Người kia phải',
  'position.family': 'Nhóm tư thế',
  'position.turnAudience': 'Người thực hiện',
  'position.difficultyStars': 'Sao tư thế',
  'position.orderGroup': 'Thứ tự nhóm',
  'position.customLabel': 'Tên nhóm',
};

/** A value as the Admin panel shows it. */
export const describeFixValue = (path: ContentFixPath, value: unknown): string => {
  if (value === undefined || value === null || value === '') {
    if (path === 'timerSeconds') return 'Không hẹn giờ';
    if (path === 'gameplayEffect') return 'Không có';
    if (path === 'progression.actorStages' || path === 'progression.partnerStages') return 'Không điều kiện';
    return '(trống)';
  }
  switch (path) {
    case 'type': return TYPE_NAMES[String(value)] ?? String(value);
    case 'level':
    case 'phaseTag': return LEVEL_NAMES[String(value)] ?? String(value);
    case 'heat': return `${String(value)}/10`;
    case 'timerSeconds': return `${String(value)} giây`;
    case 'gameplayEffect': return isRecordValue(value) && value.kind === 'pass_turn' ? 'Chuyển lượt' : JSON.stringify(value);
    case 'progression.difficultyStars':
    case 'position.difficultyStars': return `${String(value)}★`;
    case 'progression.turnAudience':
    case 'position.turnAudience': return AUDIENCE_NAMES[String(value)] ?? String(value);
    case 'progression.actorStages':
    case 'progression.partnerStages':
      return Array.isArray(value) ? value.map((stage) => STAGE_NAMES[stage as OutfitStage] ?? String(stage)).join(' hoặc ') : String(value);
    case 'position.family': return FAMILY_NAMES[String(value)] ?? String(value);
    default: return String(value);
  }
};
