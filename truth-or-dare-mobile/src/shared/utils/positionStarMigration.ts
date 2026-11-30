// Synced from truth-or-dare-for-couples/src/utils/positionStarMigration.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
import type { CardItem, PositionDifficultyStars } from '../types';

export const POSITION_STAR_SCHEMA_VERSION = 2;
export const POSITION_STARS = [6, 7, 8, 9, 10] as const;
const LEGACY_MAP: Record<number, PositionDifficultyStars> = { 1: 6, 2: 7, 3: 8, 4: 9, 5: 10 };

export const isPositionStar = (value: unknown): value is PositionDifficultyStars =>
  typeof value === 'number' && Number.isInteger(value) && value >= 6 && value <= 10;

export const migratePositionStar = (value: unknown): PositionDifficultyStars => {
  if (isPositionStar(value)) return value;
  if (typeof value === 'number' && LEGACY_MAP[value]) return LEGACY_MAP[value];
  throw new Error(`Invalid Position difficulty star: ${String(value)}`);
};

export const migratePositionCard = (card: CardItem): CardItem => {
  if (card.deck !== 'position' || !card.position) return card;
  return { ...card, position: { ...card.position, difficultyStars: migratePositionStar(card.position.difficultyStars) } };
};

export const migratePositionCards = (cards: CardItem[]): CardItem[] => cards.map(migratePositionCard);

export interface PositionSnapshot {
  positionStarSchemaVersion: number;
  cards: CardItem[];
  [key: string]: unknown;
}

/** Versioned, idempotent migration for saved catalog/session snapshots. */
export const migratePositionSnapshot = (value: unknown): PositionSnapshot | null => {
  if (!value || typeof value !== 'object' || !Array.isArray((value as { cards?: unknown }).cards)) return null;
  const snapshot = value as Record<string, unknown>;
  return {
    ...snapshot,
    positionStarSchemaVersion: POSITION_STAR_SCHEMA_VERSION,
    cards: migratePositionCards(snapshot.cards as CardItem[]),
  } as PositionSnapshot;
};
