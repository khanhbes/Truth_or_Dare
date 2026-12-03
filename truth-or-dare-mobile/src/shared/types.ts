// Synced from truth-or-dare-for-couples/src/types.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
export type CardLevel = 'gentle' | 'intimate' | 'passionate';
export type CardType = 'truth' | 'dare';
export type PlayerIndex = 0 | 1;
export type CardDeck = 'standard' | 'position';
export type DifficultyStars = 1 | 2 | 3 | 4 | 5;
/** Runtime Position stars are 6–10; 1–5 remain in this type only for legacy save migration. */
export type PositionDifficultyStars = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
export type TurnAudience = 'male' | 'female' | 'both';
/** @deprecated Hydrated for old backups only. New writes use TurnAudience. */
export type CardAudience = TurnAudience | 'current' | 'opponent';
export type PositionFamily = 'oral' | 'blowjob' | 'handjob' | 'have_sex' | 'other';
export type PositionRecipient = 'male' | 'female' | 'both';
export type PositionRarity = 'luxury' | 'mythic';

export type PlayerPresentation = 'male' | 'female';
export type GarmentSlot = 'shirt' | 'pants' | 'bra' | 'underwear';
export type OutfitStage = 'dressed' | 'underwear_only' | 'empty';
export type StandardRemovalTarget = 'self' | 'opponent';
export type PositionRemovalTarget = 'male' | 'female' | 'both';
export type ClothingFamily = 'self' | 'opponent' | 'both' | 'choice' | 'challenge' | 'catch_up' | 'special';
export type ClothingIntensity = 'C1' | 'C2' | 'C3' | 'C4' | 'C5';
export type CardPhaseTag = 'gentle' | 'intimate' | 'passionate';
export type GameEndReason = 'pink_complete' | 'have_sex' | 'no_cards' | 'manual';
/** How long a game runs: Tim Hồng and the Position deck fill faster in a short one (progression.getGainScale). */
export type GameLength = 'standard' | 'short';
/** The couple's answer when Tim Hồng reaches half way (progression.PACE_CHECK_PERCENT). */
export type GamePace = 'slower' | 'steady' | 'hotter';
/** A Position family the couple can rule out. Have Sex is the last card of the game and always stays. */
export type ExcludablePositionFamily = Exclude<PositionFamily, 'have_sex'>;

/** What the couple rules out before the game (Setup, "Giới hạn của hai bạn"). */
export interface GameLimits {
  /** Position families that are never drawn. */
  excludedPositionFamilies: ExcludablePositionFamily[];
  /** Underwear stays on: no card, penalty or step before the Position deck asks for it. */
  keepUnderwear: boolean;
}

export interface GarmentConfig {
  styleId: string;
  color: string;
}

export interface EquippedGarment extends GarmentConfig {
  id: string;
  slot: GarmentSlot;
  originPresentation: PlayerPresentation;
  originalOwnerIndex?: PlayerIndex;
}

export interface OutfitConfig {
  presentation: PlayerPresentation;
  garments: Partial<Record<GarmentSlot, GarmentConfig>>;
}

export interface OutfitState {
  initial: OutfitConfig;
  equippedGarments: EquippedGarment[];
  /** Derived compatibility field. Runtime logic uses equippedGarments. */
  remainingSlots: GarmentSlot[];
  /**
   * Underwear kept on by the couple's limit (GameLimits.keepUnderwear). Drawn on the figure, but
   * outside the game: never counted, removed or swapped, and not part of `initial`.
   */
  keptGarments?: EquippedGarment[];
}

export type ClothingEffect =
  | { kind: 'remove_garment'; target: StandardRemovalTarget | PositionRemovalTarget }
  | { kind: 'swap_garments' };

export interface CardProgressionMetadata {
  difficultyStars: DifficultyStars;
  /** The player turn on which this card can be drawn. */
  turnAudience?: TurnAudience;
  /** @deprecated Legacy field retained for backup compatibility. */
  audience?: CardAudience;
  /** Overrides the global gain for this star rating when supplied. */
  intimacyGain?: number;
  actorStages?: OutfitStage[];
  partnerStages?: OutfitStage[];
  /** Explicit clothing metadata; legacy cards may omit it and use a safe derived fallback. */
  clothingFamily?: ClothingFamily;
  clothingIntensity?: ClothingIntensity;
  clothingCooldownFamily?: ClothingFamily;
  /** Content heat is independent from difficulty stars (1 = gentle, 10 = hottest). */
  heat?: number;
  /** Director pacing phase; can intentionally differ from the display level. */
  phaseTag?: CardPhaseTag;
}

export interface PositionMetadata {
  family: PositionFamily;
  /** Developer-defined label when family is `other`. */
  customLabel?: string;
  /** The player turn on which this card can be drawn. */
  turnAudience?: TurnAudience;
  /** @deprecated Legacy field retained for backup compatibility. */
  recipient?: PositionRecipient;
  /** Oral=1, blowjob=2, handjob=3, final rare card=4. */
  orderGroup: 1 | 2 | 3 | 4;
  rarity: PositionRarity;
  /** Position cards use an independent 1–10 star ladder. */
  difficultyStars?: PositionDifficultyStars;
  /** Overrides the Luxury gain for this position card. */
  luxuryGain?: number;
}

export interface CardAppearance {
  /** Display scale applied to either the built-in icon or uploaded illustration. */
  iconScale?: number;
  /** Display scale applied to every text group rendered inside the card. */
  textScale?: number;
  /** Visual distance in pixels between the illustration and the main card copy. */
  iconTextGap?: number;
}

export interface ProgressionBand {
  minPercent: number;
  maxPercent: number;
  typeWeights: Record<CardType, number>;
  starWeights: Record<DifficultyStars, number>;
}

export interface ProgressionConfig {
  bands: ProgressionBand[];
  starGains: Record<DifficultyStars, number>;
  cardRemovalBonus: number;
}

export interface LuxuryProgressionBand {
  minPercent: number;
  maxPercent: number;
  starWeights: Record<PositionDifficultyStars, number>;
}

export interface LuxuryProgressionConfig {
  bands: LuxuryProgressionBand[];
  starGains: Record<PositionDifficultyStars, number>;
  /** Independent chance (0–100) to draw a Have Sex card at 80–99% Luxury. */
  finalCardChance: number;
}

export type JourneyPhase = 'standard' | 'position_consent' | 'position' | 'final';

export interface IntimacyEvent {
  cardId: string;
  amount: number;
  /** surprise_bonus: the extra % of a "Lá bất ngờ" done (utils/surprises.ts). */
  source: 'completed_card' | 'card_clothing_removal' | 'surprise_bonus';
  track?: 'standard' | 'luxury';
  round: number;
  timestamp: number;
}

export interface PlayerRewardState {
  starBalance: number;
  totalStarsEarned: number;
  rerollsUsed: number;
  difficultyBoostsUsed: number;
}

export interface PendingDifficultyBoost {
  ownerPlayerIndex: PlayerIndex;
  targetPlayerIndex: PlayerIndex;
  queuedRound: number;
}

export interface RewardEvent {
  kind:
    | 'earned_stars'
    | 'rerolled_card'
    | 'queued_difficulty_boost'
    | 'refunded_difficulty_boost'
    | 'final_card_flips'
    | 'position_reroll'
    | 'position_pair'
    | 'position_family'
    | 'event_stars'
    /** Stars of a Biến tấu event turn (blindfold, dice, a kept table rule). */
    | 'remix_stars'
    /** Stars of Quà & bất ngờ: a golden card, a gift, the wheel, a chain, a bet won or lost to the player. */
    | 'surprise_stars'
    /** Stars put on a bet (taken from the bettor until the bet is settled). */
    | 'bet_stake';
  playerIndex: PlayerIndex;
  amount: number;
  round: number;
  timestamp: number;
  cardId?: string;
}

export type ClothingRemovalSource = 'card' | 'penalty' | 'preparation';

export type CardResolutionStatus = 'completed' | 'skipped' | 'rerolled' | 'passed' | 'final_viewed';

export interface CardResolutionEvent {
  id: string;
  cardId: string;
  playerIndex: PlayerIndex;
  status: CardResolutionStatus;
  deck: CardDeck;
  round: number;
  timestamp: number;
}

export interface PositionSessionStats {
  drawn: number;
  opened: number;
  completed: number;
  skipped: number;
}

export type CardGameplayEffect = { kind: 'pass_turn' };

export interface ClothingRemovalEvent {
  actorPlayerIndex: PlayerIndex;
  targetPlayerIndex: PlayerIndex;
  garmentSlot: GarmentSlot;
  garment: GarmentConfig;
  source: ClothingRemovalSource;
  action?: 'removed' | 'transferred' | 'replaced';
  garmentId?: string;
  toPlayerIndex?: PlayerIndex;
  cardId?: string;
  round: number;
  timestamp: number;
}

export interface CardItem {
  id: string;
  type: CardType;
  level: CardLevel;
  content: string;
  hint?: string;
  /**
   * Optional per-card countdown for truths, dares and position cards.
   * `undefined` inherits built-in metadata during edit merging, while `null`
   * records that a developer explicitly disabled the timer for this card.
   */
  timerSeconds?: number | null;
  isCustom?: boolean;
  icon?: string; // SVG icon name for card illustration
  customImage?: string; // Base64 data URL for custom uploaded icon
  /** IndexedDB key for uploaded illustrations. Legacy base64 uses customImage. */
  customImageId?: string;
  /** Marks a deliberate illustration override on an edited built-in card. */
  illustrationOverride?: boolean;
  /** Optional per-card visual sizing. Missing values use the normal 1× layout. */
  appearance?: CardAppearance;
  clothingEffect?: ClothingEffect | null;
  gameplayEffect?: CardGameplayEffect | null;
  /** Missing means a legacy/custom standard card. */
  deck?: CardDeck;
  /** Director metadata is stored on the card so every deck can participate. */
  heat?: number;
  phaseTag?: CardPhaseTag;
  progression?: CardProgressionMetadata | null;
  position?: PositionMetadata | null;
}

export interface Player {
  name: string;
  avatar: string; // Emoji or icon key
  color: string;
  completedCount: number;
  skippedCount: number;
}

/** Cổ điển (the default, the game as it has always been) or Biến tấu with its extras. */
export type PlayStyle = 'classic' | 'remix';

/** What Biến tấu adds; both on unless the couple turns one off. */
export interface RemixOptions {
  /** Blindfold, dice and table-rule event turns. */
  newEvents: boolean;
  /** Before the first draw, each writes up to three cards for the other. */
  partnerCards: boolean;
}

export interface GameSettings {
  levels: CardLevel[];
  roundsMode: 'unlimited' | 'target';
  targetRounds: number;
  privacyDefault: boolean; // Hide content until click
  drawMode: 'random' | 'choose'; // Allow player to pick Truth or Dare first or complete random
  outfits: [OutfitConfig, OutfitConfig];
  penaltyClothingEnabled: boolean;
  /** Missing in settings saved before it existed: 'standard'. */
  gameLength?: GameLength;
  /** Missing in settings saved before they existed: nothing ruled out. */
  limits?: GameLimits;
  /** The "Ẩn nhanh" button (and the H key): off unless the couple turns it on in Setup. */
  quickHide?: boolean;
  /** Missing in settings saved before it existed: Cổ điển. */
  playStyle?: PlayStyle;
  /** Read only when playStyle is 'remix'. */
  remix?: RemixOptions;
  /**
   * Quà & bất ngờ (utils/surprises.ts): surprise and golden cards, gift boxes, the lucky wheel,
   * chains, bets, light forfeits, shifted event marks. Missing (settings saved before): on.
   */
  surprises?: boolean;
}

export interface GameState {
  screen: 'intro' | 'setup' | 'game' | 'collection' | 'summary';
  player1: Player;
  player2: Player;
  currentPlayerIndex: 0 | 1;
  currentRound: number;
  selectedCard: CardItem | null;
  cardState: 'deck' | 'shuffling' | 'drawn_hidden' | 'drawn_revealed' | 'completed';
  drawnCardTypeChoice: CardType | null;
  history: {
    card: CardItem;
    player: string;
    action: 'completed' | 'skipped';
    timestamp: number;
  }[];
  favorites: string[]; // card IDs
}
