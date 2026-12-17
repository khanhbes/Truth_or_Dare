/**
 * The game table of the app.
 *
 * Rules and turn logic are the web's (truth-or-dare-for-couples/src/components/GameTable.tsx),
 * ported line for line down to `const toast`, so a change on the web can be brought over the same
 * way; `npm run check:shared` reports when the web file changes. Left out: keyboard focus and
 * shortcuts, and scrolling the page. After `const toast` comes the app's own layout for a phone
 * held sideways.
 */
// The web's effects set state, as the web does; ported unchanged, so the React Compiler leaves
// this component as it is.
/* eslint-disable react-hooks/set-state-in-effect */
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { LinearTransition, useReducedMotion } from 'react-native-reanimated';
import { Flag } from 'lucide-react-native';
import {
  CardItem,
  CardResolutionEvent,
  CardType,
  ClothingRemovalEvent,
  GameEndReason,
  GamePace,
  GarmentSlot,
  GameSettings,
  IntimacyEvent,
  JourneyPhase,
  LuxuryProgressionConfig,
  OutfitState,
  PendingDifficultyBoost,
  Player,
  PlayerIndex,
  PlayerRewardState,
  ProgressionConfig,
  RewardEvent,
} from '@/shared/types';
import { soundEngine } from '@/utils/audio';
import { fireFinalConfetti, fireHeartConfetti, fireMilestoneConfetti } from '@/utils/confetti';
import { TABLE_TIMING } from '@/shared/utils/motionTokens';
import { ConfirmDialog } from '@/components/game/ConfirmDialog';
import { PenaltyPrompt } from '@/components/dialogs/PenaltyPrompt';
import { GarmentRemovalDialog } from '@/components/dialogs/GarmentRemovalDialog';
import { GarmentSwapDialog } from '@/components/dialogs/GarmentSwapDialog';
import { DualGarmentRemovalDialog } from '@/components/dialogs/DualGarmentRemovalDialog';
import { CardSpark } from '@/components/game/CardSpark';
import { ChooseType } from '@/components/game/ChooseType';
import { EventTurn, RuleCheck } from '@/components/game/EventTurn';
import { GiftBox } from '@/components/game/GiftBox';
import { LuckyWheel } from '@/components/game/LuckyWheel';
import { StarBet } from '@/components/game/StarBet';
import { PartnerCardsWriter } from '@/components/game/PartnerCardsWriter';
import {
  addPartnerCard,
  createPartnerCards,
  finishWriting,
  isPartnerCardId,
  markPartnerCardPlayed,
  pickDuePartnerCard,
  removePartnerCard,
  toPartnerCardItem,
  type PartnerCard,
  type PartnerCardsState,
} from '@/shared/utils/partnerCards';
import type { PlayHistory } from '@/shared/utils/playHistory';
import { PaceCheck } from '@/components/game/PaceCheck';
import { FamilyPicker } from '@/components/game/FamilyPicker';
import { FinalChoice } from '@/components/game/FinalChoice';
import { GameHeader } from '@/components/game/GameHeader';
import { PairChoice } from '@/components/game/PairChoice';
import { PauseDialog } from '@/components/game/PauseDialog';
import { PlayerPanel } from '@/components/game/PlayerPanel';
import { PositionConsent } from '@/components/game/PositionConsent';
import { PositionEmpty } from '@/components/game/PositionEmpty';
import { TableActions } from '@/components/game/TableActions';
import { TableCard, type CardExit, type TableCardProps } from '@/components/game/TableCard';
import { TableDeck } from '@/components/game/TableDeck';
import { TableGuide, hasSeenTableGuide, type GuideAnchor, type GuideBox } from '@/components/game/TableGuide';
import { TableToast, type TableNotice } from '@/components/game/TableToast';
import { RemovalStage } from '@/components/game/RemovalStage';
import { TurnStrip } from '@/components/game/TurnStrip';
import { useActionGuard } from '@/components/game/useActionGuard';
import { useUndoWindow } from '@/components/game/useUndoWindow';
import { useWakeLock } from '@/components/game/useWakeLock';
import { ConfettiHost } from '@/components/game/ConfettiHost';
import { preloadCardArt } from '@/shared/components/CardIcons';
import { getRemovalTargetIndices } from '@/shared/utils/cardSelection';
import {
  GARMENT_LABELS,
  getOutfitStage,
  getEquippedGarment,
  getPresentGarmentSlots,
  getRemovableGarments,
  removeGarment,
  removeGarmentsFromBoth,
  swapGarments,
  usesRemix,
  usesSurprises,
} from '@/shared/utils/wardrobe';
import {
  FORFEIT_PAY_STARS,
  FORFEIT_PAY_STARS_INDEX,
  FORFEIT_SLICE_TEXT,
  GIFT_SLICE_TEXT,
  GIFT_TEXT,
  LIGHT_FORFEITS,
  SURPRISE_TEXT,
  fillSurpriseText,
} from '@/shared/data/surpriseCopy';
import {
  GIFT_STARS,
  STREAK_STARS,
  SURPRISE_HEART_BONUS,
  WHEEL_SLICES,
  addGiftToken,
  canOfferBet,
  convertTokensForPosition,
  createSurpriseState,
  endSurpriseTurn,
  findTokenHolder,
  finishGiftBox,
  finishWheel,
  getBonusKind,
  getStandardGainScale,
  goldenExtraStars,
  isWheelDue,
  passSurpriseTurn,
  pickForfeitIndex,
  pickGift,
  placeBet,
  recordSurpriseDraw,
  rollGoldenCard,
  returnStars,
  rollSurpriseDraw,
  settleBet,
  spendGiftToken,
  spinWheel,
  takeStars,
  type BonusCardKind,
  type GiftKind,
  type StarBet as SurpriseBet,
  type SurpriseState,
} from '@/shared/utils/surprises';
import type { MatchQuestion } from '@/shared/data/eventQuestions';
import type { DiceRoll } from '@/shared/data/eventDice';
import { PACE_NOTICE } from '@/shared/data/gameOptions';
import { PARTNER_CARD_NOTE, cardClothingText, completedToastText, penaltyLockedText, revealHintText } from '@/shared/data/tableCopy';
import {
  CARD_FEEDBACK_TEXT,
  getAvoidedCardIds,
  loadCardFeedback,
  saveCardFeedback,
  toggleCardFeedback,
  type CardFeedback,
  type CardFeedbackKind,
} from '@/shared/utils/cardFeedback';
import { deviceStorage } from '@/platform/deviceStorage';
import { extendTimer, getTimerPhase, requiresTimerStartBeforeCompletion, resolveCardTimerSeconds } from '@/shared/utils/cardTimer';
import {
  BLINDFOLD_STAR_REWARD,
  DICE_STAR_REWARD,
  DOUBLE_MULTIPLIER,
  MATCH_STAR_REWARD,
  RULE_STAR_REWARD,
  RULE_TURNS,
  countRuleTurn,
  createGameEvents,
  endTableRule,
  findTableRule,
  finishEvent,
  getDueEvent,
  isRuleCheckDue,
  pickMatchQuestions,
  pickTableRule,
  rollEventDice,
  startTableRule,
  type GameEventsState,
} from '@/shared/utils/gameEvents';
import type { FinalChoiceSnapshot, PairSnapshot, SessionCheckpoint, TableSnapshot } from '@/shared/utils/gameSession';
import {
  advanceClothingTurn,
  clothingEffectFamily,
  createClothingJourney,
  getActiveOpportunity,
  resolveClothingOpportunity,
} from '@/shared/utils/clothingJourney';
import {
  buildCardClock,
  consumeScheduledRemoval,
  createDynamicClothingSchedule,
  getActiveClothingRemovalTarget,
  getClothingPlanSlack,
  injectClothingDirective,
  getTruthLockReason,
  isClothingRestDraw,
  replanClothingSchedule,
  retimeClothingSchedule,
  shouldForceClothingDare,
  shouldInjectClothingDirective,
  updateDynamicClothingScheduler,
} from '@/shared/utils/dynamicClothingScheduler';
import {
  createCardDirectorState,
  recordDirectedCard,
  recordDirectorStarsSpent,
} from '@/shared/utils/cardDirector';
import {
  DIFFICULTY_BOOST_STAR_COST,
  FINAL_FLIP_THREE_STAR_COST,
  FINAL_FLIP_TWO_STAR_COST,
  POSITION_FAMILY_STAR_COST,
  POSITION_PAIR_STAR_COST,
  POSITION_REROLL_STAR_COST,
  REROLL_STAR_COST,
  awardStars,
  getSharedStarBalance,
  giftStars,
  giftStarsTo,
  refundPendingDifficultyBoost,
  spendReward,
  spendSharedStars,
} from '@/shared/utils/rewards';
import {
  DIFFICULTY_STARS,
  calculateCompletedCardIntimacy,
  calculateCompletedPositionLuxury,
  deriveDifficultyStars,
  derivePositionDifficultyStars,
  getCardDeck,
  getGainScale,
  getPaceBandShift,
  getStandardCardPerformerIndex,
  getJourneyDrawAnalysis,
  getLuxuryDrawProbabilities,
  getPositionFamilyOptions,
  isPaceCheckDue,
  selectJourneyCard,
  selectJourneyPair,
  selectLighterJourneyCard,
  selectSurpriseJourneyCard,
  POSITION_DIFFICULTY_STARS,
  selectLuxuryPositionCard,
  selectPositionPair,
  withoutExcludedPositionFamilies,
  type JourneyDrawProbabilities,
  type LuxuryDrawProbabilities,
  type PositionFamilyOption,
} from '@/shared/utils/progression';

interface GameTableProps {
  player1: Player;
  player2: Player;
  currentPlayerIndex: 0 | 1;
  currentRound: number;
  settings: GameSettings;
  outfitStates: [OutfitState, OutfitState];
  availableCards: CardItem[];
  favorites: string[];
  onToggleFavorite: (cardId: string) => void;
  onOpenCollection: () => void;
  onOpenRules: () => void;
  onOpenSummary: () => void;
  onFinishGame: (reason: GameEndReason) => void;
  isSuspended?: boolean;
  onUpdatePlayers: (p1: Player, p2: Player) => void;
  onUpdateOutfits: (outfits: [OutfitState, OutfitState]) => void;
  onAddClothingRemovalEvent: (event: ClothingRemovalEvent) => void;
  unlockedCardIds: string[];
  onUnlockCard: (cardId: string) => void;
  onNextTurn: () => void;
  progressionConfig: ProgressionConfig;
  luxuryProgressionConfig: LuxuryProgressionConfig;
  intimacyPercent: number;
  luxuryIntimacyPercent: number;
  journeyPhase: JourneyPhase;
  sessionPositionCardIds: string[];
  onIntimacyPercentChange: (value: number) => void;
  onLuxuryIntimacyPercentChange: (value: number) => void;
  onAddIntimacyEvents: (events: IntimacyEvent[]) => void;
  onJourneyPhaseChange: (phase: JourneyPhase) => void;
  onSessionPositionCardIdsChange: (cardIds: string[]) => void;
  playerRewards: [PlayerRewardState, PlayerRewardState];
  pendingDifficultyBoosts: PendingDifficultyBoost[];
  onPlayerRewardsChange: (rewards: [PlayerRewardState, PlayerRewardState]) => void;
  onPendingDifficultyBoostsChange: (boosts: PendingDifficultyBoost[]) => void;
  onAddRewardEvent: (event: RewardEvent) => void;
  onAddCardResolutionEvent: (event: CardResolutionEvent) => void;
  onDrawPositionCard: (cardId: string) => void;
  onOpenPositionCard: (cardId: string) => void;
  onNavigationLockChange?: (locked: boolean) => void;
  coupleName?: string;
  onOpenAccountModal?: () => void;
  /** Continues a saved game; only read when the table mounts. */
  initialSnapshot?: TableSnapshot | null;
  /** Called whenever the table is in a state worth saving. */
  onSnapshot?: (snapshot: TableSnapshot) => void;
  /** Changes when the Back button asks to leave the game. */
  endRequestId?: number;
  /** The game outside the table as it is now, and the way back to it. */
  onCheckpoint: () => SessionCheckpoint;
  onRestoreCheckpoint: (checkpoint: SessionCheckpoint) => void;
  /** Quick hide, or the tab is in the background: nothing stays readable. */
  concealed?: boolean;
  /** Missing when the couple did not turn the Ẩn nhanh button on. */
  onQuickHide?: () => void;
  /** Changes when the rules ask to show the table guide again. */
  guideRequestId?: number;
  /** Xoay vòng: the cards of the last games, read when the game starts (playHistory.ts). */
  playHistory?: PlayHistory | null;
}

/** Intimacy level below which skipping never asks for a garment as penalty. */
const PENALTY_GARMENT_MIN_PERCENT = 20;

type FinalChoiceState = FinalChoiceSnapshot;
type Outfits = [OutfitState, OutfitState];

/** A garment is coming off: the light, then the new outfit, then the turn goes on. */
interface RemovalScene {
  targets: PlayerIndex[];
  /** What the figures wear during the scene; null while only the light is on. */
  outfits: Outfits | null;
  /** Said once the garment is off (RemovalStage). */
  announcement: string;
}

type ProbabilitySnapshot =
  | { deck: 'standard'; probabilities: JourneyDrawProbabilities }
  | { deck: 'position'; probabilities: LuxuryDrawProbabilities };

/** A standard card that is about to be played. */
interface DrawnCard {
  card: CardItem;
  used: string[];
  probabilities: JourneyDrawProbabilities;
}

/** Everything a finished turn changes, as it was before. */
interface TurnCheckpoint {
  /** 'spend': stars just spent (Tăng khó, Đổi lá); the table goes back to that moment. */
  kind: 'turn' | 'spend';
  session: SessionCheckpoint;
  /** null: nothing was on the table (Tăng khó before a draw). */
  card: CardItem | null;
  wasRerolled: boolean;
  trigger: TableSnapshot['clothingTrigger'];
  usedCardIds: string[];
  clothingJourney: TableSnapshot['clothingJourney'];
  clothingScheduler: TableSnapshot['clothingScheduler'];
  cardDirector: TableSnapshot['cardDirector'];
  events: GameEventsState;
  lighterUsed: [boolean, boolean];
  /** Quà & bất ngờ: chain, tokens, gift box, bet. */
  extras: SurpriseState;
  probabilities: ProbabilitySnapshot | null;
  timer: { seconds: number | null; total: number; started: boolean; timedOut: boolean };
}

/** One draw: shuffle, the card lifts off the deck, the card turns over. */
interface DrawSequence {
  place: () => void;
  reveal: () => void;
  placed: boolean;
}

const JOURNEY_MILESTONES = [25, 50, 75, 100];
const crossesMilestone = (before: number, after: number): boolean =>
  JOURNEY_MILESTONES.some((milestone) => before < milestone && after >= milestone);

const countGarments = (outfits: readonly OutfitState[]): number =>
  outfits.reduce((sum, outfit) => sum + getPresentGarmentSlots(outfit).length, 0);

export const GameTable: React.FC<GameTableProps> = ({
  player1,
  player2,
  currentPlayerIndex,
  currentRound,
  settings,
  outfitStates,
  availableCards,
  favorites,
  onToggleFavorite,
  onOpenCollection,
  onOpenRules,
  onOpenSummary,
  onFinishGame,
  isSuspended = false,
  onUpdatePlayers,
  onUpdateOutfits,
  onAddClothingRemovalEvent,
  unlockedCardIds,
  onUnlockCard,
  onNextTurn,
  progressionConfig,
  luxuryProgressionConfig,
  intimacyPercent,
  luxuryIntimacyPercent,
  journeyPhase,
  sessionPositionCardIds,
  onIntimacyPercentChange,
  onLuxuryIntimacyPercentChange,
  onAddIntimacyEvents,
  onJourneyPhaseChange,
  onSessionPositionCardIdsChange,
  playerRewards,
  pendingDifficultyBoosts,
  onPlayerRewardsChange,
  onPendingDifficultyBoostsChange,
  onAddRewardEvent,
  onAddCardResolutionEvent,
  onDrawPositionCard,
  onOpenPositionCard,
  onNavigationLockChange,
  coupleName,
  onOpenAccountModal,
  initialSnapshot = null,
  onSnapshot,
  endRequestId = 0,
  onCheckpoint,
  onRestoreCheckpoint,
  concealed = false,
  onQuickHide,
  guideRequestId = 0,
  playHistory = null,
}) => {
  const [isMuted, setIsMuted] = useState(soundEngine.getMuted());
  const [isMusicOn, setIsMusicOn] = useState(soundEngine.isMusicOn());
  const [hapticsOn, setHapticsOn] = useState(soundEngine.getHapticsOn());
  const [canVibrate] = useState(() => soundEngine.canVibrate());
  const reduceMotion = Boolean(useReducedMotion());
  const figureMood = journeyPhase === 'standard' ? Math.min(1, intimacyPercent / 100) : 1;
  const previousPhaseRef = useRef(journeyPhase);
  useEffect(() => {
    const previous = previousPhaseRef.current;
    previousPhaseRef.current = journeyPhase;
    if (previous === journeyPhase || journeyPhase !== 'position_consent') return;
    soundEngine.play('deck');
    soundEngine.haptic([30, 60, 30, 60, 80]);
    if (!reduceMotion) fireHeartConfetti();
  }, [journeyPhase, reduceMotion]);
  const [showPenaltyPrompt, setShowPenaltyPrompt] = useState(false);
  const [usedCardIds, setUsedCardIds] = useState<string[]>(initialSnapshot?.usedCardIds ?? []);
  const [clothingJourney, setClothingJourney] = useState(() =>
    initialSnapshot?.clothingJourney ?? createClothingJourney(),
  );
  // Quà & bất ngờ (utils/surprises.ts): on unless turned off in Setup, in either play style. The
  // game's temperament also sets how fast Tim Hồng fills, so the card clock is built with it.
  const surprisesOn = usesSurprises(settings);
  const [extras, setExtras] = useState<SurpriseState>(() => initialSnapshot?.extras ?? createSurpriseState(Math.random));
  const [dynamicClothingScheduler, setDynamicClothingScheduler] = useState(() =>
    initialSnapshot?.clothingScheduler
      ?? createDynamicClothingSchedule(
        outfitStates,
        Math.random,
        buildCardClock(progressionConfig, getStandardGainScale(settings.gameLength, null, extras, surprisesOn)),
      ),
  );
  const currentTriggerRef = useRef<{ itemId: string; targetIndex: PlayerIndex } | null>(
    initialSnapshot?.clothingTrigger ?? null,
  );
  const [cardDirectorState, setCardDirectorState] = useState(() =>
    initialSnapshot?.cardDirector ?? createCardDirectorState(unlockedCardIds),
  );
  const [drawError, setDrawError] = useState<string | null>(null);
  const [liveMessage, setLiveMessage] = useState<string>('');
  const [notice, setNotice] = useState<TableNotice | null>(
    initialSnapshot ? { tone: 'restored', text: 'Đã khôi phục ván đang chơi.' } : null,
  );
  const warn = (text: string) => setNotice({ tone: 'warning', text });
  // "Không hợp với tụi mình" / "Lá này có lỗi": kept on this device, read again at every draw.
  const [cardFeedback, setCardFeedback] = useState<CardFeedback>(() => loadCardFeedback(deviceStorage()));
  const avoidedCardIds = useMemo(() => getAvoidedCardIds(cardFeedback), [cardFeedback]);
  const handleCardFeedback = (cardId: string, kind: CardFeedbackKind) => {
    const next = toggleCardFeedback(cardFeedback, cardId, kind);
    setCardFeedback(next);
    saveCardFeedback(deviceStorage(), next);
    const marked = next[cardId]?.kind === kind;
    setNotice({ tone: 'calm', text: marked ? CARD_FEEDBACK_TEXT[kind].notice : 'Đã bỏ đánh dấu lá này' });
    setLiveMessage(marked ? `${CARD_FEEDBACK_TEXT[kind].done}. ${CARD_FEEDBACK_TEXT[kind].notice}.` : 'Đã bỏ đánh dấu lá này.');
  };
  const [removalRequest, setRemovalRequest] = useState<{
    source: 'card' | 'penalty' | 'preparation';
    targetIndex: PlayerIndex;
  } | null>(null);
  const [showSwapDialog, setShowSwapDialog] = useState(false);
  const [showDualRemovalDialog, setShowDualRemovalDialog] = useState(false);
  const [finalChoice, setFinalChoice] = useState<FinalChoiceState | null>(initialSnapshot?.finalChoice ?? null);
  // Biến tấu with "Sự kiện mới" plans the blindfold, dice and rule turns; Cổ điển the classic three.
  /** The light forfeit spun in the penalty prompt; it is paid when the couple says it is done. */
  const pendingForfeitRef = useRef<number | null>(null);
  // With the surprises, each event comes at a Tim Hồng % drawn around its milestone.
  const [gameEvents, setGameEvents] = useState<GameEventsState>(() => initialSnapshot?.events
    ?? createGameEvents(intimacyPercent, Math.random, usesRemix(settings, 'newEvents') ? 'remix' : 'classic', surprisesOn));
  /** Questions of the "Đoán ý" turn that is being played. */
  const [matchQuestions, setMatchQuestions] = useState<MatchQuestion[] | null>(null);
  const [diceRoll, setDiceRoll] = useState<DiceRoll | null>(null);
  // Biến tấu, "Lá tự viết cho nhau": written before the first draw, then they wait for their moment.
  const [partnerCards, setPartnerCards] = useState<PartnerCardsState | null>(() => (initialSnapshot
    ? initialSnapshot.partnerCards ?? null
    : usesRemix(settings, 'partnerCards') ? createPartnerCards() : null));
  const [lighterUsed, setLighterUsed] = useState<[boolean, boolean]>(initialSnapshot?.lighterUsed ?? [false, false]);
  const [pair, setPair] = useState<PairSnapshot | null>(initialSnapshot?.pair ?? null);
  /** The answer at the pace check-in half way through Tim Hồng; null before it. */
  const [pace, setPace] = useState<GamePace | null>(initialSnapshot?.pace ?? null);
  const [pairOpen, setPairOpen] = useState(false);
  const [familyOptions, setFamilyOptions] = useState<PositionFamilyOption[] | null>(null);
  const [showEndConfirm, setShowEndConfirm] = useState(false);
  const [showPause, setShowPause] = useState(false);
  const [scene, setScene] = useState<RemovalScene | null>(null);
  const [cardExit, setCardExit] = useState<CardExit>('skipped');
  const [quickFlip, setQuickFlip] = useState(false);
  const [sparkId, setSparkId] = useState(0);

  // Card draw state machine
  const [drawState, setDrawState] = useState<
    'idle' | 'selecting_type' | 'shuffling' | 'drawing' | 'drawn'
  >(initialSnapshot?.activeCard ? 'drawn' : 'idle');
  const [activeCard, setActiveCard] = useState<CardItem | null>(initialSnapshot?.activeCard ?? null);
  const [isRevealed, setIsRevealed] = useState<boolean>(!settings.privacyDefault);
  const [cardFlipped, setCardFlipped] = useState<boolean>(Boolean(initialSnapshot?.activeCard));

  // Countdown of the open card
  const [timerSeconds, setTimerSeconds] = useState<number | null>(() =>
    initialSnapshot?.activeCard ? resolveCardTimerSeconds(initialSnapshot.activeCard) : null,
  );
  /** A full ring: the card's time with everything that was added. */
  const [timerTotal, setTimerTotal] = useState(() => timerSeconds ?? 0);
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(false);
  const [hasTimerStarted, setHasTimerStarted] = useState(false);
  const [activeCardWasRerolled, setActiveCardWasRerolled] = useState(initialSnapshot?.activeCardWasRerolled ?? false);
  const [drawProbabilitySnapshot, setDrawProbabilitySnapshot] = useState<ProbabilitySnapshot | null>(null);
  const didPlayTimerAlarmRef = useRef(false);
  /**
   * The countdown of the open card ran out at least once. "+15s" or starting it again does not
   * clear it: a bet on the card is lost all the same (Đặt cược). Only a new card clears it.
   */
  const timedOutRef = useRef(false);
  const completionCommittedRef = useRef(false);
  const drawTimeoutsRef = useRef<number[]>([]);
  const drawSequenceRef = useRef<DrawSequence | null>(null);
  const sceneTimeoutsRef = useRef<number[]>([]);
  /** Ends the garment scene at once (a tap on RemovalStage); null when none is playing. */
  const finishSceneRef = useRef<(() => void) | null>(null);
  const wasTimerRunningBeforeSuspendRef = useRef(false);
  /** The Position card whose opening has already been counted. */
  const openedPositionIdRef = useRef<string | null>(null);
  const concealedRef = useRef(concealed);
  concealedRef.current = concealed;

  const currentPlayer = currentPlayerIndex === 0 ? player1 : player2;
  // Keep the unrevealed card out of the content-rendering branch entirely.
  // Metadata such as id/type is still available for resolution and tracking.
  const revealedCard = isRevealed ? activeCard : null;
  const performingPlayerIndex = activeCard
    ? getStandardCardPerformerIndex(activeCard, currentPlayerIndex)
    : currentPlayerIndex;
  const performingPlayer = performingPlayerIndex === 0 ? player1 : player2;
  const activeDifficultyBoost = pendingDifficultyBoosts.find(
    (boost) => boost.targetPlayerIndex === currentPlayerIndex,
  ) ?? null;
  const activeClothingOpportunity = getActiveOpportunity(clothingJourney, intimacyPercent);
  const preferredClothingFamily = activeClothingOpportunity?.eventType === 'catch_up'
    ? 'opponent' as const
    : activeClothingOpportunity?.eventType ?? null;
  // "Has this player removed anything yet?" comes from the outfits themselves:
  // the journey flag only updated when a removal coincided with an open
  // opportunity, so it often stayed false after real removals.
  const firstRemoval = useMemo(
    () => outfitStates.map((outfit) =>
      getPresentGarmentSlots(outfit).length < Object.keys(outfit.initial.garments).length,
    ) as [boolean, boolean],
    [outfitStates],
  );
  // The Position families the couple left out never reach the table (Have Sex always stays).
  const excludedFamilies = settings.limits?.excludedPositionFamilies;
  const deck = useMemo(
    () => withoutExcludedPositionFamilies(availableCards, excludedFamilies),
    [availableCards, excludedFamilies],
  );
  // How much each card fills for this game's length, pace and temperament (Tim Hồng only), and the
  // card clock the removals follow.
  const standardGainScale = getStandardGainScale(settings.gameLength, pace, extras, surprisesOn);
  const positionGainScale = getGainScale(settings.gameLength, pace, 'position');
  const cardClock = useMemo(
    () => buildCardClock(progressionConfig, standardGainScale, getPaceBandShift(pace)),
    [progressionConfig, standardGainScale, pace],
  );
  // The draw right after a garment came off brings no removal of its own.
  const clothingRest = isClothingRestDraw(dynamicClothingScheduler, intimacyPercent, outfitStates, cardClock, currentRound);
  // The SAME options feed the on-screen odds and the real draw, so the
  // displayed percentages are exactly the ones the selector uses.
  const journeySelectionOptions = useMemo(() => ({
    cards: deck,
    actorIndex: currentPlayerIndex,
    outfits: outfitStates,
    usedCardIds,
    levels: settings.levels,
    intimacyPercent,
    config: progressionConfig,
    difficultyBoost: Boolean(activeDifficultyBoost),
    accountUnlockedCardIds: unlockedCardIds,
    avoidedCardIds,
    playHistory,
    preferredClothingFamily,
    clothingHistory: clothingJourney.history,
    firstRemoval,
    directorState: cardDirectorState,
    bandShift: getPaceBandShift(pace),
    clothingRest,
  }), [
    deck, currentPlayerIndex, outfitStates, usedCardIds,
    settings.levels, intimacyPercent, progressionConfig, activeDifficultyBoost,
    unlockedCardIds, avoidedCardIds, playHistory, preferredClothingFamily, clothingJourney, firstRemoval, cardDirectorState, pace,
    clothingRest,
  ]);
  const dueClothingTrigger = useMemo(
    () => getActiveClothingRemovalTarget(dynamicClothingScheduler, intimacyPercent, outfitStates, cardClock, currentRound),
    [dynamicClothingScheduler, intimacyPercent, outfitStates, cardClock, currentRound],
  );
  // A due removal makes the random draw a Dare.
  const forceClothingDare = shouldForceClothingDare(dueClothingTrigger);
  const drawAnalysis = useMemo(
    () => getJourneyDrawAnalysis(journeySelectionOptions),
    [journeySelectionOptions],
  );
  // A forced removal makes the random draw a Dare; show those odds.
  const displayedDrawAnalysis = useMemo(() => {
    if (!forceClothingDare || settings.drawMode === 'choose') return drawAnalysis;
    const dareAnalysis = getJourneyDrawAnalysis({ ...journeySelectionOptions, preferredType: 'dare' });
    return dareAnalysis.candidates.length > 0 ? dareAnalysis : drawAnalysis;
  }, [forceClothingDare, settings.drawMode, drawAnalysis, journeySelectionOptions]);
  const availableDrawTypes = drawAnalysis.availableTypes;
  // Choosing Truth must not be a way around a due removal, and at 100% a Truth adds nothing.
  const truthLockedReason = getTruthLockReason({
    availableTypes: availableDrawTypes,
    forceClothingDare,
    intimacyPercent,
  });
  const drawProbabilities = drawProbabilitySnapshot?.deck === 'standard'
    ? drawProbabilitySnapshot.probabilities
    : displayedDrawAnalysis.probabilities;
  const currentLuxuryProbabilities = useMemo(
    () =>
      journeyPhase === 'position' || journeyPhase === 'position_consent'
        ? getLuxuryDrawProbabilities({
            cards: deck,
            actorIndex: currentPlayerIndex,
            outfits: outfitStates,
            usedCardIds: sessionPositionCardIds,
            luxuryPercent: luxuryIntimacyPercent,
            config: luxuryProgressionConfig,
          })
        : null,
    [journeyPhase, deck, currentPlayerIndex, outfitStates, sessionPositionCardIds, luxuryIntimacyPercent, luxuryProgressionConfig],
  );
  const luxuryDrawProbabilities = drawProbabilitySnapshot?.deck === 'position'
    ? drawProbabilitySnapshot.probabilities
    : currentLuxuryProbabilities;
  const displayOutfits = scene?.outfits ?? outfitStates;
  const navigationLocked = drawState === 'shuffling' || drawState === 'drawing' || scene !== null;
  const isPaused = isSuspended || concealed || showEndConfirm || showPause;
  useWakeLock(!isPaused);

  // A finished turn can be taken back for a few seconds.
  const [undoHovered, setUndoHovered] = useState(false);
  const undoHeld = isPaused || undoHovered;
  const { pending: undo, open: openUndo, close: closeUndo, take: takeUndo } = useUndoWindow<TurnCheckpoint>(undoHeld);
  useEffect(() => { if (!undo) setUndoHovered(false); }, [undo]);

  useEffect(() => {
    onNavigationLockChange?.(navigationLocked);
  }, [navigationLocked, onNavigationLockChange]);

  // Saved between animations only, so a reload never lands in the middle of a draw.
  useEffect(() => {
    if (!onSnapshot || navigationLocked) return;
    onSnapshot({
      usedCardIds,
      clothingJourney,
      clothingScheduler: dynamicClothingScheduler,
      cardDirector: cardDirectorState,
      activeCard: drawState === 'drawn' ? activeCard : null,
      activeCardWasRerolled,
      clothingTrigger: drawState === 'drawn' ? currentTriggerRef.current : null,
      finalChoice,
      events: gameEvents,
      lighterUsed,
      pair,
      pace,
      partnerCards,
      extras,
    });
  }, [
    onSnapshot, navigationLocked, usedCardIds, clothingJourney, dynamicClothingScheduler,
    cardDirectorState, drawState, activeCard, activeCardWasRerolled, finalChoice,
    gameEvents, lighterUsed, pair, pace, partnerCards, extras,
  ]);

  // Illustrations are not stored with a saved game; they return once the catalog has loaded.
  useEffect(() => {
    if (!initialSnapshot) return;
    const withImage = (card: CardItem): CardItem => {
      if (card.customImage) return card;
      const image = availableCards.find((item) => item.id === card.id)?.customImage;
      return image ? { ...card, customImage: image } : card;
    };
    setActiveCard((card) => (card ? withImage(card) : card));
    setFinalChoice((choice) => {
      if (!choice) return choice;
      const candidates = choice.candidates.map(withImage);
      return candidates.some((card, index) => card !== choice.candidates[index]) ? { ...choice, candidates } : choice;
    });
    setPair((current) => {
      if (!current) return current;
      const [first, second] = current.options.map((option) => ({ ...option, card: withImage(option.card) }));
      return first.card !== current.options[0].card || second.card !== current.options[1].card
        ? { ...current, options: [first, second] }
        : current;
    });
  }, [availableCards, initialSnapshot]);

  // The Back button asks first instead of dropping the game (after a running animation).
  const handledEndRequestRef = useRef(endRequestId);
  useEffect(() => {
    if (endRequestId === handledEndRequestRef.current || navigationLocked) return;
    handledEndRequestRef.current = endRequestId;
    setShowEndConfirm(true);
  }, [endRequestId, navigationLocked]);

  useEffect(() => {
    if (isPaused) {
      if (isTimerRunning) wasTimerRunningBeforeSuspendRef.current = true;
      setIsTimerRunning(false);
      soundEngine.stopTimerAlarm();
      return;
    }
    if (wasTimerRunningBeforeSuspendRef.current && timerSeconds !== null && timerSeconds > 0) {
      wasTimerRunningBeforeSuspendRef.current = false;
      setIsTimerRunning(true);
    }
  }, [isPaused, isTimerRunning, timerSeconds]);

  // Out of sight: cards go face down and the countdown waits until somebody starts it again.
  useEffect(() => {
    if (!concealed) return;
    wasTimerRunningBeforeSuspendRef.current = false;
    setIsTimerRunning(false);
    setIsRevealed(false);
    setPairOpen(false);
    closeUndo();
  }, [concealed, closeUndo]);

  // The score follows the game, and waits with it.
  useEffect(() => {
    const standardPhase = journeyPhase === 'standard' || journeyPhase === 'position_consent';
    soundEngine.setMusicHeat(standardPhase ? intimacyPercent * 0.006 : 0.6 + luxuryIntimacyPercent * 0.004);
  }, [journeyPhase, intimacyPercent, luxuryIntimacyPercent]);
  useEffect(() => {
    soundEngine.setMusicHeld(showPause || concealed);
  }, [showPause, concealed]);
  useEffect(() => () => {
    soundEngine.setMusicHeld(false);
    soundEngine.setMusicHeat(0);
  }, []);

  // Countdown uses one disposable timeout per second. The alarm is handled by
  // the guarded transition effect below, outside the state updater, so React
  // Strict Mode cannot accidentally schedule it twice.
  useEffect(() => {
    if (isPaused || !isTimerRunning || timerSeconds === null || timerSeconds <= 0) return;

    const currentSeconds = timerSeconds;
    const timeout = window.setTimeout(() => {
      // Felt from 10 seconds before the end (a light tap each second), heard with 5, 4, 3, 2 and 1
      // on the card; the bell takes over at 0.
      const phase = getTimerPhase(currentSeconds - 1, timerTotal);
      if (phase === 'urgent') {
        soundEngine.playTick();
        soundEngine.haptic(20);
      } else if (phase === 'glow') {
        soundEngine.haptic(10);
      }
      setTimerSeconds((latestSeconds) =>
        latestSeconds === currentSeconds ? Math.max(0, currentSeconds - 1) : latestSeconds,
      );
    }, 1000);

    return () => window.clearTimeout(timeout);
  }, [isPaused, isTimerRunning, timerSeconds, timerTotal]);

  useEffect(() => {
    if (isPaused || timerSeconds !== 0 || didPlayTimerAlarmRef.current) return;

    didPlayTimerAlarmRef.current = true;
    timedOutRef.current = true;
    setIsTimerRunning(false);
    soundEngine.playTimerAlarm(3000);
    setLiveMessage('Hết giờ. Chuông đang báo trong khoảng 3 giây.');
  }, [isPaused, timerSeconds]);

  useEffect(
    () => () => {
      drawTimeoutsRef.current.forEach(window.clearTimeout);
      drawTimeoutsRef.current = [];
      sceneTimeoutsRef.current.forEach(window.clearTimeout);
      sceneTimeoutsRef.current = [];
      soundEngine.stopTimerAlarm();
    },
    [],
  );

  const scheduleDrawStep = (callback: () => void, delay: number) => {
    const timeout = window.setTimeout(() => {
      drawTimeoutsRef.current = drawTimeoutsRef.current.filter((id) => id !== timeout);
      callback();
    }, delay);
    drawTimeoutsRef.current.push(timeout);
  };

  /** The web lets go of the keyboard focus here; a phone has none to let go of. */
  const releaseActionFocus = () => undefined;

  // Shuffle, lift and turn over. The whole draw stays under 1.6 s and a tap skips the rest.
  const finishDrawSequence = () => {
    const sequence = drawSequenceRef.current;
    if (!sequence) return;
    drawSequenceRef.current = null;
    releaseActionFocus();
    soundEngine.playCardFlip();
    sequence.reveal();
  };

  const placeDrawnCard = (liftMs: number) => {
    const sequence = drawSequenceRef.current;
    if (!sequence || sequence.placed) return;
    sequence.placed = true;
    soundEngine.haptic(12);
    sequence.place();
    scheduleDrawStep(finishDrawSequence, liftMs);
  };

  const startDrawSequence = (card: CardItem, place: () => void, reveal: () => void) => {
    drawSequenceRef.current = { place, reveal, placed: false };
    releaseActionFocus();
    preloadCardArt(card);
    setQuickFlip(false);
    setDrawState('shuffling');
    soundEngine.playShuffle();
    scheduleDrawStep(
      () => placeDrawnCard(reduceMotion ? TABLE_TIMING.reducedLift : TABLE_TIMING.lift),
      reduceMotion ? TABLE_TIMING.reducedShuffle : TABLE_TIMING.shuffle,
    );
  };

  const skipDrawSequence = () => {
    const sequence = drawSequenceRef.current;
    if (!sequence) return;
    drawTimeoutsRef.current.forEach(window.clearTimeout);
    drawTimeoutsRef.current = [];
    setQuickFlip(true);
    if (sequence.placed) finishDrawSequence();
    else placeDrawnCard(40);
  };

  /**
   * Light on the player, the garment comes off, and only then the points and the
   * next turn. Nothing is committed before the end, so a reload in the middle
   * simply shows the open card again.
   */
  const playRemovalScene = (targets: PlayerIndex[], outfits: Outfits, announcement: string, commit: () => void) => {
    if (reduceMotion) {
      commit();
      setLiveMessage(announcement);
      return;
    }
    const later = (callback: () => void, delay: number) => {
      sceneTimeoutsRef.current.push(window.setTimeout(callback, delay));
    };
    // The figures come to the middle of the screen (RemovalStage), as on phones on the web.
    let garmentOff = false;
    const takeOff = () => {
      if (garmentOff) return;
      garmentOff = true;
      soundEngine.playGarment();
      soundEngine.haptic([18, 40, 30]);
      setLiveMessage(announcement);
      setScene({ targets, outfits, announcement });
    };
    const finish = () => {
      if (finishSceneRef.current !== finish) return;
      finishSceneRef.current = null;
      sceneTimeoutsRef.current.forEach(window.clearTimeout);
      sceneTimeoutsRef.current = [];
      if (!garmentOff) takeOff();
      setScene(null);
      commit();
    };
    finishSceneRef.current = finish;
    setScene({ targets, outfits: null, announcement });
    later(takeOff, TABLE_TIMING.spotlight);
    later(finish, TABLE_TIMING.spotlight + TABLE_TIMING.garmentOff);
  };

  // A message with "Hoàn tác" stays as long as the turn can be taken back.
  useEffect(() => {
    if (!notice || undo) return;
    const timeout = window.setTimeout(
      () => setNotice(null),
      notice.tone === 'warning' || notice.tone === 'restored' ? 4200 : 3000,
    );
    return () => window.clearTimeout(timeout);
  }, [notice, undo]);
  const undoNoticeRef = useRef<TableNotice | null>(null);
  useEffect(() => {
    if (undo) undoNoticeRef.current = notice;
    else setNotice((current) => (current === undoNoticeRef.current ? null : current));
    // Only when the window opens or closes: the message of that moment belongs to it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [undo]);

  useEffect(() => {
    if (sparkId === 0) return;
    const timeout = window.setTimeout(() => setSparkId(0), TABLE_TIMING.spark);
    return () => window.clearTimeout(timeout);
  }, [sparkId]);

  const handleToggleMute = () => {
    setIsMuted(soundEngine.toggleMute());
    setIsMusicOn(soundEngine.isMusicOn());
  };

  const handleToggleMusic = () => {
    setIsMusicOn(soundEngine.toggleBackgroundMusic());
    setIsMuted(soundEngine.getMuted());
  };

  /** Face down by default, and always while the table is out of sight. */
  const opensFaceUp = () => !settings.privacyDefault && !concealedRef.current;

  /** Gets a card's countdown ready (or clears it); it runs once somebody starts it. */
  const prepareTimer = (card: CardItem | null) => {
    const seconds = resolveCardTimerSeconds(card);
    soundEngine.stopTimerAlarm();
    didPlayTimerAlarmRef.current = false;
    timedOutRef.current = false;
    wasTimerRunningBeforeSuspendRef.current = false;
    setTimerSeconds(seconds);
    setTimerTotal(seconds ?? 0);
    setHasTimerStarted(false);
    setIsTimerRunning(false);
  };

  const handleTimerExtend = (extra: number) => {
    if (isPaused || !hasTimerStarted || timerSeconds === null) return;
    const seconds = extendTimer(timerSeconds, extra);
    soundEngine.stopTimerAlarm();
    didPlayTimerAlarmRef.current = false;
    if (timerSeconds === 0) setIsTimerRunning(true);
    setTimerSeconds(seconds);
    setTimerTotal((total) => Math.max(total, seconds));
    setLiveMessage(`Đã thêm ${extra} giây, còn ${seconds} giây.`);
  };

  const handleTimerControl = () => {
    if (isPaused) return;
    if (!hasTimerStarted) {
      if (timerSeconds === null || timerSeconds <= 0) return;
      didPlayTimerAlarmRef.current = false;
      setHasTimerStarted(true);
      setIsTimerRunning(true);
      setLiveMessage(`Đã bắt đầu thực hiện. Còn ${timerSeconds} giây.`);
      return;
    }
    if (timerSeconds === 0) {
      const resetSeconds = resolveCardTimerSeconds(activeCard);
      if (resetSeconds === null) return;

      soundEngine.stopTimerAlarm();
      didPlayTimerAlarmRef.current = false;
      setTimerSeconds(resetSeconds);
      setTimerTotal(resetSeconds);
      setIsTimerRunning(true);
      setHasTimerStarted(true);
      setLiveMessage('Đã bắt đầu đếm lại thời gian.');
      return;
    }

    setIsTimerRunning((running) => !running);
  };

  // Initiate Draw Process
  const handleStartDraw = () => {
    closeUndo();
    soundEngine.playTick();
    setDrawError(null);
    // Biến tấu: a card the partner wrote may take this draw (not while a "Tăng khó" waits for it).
    const written = activeDifficultyBoost ? null : pickDuePartnerCard(partnerCards, {
      recipient: currentPlayerIndex,
      intimacyPercent,
      clothingDue: dueClothingTrigger !== null,
    });
    if (written) {
      dealPartnerCard(written);
      return;
    }
    // Quà & bất ngờ: the partner won "Chọn lá cho đối phương" and picks this card from two.
    const chooser: PlayerIndex = currentPlayerIndex === 0 ? 1 : 0;
    if (surprisesOn && extras.tokens[chooser].pickForPartner > 0 && !activeDifficultyBoost) {
      const chosen = (forceClothingDare ? selectJourneyPair({ ...journeySelectionOptions, preferredType: 'dare' }) : null)
        ?? selectJourneyPair(journeySelectionOptions);
      if (chosen) {
        setExtras((current) => spendGiftToken(current, chooser, 'pickForPartner') ?? current);
        setDrawProbabilitySnapshot({ deck: 'standard', probabilities: chosen.probabilities });
        setPair({ source: 'event', options: [chosen.options[0], chosen.options[1]] });
        setPairOpen(false);
        return;
      }
    }
    if (availableDrawTypes.length === 0) {
      setDrawError('Không còn lá phù hợp với cấp độ và trang phục hiện tại.');
      return;
    }
    if (settings.drawMode === 'choose') {
      setDrawState('selecting_type');
    } else {
      executeDrawCard(null);
    }
  };

  const executeDrawCard = (preferredType: CardType | null) => {
    // Lá bất ngờ: now and then before 60%, a card one star over the cap that takes nothing off
    // and asks for no outfit; never when a garment is due or the garments have no room to spare.
    const surprise = surprisesOn && rollSurpriseDraw(extras, {
      intimacyPercent,
      clothingDue: dueClothingTrigger !== null,
      clothingSlack: getClothingPlanSlack(dynamicClothingScheduler, intimacyPercent, cardClock),
      boostPending: activeDifficultyBoost !== null,
    })
      ? selectSurpriseJourneyCard({ ...journeySelectionOptions, preferredType })
      : null;
    // A due removal is attached to a Dare (never to a Truth), so the random draw is a Dare.
    const dareFirst = !surprise && forceClothingDare && !preferredType
      ? selectJourneyCard({ ...journeySelectionOptions, preferredType: 'dare' })
      : null;
    const selection = surprise
      ?? (dareFirst?.card
        ? dareFirst
        : selectJourneyCard({ ...journeySelectionOptions, preferredType }));

    if (!selection.card) {
      setDrawError(selection.errorCode === 'no_progress_gain'
        ? 'Bộ bài hiện tại không có điểm Tim hồng khả dụng.'
        : selection.errorCode === 'no_positive_weight'
          ? 'Không có loại hoặc bậc sao phù hợp ở mốc thân mật này.'
          : preferredType
          ? `Không còn lá ${preferredType === 'truth' ? 'Sự thật' : 'Thử thách'} phù hợp.`
          : 'Không còn lá phù hợp với trạng thái trang phục hiện tại.',
      );
      setDrawState(preferredType ? 'selecting_type' : 'idle');
      return;
    }

    // Lá vàng: now and then a drawn card pays more.
    const bonus: BonusCardKind | null = surprise
      ? 'surprise'
      : surprisesOn && rollGoldenCard(extras, selection.card) ? 'golden' : null;
    const card = beginStandardTurn({
      card: selection.card,
      used: selection.nextUsedCardIds,
      probabilities: selection.probabilities,
    }, bonus);
    dealStandardCard(card, false);
  };

  /**
   * Settles everything about a drawn card before it is seen: a due removal, a queued boost, the
   * odds, and whether it is a surprise or a golden card.
   */
  const beginStandardTurn = (drawn: DrawnCard, bonus: BonusCardKind | null = null): CardItem => {
    let { card } = drawn;
    if (dueClothingTrigger && shouldInjectClothingDirective(card)) {
      currentTriggerRef.current = dueClothingTrigger;
      card = injectClothingDirective(card, currentPlayerIndex, dueClothingTrigger.targetIndex);
    } else {
      currentTriggerRef.current = null;
    }
    const played = card;
    if (surprisesOn) setExtras((current) => recordSurpriseDraw(current, played, bonus));
    closeUndo();
    completionCommittedRef.current = false;
    setCardDirectorState((current) => recordDirectedCard(current, played));
    setActiveCardWasRerolled(false);
    setUsedCardIds(drawn.used);
    setDrawProbabilitySnapshot({ deck: 'standard', probabilities: drawn.probabilities });
    setDrawError(null);
    setNotice(null);
    prepareTimer(null);
    if (activeDifficultyBoost) {
      onPendingDifficultyBoostsChange(
        pendingDifficultyBoosts.filter((boost) => boost !== activeDifficultyBoost),
      );
      setLiveMessage(`Lượt tăng khó của ${activeDifficultyBoost.ownerPlayerIndex === 0 ? player1.name : player2.name} đã được áp dụng.`);
    }
    return played;
  };

  /** A card the partner wrote takes this draw, counted like a deck card with its stars. */
  const dealPartnerCard = (written: PartnerCard) => {
    setPartnerCards((current) => (current ? markPartnerCardPlayed(current, written.id) : current));
    const card = beginStandardTurn({ card: toPartnerCardItem(written), used: usedCardIds, probabilities: drawProbabilities });
    dealStandardCard(card, false);
    setLiveMessage(`Lá ${written.writer === 0 ? player1.name : player2.name} viết cho ${written.recipient === 0 ? player1.name : player2.name}.`);
  };

  /** The drawn card comes off the deck. */
  const dealStandardCard = (card: CardItem, rerolled: boolean) => startDrawSequence(
    card,
    () => {
      setActiveCard(card);
      setDrawState('drawing');
      setIsRevealed(opensFaceUp());
      setCardFlipped(false);
    },
    () => {
      setCardFlipped(true);
      setDrawState('drawn');
      setActiveCardWasRerolled(rerolled);
      prepareTimer(card);
    },
  );

  /** A card chosen from two is already out of the deck: it only lies down on the table. */
  const layChosenCard = (card: CardItem, faceUp: boolean) => {
    releaseActionFocus();
    soundEngine.playCardFlip();
    soundEngine.haptic(12);
    setPair(null);
    setPairOpen(false);
    setQuickFlip(false);
    setActiveCard(card);
    setCardFlipped(true);
    setDrawState('drawn');
    setIsRevealed(faceUp && !concealedRef.current);
    prepareTimer(card);
  };

  const handleQueueDifficultyBoost = () => {
    // Tim Hồng is full: no draw would feel it, and the stars would only come back at once.
    if (journeyPhase !== 'standard' || drawState !== 'idle' || intimacyPercent >= 100) return;
    closeUndo();
    const targetPlayerIndex: PlayerIndex = currentPlayerIndex === 0 ? 1 : 0;
    if (pendingDifficultyBoosts.some((boost) => boost.targetPlayerIndex === targetPlayerIndex)) {
      setDrawError('Đối phương đã có một lượt tăng khó đang chờ.');
      return;
    }
    const nextRewards = spendReward(playerRewards, currentPlayerIndex, 'difficulty_boost');
    if (!nextRewards) {
      setDrawError(`Cần ${DIFFICULTY_BOOST_STAR_COST}★ để tăng độ khó cho đối phương.`);
      return;
    }
    const checkpoint = captureTurn('spend');
    const pending: PendingDifficultyBoost = {
      ownerPlayerIndex: currentPlayerIndex,
      targetPlayerIndex,
      queuedRound: currentRound,
    };
    onPlayerRewardsChange(nextRewards);
    setCardDirectorState((current) => recordDirectorStarsSpent(current, DIFFICULTY_BOOST_STAR_COST));
    onPendingDifficultyBoostsChange([...pendingDifficultyBoosts, pending]);
    onAddRewardEvent({
      kind: 'queued_difficulty_boost',
      playerIndex: currentPlayerIndex,
      amount: -DIFFICULTY_BOOST_STAR_COST,
      round: currentRound,
      timestamp: Date.now(),
    });
    setDrawError(null);
    soundEngine.play('spend');
    const targetName = targetPlayerIndex === 0 ? player1.name : player2.name;
    setLiveMessage(`${currentPlayer.name} dùng ${DIFFICULTY_BOOST_STAR_COST}★: lượt sau của ${targetName} khó hơn một bậc.`);
    offerSpendUndo(checkpoint, `−${DIFFICULTY_BOOST_STAR_COST}★ · Lượt kế của ${targetName} khó hơn`);
  };

  const handleReroll = () => {
    if (!activeCard || getCardDeck(activeCard) !== 'standard' || drawState !== 'drawn' || activeCardWasRerolled) return;
    // Quà & bất ngờ: a "Đổi lá miễn phí" gift pays the swap.
    const freeSwap = surprisesOn && extras.tokens[performingPlayerIndex].reroll > 0;
    const nextRewards = freeSwap
      ? [playerRewards[0], playerRewards[1]] as [PlayerRewardState, PlayerRewardState]
      : spendReward(playerRewards, performingPlayerIndex, 'reroll');
    if (!nextRewards) {
      setDrawError(`Cần ${REROLL_STAR_COST}★ để đổi lá bài.`);
      return;
    }
    const selection = selectJourneyCard({
      ...journeySelectionOptions,
      preferredType: settings.drawMode === 'choose' ? activeCard.type : null,
      excludedCardIds: [activeCard.id],
      difficultyBoost: false,
    });
    if (!selection.card) {
      setDrawError('Không còn lá khác phù hợp để đổi. Sao của bạn được giữ nguyên.');
      return;
    }

    const checkpoint = captureTurn('spend');
    if (freeSwap) {
      setExtras((current) => spendGiftToken(current, performingPlayerIndex, 'reroll') ?? current);
      setLiveMessage(`${performingPlayer.name} đổi lá miễn phí nhờ quà.`);
      replaceStandardCard({ card: selection.card, used: selection.nextUsedCardIds, probabilities: selection.probabilities }, true);
      offerSpendUndo(checkpoint, 'Đã đổi lá miễn phí');
      return;
    }
    onPlayerRewardsChange(nextRewards);
    setCardDirectorState((current) => recordDirectorStarsSpent(current, REROLL_STAR_COST));
    onAddRewardEvent({
      kind: 'rerolled_card',
      playerIndex: performingPlayerIndex,
      amount: -REROLL_STAR_COST,
      cardId: activeCard.id,
      round: currentRound,
      timestamp: Date.now(),
    });
    setLiveMessage(`${performingPlayer.name} dùng ${REROLL_STAR_COST}★ đổi lá.`);
    replaceStandardCard({ card: selection.card, used: selection.nextUsedCardIds, probabilities: selection.probabilities }, true);
    offerSpendUndo(checkpoint, `−${REROLL_STAR_COST}★ · Đã đổi lá`);
  };

  /** The free swap for an easier card, once per player and game. */
  const canChooseLighter = activeCard !== null
    && getCardDeck(activeCard) === 'standard'
    && deriveDifficultyStars(activeCard) >= 2
    && !lighterUsed[performingPlayerIndex];
  const handleLighter = () => {
    if (!activeCard || !canChooseLighter || drawState !== 'drawn' || completionCommittedRef.current || scene) return;
    setShowPenaltyPrompt(false);
    const selection = selectLighterJourneyCard(journeySelectionOptions, activeCard);
    if (!selection.card) {
      warn('Không còn lá nào nhẹ hơn. Quyền đổi của bạn vẫn còn.');
      return;
    }
    setLighterUsed((used) => [used[0] || performingPlayerIndex === 0, used[1] || performingPlayerIndex === 1]);
    setLiveMessage(`${performingPlayer.name} đã đổi sang một lá nhẹ hơn.`);
    replaceStandardCard(
      { card: selection.card, used: selection.nextUsedCardIds, probabilities: selection.probabilities },
      activeCardWasRerolled,
    );
  };

  /** Another card takes the place of the open one. */
  const replaceStandardCard = (next: DrawnCard, rerolled: boolean) => {
    if (!activeCard) return;
    // A bet on the card swapped away is called off: its stake goes back to the bettor.
    if (extras.bet && extras.bet.cardId === activeCard.id) {
      onPlayerRewardsChange(returnStars(playerRewards, extras.bet.bettor, extras.bet.stars));
      setExtras((current) => ({ ...current, bet: null }));
    }
    if (currentTriggerRef.current) {
      // Swapping a clothing card does not force the replacement to be one; the milestone returns a bit later.
      const trigger = currentTriggerRef.current;
      setDynamicClothingScheduler((current) =>
        updateDynamicClothingScheduler(current, trigger.itemId, trigger.targetIndex, 'skipped', intimacyPercent, currentRound, cardClock),
      );
      currentTriggerRef.current = null;
    }
    setClothingJourney((current) => {
      const opportunity = getActiveOpportunity(current, intimacyPercent);
      return opportunity ? resolveClothingOpportunity(current, opportunity.index, 'rerolled') : current;
    });
    recordResolution(activeCard, 'rerolled');
    setCardDirectorState((current) => recordDirectedCard(current, next.card));
    setUsedCardIds(next.used);
    setDrawProbabilitySnapshot({ deck: 'standard', probabilities: next.probabilities });
    setDrawError(null);
    setNotice(null);
    completionCommittedRef.current = false;
    prepareTimer(null);
    soundEngine.play('reroll');
    setCardExit('rerolled');
    setActiveCard(null);
    setCardFlipped(false);
    dealStandardCard(next.card, rerolled);
  };

  /** Everything a turn or a star spend is about to change. */
  const captureTurn = (kind: TurnCheckpoint['kind']): TurnCheckpoint => ({
    kind,
    session: onCheckpoint(),
    card: activeCard,
    wasRerolled: activeCardWasRerolled,
    trigger: currentTriggerRef.current,
    usedCardIds,
    clothingJourney,
    clothingScheduler: dynamicClothingScheduler,
    cardDirector: cardDirectorState,
    events: gameEvents,
    lighterUsed,
    extras,
    probabilities: drawProbabilitySnapshot,
    timer: { seconds: timerSeconds, total: timerTotal, started: hasTimerStarted, timedOut: timedOutRef.current },
  });

  /** Stars were spent: a visible line with "Hoàn tác" for the same few seconds as a turn. */
  const offerSpendUndo = (checkpoint: TurnCheckpoint, text: string) => {
    openUndo(checkpoint, () => {});
    setNotice({ tone: 'spend', text });
  };

  /** Keeps what the finished turn is about to change; its card joins the collection once it is final. */
  const offerUndo = (unlockCardId: string | null) => {
    if (!activeCard) return;
    openUndo({
      kind: 'turn',
      session: onCheckpoint(),
      card: activeCard,
      wasRerolled: activeCardWasRerolled,
      trigger: currentTriggerRef.current,
      usedCardIds,
      clothingJourney,
      clothingScheduler: dynamicClothingScheduler,
      cardDirector: cardDirectorState,
      events: gameEvents,
      lighterUsed,
      extras,
      probabilities: drawProbabilitySnapshot,
      timer: { seconds: timerSeconds, total: timerTotal, started: hasTimerStarted, timedOut: timedOutRef.current },
    }, () => { if (unlockCardId) onUnlockCard(unlockCardId); });
  };

  /** The turn never happened: its card is open again, the countdown waits. */
  const handleUndo = () => {
    const turn = takeUndo();
    if (!turn) return;
    // A swapped card may still be flying in: it never lands.
    drawTimeoutsRef.current.forEach(window.clearTimeout);
    drawTimeoutsRef.current = [];
    drawSequenceRef.current = null;
    soundEngine.play('undo');
    onRestoreCheckpoint(turn.session);
    currentTriggerRef.current = turn.trigger;
    completionCommittedRef.current = false;
    didPlayTimerAlarmRef.current = turn.timer.seconds === 0;
    timedOutRef.current = turn.timer.timedOut;
    wasTimerRunningBeforeSuspendRef.current = false;
    setUsedCardIds(turn.usedCardIds);
    setClothingJourney(turn.clothingJourney);
    setDynamicClothingScheduler(turn.clothingScheduler);
    setCardDirectorState(turn.cardDirector);
    setGameEvents(turn.events);
    setMatchQuestions(null);
    setLighterUsed(turn.lighterUsed);
    setExtras(turn.extras);
    setDrawProbabilitySnapshot(turn.probabilities);
    setActiveCard(turn.card);
    setActiveCardWasRerolled(turn.wasRerolled);
    setQuickFlip(false);
    setCardFlipped(turn.card !== null);
    setIsRevealed(turn.card !== null);
    setDrawState(turn.card ? 'drawn' : 'idle');
    setTimerSeconds(turn.timer.seconds);
    setTimerTotal(turn.timer.total);
    setHasTimerStarted(turn.timer.started);
    setIsTimerRunning(false);
    setNotice(null);
    setDrawError(null);
    setLiveMessage(turn.kind === 'spend' ? 'Đã hoàn tác. Sao đã trả lại.' : 'Đã hoàn tác. Lá vừa rồi đang mở lại.');
  };

  /** A spark for every card; confetti only for a milestone, so it still means something. */
  const celebrate = (milestone: boolean) => {
    if (milestone) soundEngine.play('milestone');
    else soundEngine.playCompleteSound();
    soundEngine.haptic(milestone ? [16, 40, 24] : 14);
    if (reduceMotion) return;
    setSparkId((id) => id + 1);
    if (milestone) fireMilestoneConfetti();
  };

  /** Completed cards fly to the player who earned them. */
  const exitTowards = (playerIndex: PlayerIndex): CardExit => (playerIndex === 0 ? 'to-left' : 'to-right');

  const recordResolution = (
    card: CardItem,
    status: CardResolutionEvent['status'],
  ) => onAddCardResolutionEvent({
    id: `${currentRound}-${card.id}-${status}-${Date.now()}`,
    cardId: card.id,
    playerIndex: currentPlayerIndex,
    status,
    deck: getCardDeck(card),
    round: currentRound,
    timestamp: Date.now(),
  });

  /** Tim Hồng is full and both outfits are empty: the couple decides about the Position deck. */
  const openPositionConsent = () => {
    // Quà & bất ngờ: "Chọn lá cho đối phương" has no use in the Position deck; it becomes a free "Rút 2 chọn 1".
    if (surprisesOn) {
      const turned = convertTokensForPosition(extras);
      if (turned.converted[0] + turned.converted[1] > 0) {
        setExtras((current) => convertTokensForPosition(current).state);
        const holder: PlayerIndex = turned.converted[0] > 0 ? 0 : 1;
        const text = fillSurpriseText(SURPRISE_TEXT.tokensForPosition, { p: holder === 0 ? player1.name : player2.name });
        // After the toast of the turn that just ended, not in its place.
        setNotice((current) => (current ? { ...current, text: `${current.text} · ${text}` } : { tone: 'gain', text }));
      }
    }
    prepareTimer(null);
    setActiveCard(null);
    setDrawState('idle');
    setCardFlipped(false);
    setIsRevealed(true);
    // No card is open any more, so the odds on screen are those of the next card.
    setDrawProbabilitySnapshot(null);
    onJourneyPhaseChange('position_consent');
  };

  /** Pays a settled bet: the stake to the player who made it in time, or back to the bettor. */
  const settleBetStars = (
    rewards: [PlayerRewardState, PlayerRewardState],
    bet: SurpriseBet,
    outcome: { bettorGets: number; playerGets: number },
    player: PlayerIndex,
    now: number,
  ): [PlayerRewardState, PlayerRewardState] => {
    let next = rewards;
    if (outcome.bettorGets > 0) next = returnStars(next, bet.bettor, outcome.bettorGets);
    if (outcome.playerGets > 0) {
      next = giftStarsTo(next, player, outcome.playerGets);
      onAddRewardEvent({ kind: 'surprise_stars', playerIndex: player, amount: outcome.playerGets, round: currentRound, timestamp: now });
    }
    return next;
  };

  /**
   * Quà & bất ngờ at the end of a turn, in either deck: Chuỗi lửa grows or breaks, and chance
   * decides on a gift box before the next draw. Returns the wallets and the words for the toast.
   */
  const endExtrasTurn = (
    completed: boolean,
    rewards: [PlayerRewardState, PlayerRewardState],
    performer: PlayerIndex,
    now: number,
  ): { rewards: [PlayerRewardState, PlayerRewardState]; notes: string[] } => {
    if (!surprisesOn) return { rewards, notes: [] };
    const end = endSurpriseTurn(extras, completed, Math.random);
    let nextRewards = rewards;
    let nextExtras = end.state;
    const notes: string[] = [];
    if (end.streakReward === 'stars') {
      nextRewards = giftStars(nextRewards, STREAK_STARS);
      ([0, 1] as const).forEach((playerIndex) => onAddRewardEvent({ kind: 'surprise_stars', playerIndex, amount: STREAK_STARS, round: currentRound, timestamp: now }));
      notes.push(fillSurpriseText(SURPRISE_TEXT.streakSuffix, { n: extras.streak + 1, m: STREAK_STARS }));
    } else if (end.streakReward === 'reroll') {
      nextExtras = addGiftToken(nextExtras, performer, 'reroll');
      notes.push(fillSurpriseText(SURPRISE_TEXT.streakRerollSuffix, { n: extras.streak + 1 }));
    }
    setExtras(nextExtras);
    return { rewards: nextRewards, notes };
  };

  const finalizeCompletedTurn = (
    includeCardRemovalBonus = false,
    outfitsAfter: readonly [OutfitState, OutfitState] = outfitStates,
  ) => {
    if (!activeCard || completionCommittedRef.current) return;
    completionCommittedRef.current = true;
    const newlyUnlocked = !isPartnerCardId(activeCard.id) && !unlockedCardIds.includes(activeCard.id);
    offerUndo(newlyUnlocked ? activeCard.id : null);
    recordResolution(activeCard, 'completed');
    // Quà & bất ngờ: a golden card pays its stars twice; a surprise card adds its Tim Hồng bonus.
    const bonusKind = surprisesOn ? getBonusKind(extras, activeCard) : null;
    const multiplier = gameEvents.doubleNext ? DOUBLE_MULTIPLIER : 1;
    const gain = calculateCompletedCardIntimacy(
      intimacyPercent,
      activeCard,
      progressionConfig,
      includeCardRemovalBonus,
      multiplier,
      standardGainScale,
    );
    if (gameEvents.doubleNext) setGameEvents((current) => ({ ...current, doubleNext: false }));
    const surpriseBonus = bonusKind === 'surprise'
      ? Math.max(0, Math.min(100 - gain.nextPercent, Math.round(SURPRISE_HEART_BONUS * standardGainScale)))
      : 0;
    const nextIntimacy = gain.nextPercent + surpriseBonus;
    // Every garment must come off through the cards themselves: the Position
    // deck opens only once Tim Hồng is full AND both outfits are empty.
    const opensPositionDeck = nextIntimacy >= 100 && outfitsAfter.every((outfit) => getOutfitStage(outfit) === 'empty');
    const firstGarmentOff = !firstRemoval.some(Boolean) && countGarments(outfitsAfter) < countGarments(outfitStates);
    // The hearts of the Position deck follow at once; two bursts would only blur each other.
    celebrate(!opensPositionDeck && (firstGarmentOff || crossesMilestone(intimacyPercent, nextIntimacy)));
    const appliedTotal = gain.totalApplied + surpriseBonus;
    const appliedBase = gain.baseApplied;
    const appliedRemoval = gain.removalApplied;
    const now = Date.now();
    const events: IntimacyEvent[] = [];
    if (surpriseBonus > 0) {
      events.push({
        cardId: activeCard.id,
        amount: surpriseBonus,
        source: 'surprise_bonus',
        track: 'standard',
        round: currentRound,
        timestamp: now,
      });
    }
    if (appliedBase > 0) {
      events.push({
        cardId: activeCard.id,
        amount: appliedBase,
        source: 'completed_card',
        track: 'standard',
        round: currentRound,
        timestamp: now,
      });
    }
    if (appliedRemoval > 0) {
      events.push({
        cardId: activeCard.id,
        amount: appliedRemoval,
        source: 'card_clothing_removal',
        track: 'standard',
        round: currentRound,
        timestamp: now,
      });
    }
    onIntimacyPercentChange(nextIntimacy);
    if (events.length > 0) onAddIntimacyEvents(events);
    const earnedStars = deriveDifficultyStars(activeCard);
    let nextRewardStates = awardStars(playerRewards, performingPlayerIndex, earnedStars);
    onAddRewardEvent({
      kind: 'earned_stars',
      playerIndex: performingPlayerIndex,
      amount: earnedStars,
      cardId: activeCard.id,
      round: currentRound,
      timestamp: now,
    });
    if (gameEvents.blindfoldNext) {
      // "Bịt mắt": the card was done with eyes closed.
      nextRewardStates = giftStarsTo(nextRewardStates, performingPlayerIndex, BLINDFOLD_STAR_REWARD);
      onAddRewardEvent({ kind: 'remix_stars', playerIndex: performingPlayerIndex, amount: BLINDFOLD_STAR_REWARD, round: currentRound, timestamp: now });
    }
    // Quà & bất ngờ: what the card done brings beyond its stars, said after the usual toast.
    const extrasNotes: string[] = [];
    if (bonusKind === 'golden') {
      const goldenStars = goldenExtraStars(earnedStars);
      nextRewardStates = giftStarsTo(nextRewardStates, performingPlayerIndex, goldenStars);
      onAddRewardEvent({ kind: 'surprise_stars', playerIndex: performingPlayerIndex, amount: goldenStars, cardId: activeCard.id, round: currentRound, timestamp: now });
      extrasNotes.push(fillSurpriseText(SURPRISE_TEXT.goldenSuffix, { n: goldenStars }));
    } else if (surpriseBonus > 0) {
      extrasNotes.push(fillSurpriseText(SURPRISE_TEXT.surpriseSuffix, { n: surpriseBonus }));
    }
    if (surprisesOn) {
      // Đặt cược: done in time (the countdown did not run out), the bettor gets twice the stake.
      const bet = extras.bet?.cardId === activeCard.id ? extras.bet : null;
      if (bet) {
        // In time: the countdown never ran out, whatever "+15s" or a restart did afterwards.
        const outcome = settleBet(bet, !timedOutRef.current);
        nextRewardStates = settleBetStars(nextRewardStates, bet, outcome, performingPlayerIndex, now);
        const bettorName = bet.bettor === 0 ? player1.name : player2.name;
        extrasNotes.push(outcome.playerGets > 0
          ? fillSurpriseText(SURPRISE_TEXT.betWonSuffix, { p: performingPlayer.name, q: bettorName, n: outcome.playerGets })
          : fillSurpriseText(SURPRISE_TEXT.betLostSuffix, { q: bettorName, n: outcome.bettorGets }));
      }
      const ended = endExtrasTurn(true, nextRewardStates, performingPlayerIndex, now);
      nextRewardStates = ended.rewards;
      extrasNotes.push(...ended.notes);
    }
    if (nextIntimacy >= 100 && pendingDifficultyBoosts.length > 0) {
      for (const pending of pendingDifficultyBoosts) {
        nextRewardStates = refundPendingDifficultyBoost(nextRewardStates, pending);
        onAddRewardEvent({
          kind: 'refunded_difficulty_boost',
          playerIndex: pending.ownerPlayerIndex,
          amount: DIFFICULTY_BOOST_STAR_COST,
          round: currentRound,
          timestamp: now,
        });
      }
      onPendingDifficultyBoostsChange([]);
    }
    onPlayerRewardsChange(nextRewardStates);
    const clothingFamily = clothingEffectFamily(activeCard.clothingEffect);
    if (clothingFamily) {
      setClothingJourney((current) => {
        const opportunity = getActiveOpportunity(current, intimacyPercent);
        return opportunity
          ? resolveClothingOpportunity(current, opportunity.index, 'completed', clothingFamily, removalRequest?.targetIndex)
          : { ...current, history: [...current.history, clothingFamily], pityCounter: 0, turnsSinceClothing: 0 };
      });
    }
    if (currentTriggerRef.current) {
      const trigger = currentTriggerRef.current;
      setDynamicClothingScheduler((current) =>
        updateDynamicClothingScheduler(
          current,
          trigger.itemId,
          trigger.targetIndex,
          'completed',
          nextIntimacy,
          currentRound,
        ),
      );
      currentTriggerRef.current = null;
    }
    // A surprise card took Tim Hồng past the plan: the removals to come are spread again
    // on the draws left, so they do not pile up at the end.
    if (bonusKind === 'surprise') {
      setDynamicClothingScheduler((current) => replanClothingSchedule(current, nextIntimacy, cardClock, currentRound));
    }
    setNotice({
      tone: 'gain',
      text: [completedToastText(appliedTotal, gameEvents.doubleNext, earnedStars, performingPlayer.name), ...extrasNotes].join(' · '),
      unlocked: newlyUnlocked,
    });
    if (performingPlayerIndex === 0) {
      onUpdatePlayers(
        { ...player1, completedCount: player1.completedCount + 1 },
        player2
      );
    } else {
      onUpdatePlayers(player1, {
        ...player2,
        completedCount: player2.completedCount + 1,
      });
    }
    if (opensPositionDeck) {
      openPositionConsent();
      return;
    }
    advanceNextTurn(exitTowards(performingPlayerIndex));
    if (nextIntimacy >= 100) {
      setLiveMessage('Tim Hồng đầy. Rút tiếp để cởi nốt rồi mở Bộ Tư thế.');
    }
  };

  const finalizeCompletedPosition = () => {
    if (!activeCard || completionCommittedRef.current) return;
    completionCommittedRef.current = true;
    const newlyUnlocked = !unlockedCardIds.includes(activeCard.id);
    offerUndo(newlyUnlocked ? activeCard.id : null);
    recordResolution(activeCard, 'completed');
    const gain = calculateCompletedPositionLuxury(
      luxuryIntimacyPercent,
      activeCard,
      luxuryProgressionConfig,
      positionGainScale,
    );
    celebrate(crossesMilestone(luxuryIntimacyPercent, gain.nextPercent));
    onLuxuryIntimacyPercentChange(gain.nextPercent);
    if (gain.totalApplied > 0) {
      onAddIntimacyEvents([{
        cardId: activeCard.id,
        amount: gain.totalApplied,
        source: 'completed_card',
        track: 'luxury',
        round: currentRound,
        timestamp: Date.now(),
      }]);
    }
    // Quà & bất ngờ: the chain goes on in the Position deck, and a gift box may come.
    const walletsBefore: [PlayerRewardState, PlayerRewardState] = [playerRewards[0], playerRewards[1]];
    const ended = endExtrasTurn(true, walletsBefore, currentPlayerIndex, Date.now());
    if (ended.rewards !== walletsBefore) onPlayerRewardsChange(ended.rewards);
    setNotice({
      tone: 'gain',
      text: [`+${gain.totalApplied}% Luxury · lá ${derivePositionDifficultyStars(activeCard)}★`, ...ended.notes].join(' · '),
      unlocked: newlyUnlocked,
    });
    advanceNextTurn(exitTowards(currentPlayerIndex));
  };

  const finalizeCardCompletion = (
    includeCardRemovalBonus = false,
    outfitsAfter?: readonly [OutfitState, OutfitState],
  ) => {
    if (activeCard && getCardDeck(activeCard) === 'position') finalizeCompletedPosition();
    else finalizeCompletedTurn(includeCardRemovalBonus, outfitsAfter);
  };

  const finalizeSkippedTurn = (
    outfitsAfter: readonly [OutfitState, OutfitState] = outfitStates,
    /** A light forfeit spun in the penalty prompt: the one that costs stars is paid now, after the undo point. */
    forfeitIndex: number | null = null,
  ) => {
    if (completionCommittedRef.current) return;
    completionCommittedRef.current = true;
    offerUndo(null);
    if (activeCard) recordResolution(activeCard, 'skipped');
    soundEngine.play('skip');
    // Quà & bất ngờ: a skip breaks the chain; a bet on this card goes to the player.
    const skipNotes: string[] = [];
    if (surprisesOn) {
      const now = Date.now();
      let rewards: [PlayerRewardState, PlayerRewardState] = [playerRewards[0], playerRewards[1]];
      const bet = activeCard && extras.bet?.cardId === activeCard.id ? extras.bet : null;
      if (bet) {
        const outcome = settleBet(bet, false);
        rewards = settleBetStars(rewards, bet, outcome, performingPlayerIndex, now);
        skipNotes.push(fillSurpriseText(SURPRISE_TEXT.betLostSuffix, { q: bet.bettor === 0 ? player1.name : player2.name, n: outcome.bettorGets }));
      }
      const paid = forfeitIndex !== null ? payForfeit(rewards, forfeitIndex, performingPlayerIndex, now) : rewards;
      rewards = endExtrasTurn(false, paid, performingPlayerIndex, now).rewards;
      if (bet || forfeitIndex !== null) onPlayerRewardsChange(rewards);
    }
    setNotice({ tone: 'calm', text: ['Đã bỏ qua lá này', ...skipNotes].join(' · ') });
    setClothingJourney((current) => {
      const opportunity = activeCard ? getActiveOpportunity(current, intimacyPercent) : null;
      return opportunity
        ? resolveClothingOpportunity(current, opportunity.index, 'skipped')
        : { ...current, pityCounter: Math.min(5, current.pityCounter + 1) };
    });
    if (currentTriggerRef.current) {
      const trigger = currentTriggerRef.current;
      setDynamicClothingScheduler((current) =>
        updateDynamicClothingScheduler(
          current,
          trigger.itemId,
          trigger.targetIndex,
          'skipped',
          intimacyPercent,
          currentRound,
          cardClock,
        ),
      );
      currentTriggerRef.current = null;
    }
    setShowPenaltyPrompt(false);
    if (performingPlayerIndex === 0) {
      onUpdatePlayers(
        { ...player1, skippedCount: player1.skippedCount + 1 },
        player2,
      );
    } else {
      onUpdatePlayers(player1, {
        ...player2,
        skippedCount: player2.skippedCount + 1,
      });
    }
    if (intimacyPercent >= 100 && outfitsAfter.every((outfit) => getOutfitStage(outfit) === 'empty')) {
      openPositionConsent();
      return;
    }
    advanceNextTurn('skipped');
  };

  // Action: Complete Challenge
  const handleComplete = () => {
    if (!activeCard || completionCommittedRef.current || scene) return;
    if (timerSeconds !== null && !hasTimerStarted && requiresTimerStartBeforeCompletion(activeCard)) {
      setLiveMessage('Hãy bấm Bắt đầu thực hiện trước khi xác nhận kết quả.');
      return;
    }
    soundEngine.stopTimerAlarm();
    setIsTimerRunning(false);
    if (activeCard.position?.family === 'have_sex') {
      completionCommittedRef.current = true;
      recordResolution(activeCard, 'final_viewed');
      if (!unlockedCardIds.includes(activeCard.id)) onUnlockCard(activeCard.id);
      finishGame('have_sex');
      return;
    }
    if (activeCard.gameplayEffect?.kind === 'pass_turn') {
      completionCommittedRef.current = true;
      offerUndo(unlockedCardIds.includes(activeCard.id) ? null : activeCard.id);
      recordResolution(activeCard, 'passed');
      if (surprisesOn) setExtras((current) => passSurpriseTurn(current));
      setNotice({ tone: 'calm', text: 'Đã chuyển lượt' });
      advanceNextTurn('skipped');
      setLiveMessage(`${currentPlayer.name} đã chuyển lượt theo nội dung lá bài.`);
      return;
    }
    if (activeCard?.clothingEffect?.kind === 'swap_garments') {
      setShowSwapDialog(true);
      return;
    }
    if (activeCard.clothingEffect?.kind === 'remove_garment') {
      const targetIndices = getRemovalTargetIndices(activeCard, currentPlayerIndex);
      if (targetIndices.length === 2) {
        setShowDualRemovalDialog(true);
        return;
      }
      const targetIndex = targetIndices[0];
      if (targetIndex !== undefined && getRemovableGarments(outfitStates[targetIndex]).length > 0) {
        setRemovalRequest({ source: 'card', targetIndex });
        return;
      }
    }
    finalizeCardCompletion();
  };

  // Action: Skip Challenge
  const handleSkip = () => {
    if (!activeCard || completionCommittedRef.current || scene) return;
    soundEngine.playTick();
    soundEngine.stopTimerAlarm();
    setIsTimerRunning(false);
    if (isPartnerCardId(activeCard.id)) {
      finalizeSkippedTurn();
      return;
    }
    pendingForfeitRef.current = null;
    setShowPenaltyPrompt(true);
  };

  const handlePenaltyGarmentChoice = () => {
    setShowPenaltyPrompt(false);
    setRemovalRequest({ source: 'penalty', targetIndex: performingPlayerIndex });
  };

  const handleCancelRemoval = () => {
    const wasPenalty = removalRequest?.source === 'penalty';
    setRemovalRequest(null);
    setShowSwapDialog(false);
    setShowDualRemovalDialog(false);
    if (wasPenalty) setShowPenaltyPrompt(true);
  };

  const handleConfirmRemoval = (slot: GarmentSlot) => {
    if (!removalRequest || scene) return;
    const { source, targetIndex } = removalRequest;
    const targetState = outfitStates[targetIndex];
    const garment = getEquippedGarment(targetState, slot);
    const nextTargetState = removeGarment(targetState, slot);
    if (!garment || nextTargetState === targetState) return;

    const nextOutfits: Outfits = [outfitStates[0], outfitStates[1]];
    nextOutfits[targetIndex] = nextTargetState;
    const targetName = targetIndex === 0 ? player1.name : player2.name;
    const announcement = `${targetName} đã bỏ ${GARMENT_LABELS[slot].toLocaleLowerCase('vi')}, còn ${getPresentGarmentSlots(nextTargetState).length} món.`;

    setRemovalRequest(null);
    playRemovalScene([targetIndex], nextOutfits, announcement, () => {
      onUpdateOutfits(nextOutfits);
      onAddClothingRemovalEvent({
        actorPlayerIndex: source === 'preparation' ? targetIndex : currentPlayerIndex,
        targetPlayerIndex: targetIndex,
        garmentSlot: slot,
        garment: { styleId: garment.styleId, color: garment.color },
        garmentId: garment.id,
        action: 'removed',
        source,
        cardId: source === 'card' ? activeCard?.id : undefined,
        round: currentRound,
        timestamp: Date.now(),
      });
      if (source === 'penalty' || (source === 'card' && !currentTriggerRef.current)) {
        setDynamicClothingScheduler((current) => consumeScheduledRemoval(current, targetIndex, currentRound));
      }
      if (source === 'card') finalizeCardCompletion(true, nextOutfits);
      else if (source === 'penalty') finalizeSkippedTurn(nextOutfits);
    });
  };

  const handleContinueWithoutRemoval = () => {
    const source = removalRequest?.source ?? (showDualRemovalDialog ? 'card' : null);
    if (!source) return;
    setRemovalRequest(null);
    setShowDualRemovalDialog(false);
    if (source === 'card') finalizeCardCompletion();
    else if (source === 'penalty') finalizeSkippedTurn();
  };

  const handleConfirmDualRemoval = (firstSlot: GarmentSlot, secondSlot: GarmentSlot) => {
    if (!activeCard || completionCommittedRef.current || !showDualRemovalDialog || scene) return;
    const result = removeGarmentsFromBoth(outfitStates, firstSlot, secondSlot);
    if (!result) {
      setLiveMessage('Trang phục đã thay đổi. Hãy chọn lại hai món có thể bỏ.');
      return;
    }
    const announcement = `${player1.name} và ${player2.name} mỗi người bỏ một món.`;
    setShowDualRemovalDialog(false);
    playRemovalScene([0, 1], result.outfits, announcement, () => {
      const now = Date.now();
      onUpdateOutfits(result.outfits);
      result.removed.forEach((garment, targetPlayerIndex) => {
        onAddClothingRemovalEvent({
          actorPlayerIndex: currentPlayerIndex,
          targetPlayerIndex: targetPlayerIndex as PlayerIndex,
          garmentSlot: garment.slot,
          garment: { styleId: garment.styleId, color: garment.color },
          garmentId: garment.id,
          action: 'removed',
          source: 'card',
          cardId: activeCard.id,
          round: currentRound,
          timestamp: now,
        });
      });
      // Fixed "both" cards never carry an injected trigger, so each removal
      // consumes the next pending scheduled item of its player.
      setDynamicClothingScheduler((current) =>
        consumeScheduledRemoval(consumeScheduledRemoval(current, 0, currentRound), 1, currentRound));
      finalizeCardCompletion(true, result.outfits);
    });
  };

  const handleConfirmSwap = (firstSlot: GarmentSlot, secondSlot: GarmentSlot) => {
    if (!activeCard || scene) return;
    const result = swapGarments(outfitStates, firstSlot, secondSlot);
    if (!result) {
      setLiveMessage('Không thể đổi hai món đã chọn. Trang phục được giữ nguyên.');
      return;
    }
    const announcement = `${player1.name} và ${player2.name} đã đổi ${GARMENT_LABELS[firstSlot].toLocaleLowerCase('vi')} với ${GARMENT_LABELS[secondSlot].toLocaleLowerCase('vi')}.`;
    setShowSwapDialog(false);
    playRemovalScene([0, 1], result.outfits, announcement, () => {
      const now = Date.now();
      onUpdateOutfits(result.outfits);
      result.transferred.forEach((garment, fromIndex) => {
        const targetPlayerIndex = fromIndex as PlayerIndex;
        onAddClothingRemovalEvent({
          actorPlayerIndex: currentPlayerIndex,
          targetPlayerIndex,
          toPlayerIndex: (targetPlayerIndex === 0 ? 1 : 0),
          garmentSlot: garment.slot,
          garment: { styleId: garment.styleId, color: garment.color },
          garmentId: garment.id,
          action: 'transferred',
          source: 'card',
          cardId: activeCard.id,
          round: currentRound,
          timestamp: now,
        });
      });
      // A garment the swap replaced is gone: the clothing plan counts it as taken off (no rest card).
      result.replaced.forEach((garment, targetIndex) => {
        if (garment) setDynamicClothingScheduler((current) => consumeScheduledRemoval(current, targetIndex as PlayerIndex));
      });
      result.replaced.forEach((garment, targetIndex) => {
        if (!garment) return;
        onAddClothingRemovalEvent({
          actorPlayerIndex: currentPlayerIndex,
          targetPlayerIndex: targetIndex as PlayerIndex,
          garmentSlot: garment.slot,
          garment: { styleId: garment.styleId, color: garment.color },
          garmentId: garment.id,
          action: 'replaced',
          source: 'card',
          cardId: activeCard.id,
          round: currentRound,
          timestamp: now,
        });
      });
      finalizeCardCompletion(true, result.outfits);
    });
  };

  const advanceNextTurn = (exit: CardExit) => {
    releaseActionFocus();
    setCardExit(exit);
    setClothingJourney((current) => advanceClothingTurn(current));
    prepareTimer(null);
    setLiveMessage('');
    setDrawState('idle');
    setActiveCard(null);
    setCardFlipped(false);
    setIsRevealed(opensFaceUp());
    setActiveCardWasRerolled(false);
    setDrawProbabilitySnapshot(null);
    setDrawError(null);
    setRemovalRequest(null);
    setShowPenaltyPrompt(false);
    setShowSwapDialog(false);
    setShowDualRemovalDialog(false);
    setGameEvents((current) => (current.activeRule || current.blindfoldNext
      ? { ...countRuleTurn(current), blindfoldNext: false }
      : current));
    onNextTurn();
  };

  const finishGame = (reason: GameEndReason) => {
    closeUndo();
    onFinishGame(reason);
  };

  const positionOptions = {
    cards: deck,
    actorIndex: currentPlayerIndex,
    outfits: outfitStates,
    usedCardIds: sessionPositionCardIds,
    luxuryPercent: luxuryIntimacyPercent,
    config: luxuryProgressionConfig,
    accountUnlockedCardIds: unlockedCardIds,
    avoidedCardIds,
    playHistory,
  };

  const handlePositionDraw = () => {
    if ((journeyPhase !== 'position' && journeyPhase !== 'final') || drawState !== 'idle' || finalChoice || pair) return;
    closeUndo();
    const selection = selectLuxuryPositionCard(positionOptions);
    if (selection.finalCandidates && selection.finalCandidates.length > 0) {
      soundEngine.playShuffle();
      setDrawError(null);
      setNotice(null);
      setDrawProbabilitySnapshot({ deck: 'position', probabilities: selection.probabilities });
      setFinalChoice({ candidates: selection.finalCandidates, flips: 1, revealedIds: [] });
      onJourneyPhaseChange('final');
      setLiveMessage(selection.finalCandidates.length === 1
        ? 'Lá cuối đã tới: giữ lá bài để mở.'
        : `Lá cuối đã tới: chọn 1 trong ${selection.finalCandidates.length} lá Have Sex đang úp.`);
      return;
    }
    const nextCard = selection.card;
    if (!nextCard) {
      setActiveCard(null);
      setDrawState('idle');
      setDrawError(selection.missingFinalCard
        ? `Tim Luxury đã đầy nhưng chưa có lá Have Sex phù hợp cho lượt ${currentPlayer.name}.`
        : selection.errorCode === 'no_progress_gain'
          ? 'Bộ bài hiện tại không có điểm Luxury khả dụng.'
          : selection.errorCode === 'no_positive_weight'
            ? `Không có bậc sao Tư thế phù hợp cho lượt ${currentPlayer.name}.`
            : `Không còn lá Tư thế dành cho ${currentPlayerIndex === 0 ? 'Nam' : 'Nữ'} hoặc Cả hai ở lượt này.`);
      return;
    }
    dealPositionCard(nextCard, selection.nextUsedCardIds, selection.probabilities, false);
  };

  /** A Position card counts as opened once, however often it is turned over. */
  const markPositionOpened = (card: CardItem) => {
    if (openedPositionIdRef.current === card.id) return;
    openedPositionIdRef.current = card.id;
    onOpenPositionCard(card.id);
  };

  const beginPositionTurn = (used: string[], probabilities: LuxuryDrawProbabilities) => {
    closeUndo();
    completionCommittedRef.current = false;
    openedPositionIdRef.current = null;
    prepareTimer(null);
    setActiveCardWasRerolled(false);
    setActiveCard(null);
    setCardFlipped(false);
    setDrawError(null);
    setNotice(null);
    onSessionPositionCardIdsChange(used);
    setDrawProbabilitySnapshot({ deck: 'position', probabilities });
  };

  const dealPositionCard = (card: CardItem, used: string[], probabilities: LuxuryDrawProbabilities, rerolled: boolean) => {
    beginPositionTurn(used, probabilities);
    startDrawSequence(
      card,
      () => {
        const faceUp = opensFaceUp();
        setActiveCard(card);
        setIsRevealed(faceUp);
        setDrawState('drawing');
        onDrawPositionCard(card.id);
        if (faceUp) markPositionOpened(card);
        onJourneyPhaseChange(card.position?.family === 'have_sex' ? 'final' : 'position');
      },
      () => {
        setCardFlipped(true);
        setDrawState('drawn');
        setActiveCardWasRerolled(rerolled);
        prepareTimer(card);
      },
    );
  };

  /** Takes stars from the couple's shared wallet, the current player's first. */
  const payShared = (cost: number, kind: RewardEvent['kind'], cardId?: string): boolean => {
    const spend = spendSharedStars(playerRewards, currentPlayerIndex, cost);
    if (!spend) {
      warn(`Ví chung cần ${cost}★, đang có ${sharedStarBalance}★.`);
      return false;
    }
    onPlayerRewardsChange(spend.rewards);
    const now = Date.now();
    spend.paid.forEach((amount, index) => {
      if (amount <= 0) return;
      onAddRewardEvent({
        kind,
        playerIndex: index as PlayerIndex,
        amount: -amount,
        cardId,
        round: currentRound,
        timestamp: now,
      });
    });
    setCardDirectorState((current) => recordDirectorStarsSpent(current, cost));
    setDrawError(null);
    soundEngine.play('spend');
    return true;
  };

  // Stars in the Position deck: two cards to choose from, or the group of the next card.
  const canBuyPositionDraw = journeyPhase === 'position' && drawState === 'idle' && !activeCard && !finalChoice && !pair
    && luxuryIntimacyPercent < 100;

  const handlePositionPair = () => {
    if (!canBuyPositionDraw || scene) return;
    const chosen = selectPositionPair(positionOptions);
    if (!chosen) {
      warn('Không còn đủ hai lá phù hợp cho lượt này. Sao được giữ nguyên.');
      return;
    }
    // Quà & bất ngờ: a "Rút 2 chọn 1 miễn phí" gift of either player pays it.
    const freeHolder = surprisesOn ? findTokenHolder(extras, currentPlayerIndex, 'pair') : null;
    if (freeHolder !== null) setExtras((current) => spendGiftToken(current, freeHolder, 'pair') ?? current);
    else if (!payShared(POSITION_PAIR_STAR_COST, 'position_pair')) return;
    closeUndo();
    setNotice(null);
    setDrawProbabilitySnapshot({ deck: 'position', probabilities: chosen.probabilities });
    setPair({ source: 'stars', options: [chosen.options[0], chosen.options[1]] });
    setPairOpen(true);
    setLiveMessage(freeHolder !== null ? 'Rút 2 chọn 1 miễn phí nhờ quà. Chọn 1 trong 2 lá.' : `Ví chung đã dùng ${POSITION_PAIR_STAR_COST} sao. Chọn 1 trong 2 lá.`);
  };

  const handleOpenFamilies = () => {
    if (!canBuyPositionDraw || scene) return;
    // Groups without a card for the current stars would only cost a click.
    const options = getPositionFamilyOptions(positionOptions).filter((option) =>
      selectLuxuryPositionCard({ ...positionOptions, familyKey: option.key, skipFinal: true }).card !== null);
    if (options.length < 2) {
      warn('Lượt này chỉ còn một nhóm phù hợp. Hai bạn rút bài như thường nhé.');
      return;
    }
    closeUndo();
    setFamilyOptions(options);
  };

  const handleChooseFamily = (key: string) => {
    setFamilyOptions(null);
    if (!canBuyPositionDraw) return;
    const selection = selectLuxuryPositionCard({ ...positionOptions, familyKey: key, skipFinal: true });
    if (!selection.card) {
      warn('Nhóm này không còn lá phù hợp. Sao được giữ nguyên.');
      return;
    }
    if (!payShared(POSITION_FAMILY_STAR_COST, 'position_family', selection.card.id)) return;
    dealPositionCard(selection.card, selection.nextUsedCardIds, selection.probabilities, false);
  };

  const handlePositionReroll = () => {
    if (
      !activeCard || journeyPhase !== 'position' || drawState !== 'drawn'
      || activeCardWasRerolled || completionCommittedRef.current || scene
    ) return;
    const selection = selectLuxuryPositionCard({ ...positionOptions, excludedCardIds: [activeCard.id], skipFinal: true });
    if (!selection.card) {
      warn('Không còn lá khác phù hợp để đổi. Sao được giữ nguyên.');
      return;
    }
    const checkpoint = captureTurn('spend');
    // Quà & bất ngờ: a "Đổi lá miễn phí" gift of either player pays it.
    const freeHolder = surprisesOn ? findTokenHolder(extras, currentPlayerIndex, 'reroll') : null;
    if (freeHolder !== null) setExtras((current) => spendGiftToken(current, freeHolder, 'reroll') ?? current);
    else if (!payShared(POSITION_REROLL_STAR_COST, 'position_reroll', activeCard.id)) return;
    recordResolution(activeCard, 'rerolled');
    soundEngine.play('reroll');
    setCardExit('rerolled');
    setLiveMessage(freeHolder !== null ? 'Đã đổi lá miễn phí nhờ quà.' : `Ví chung đã dùng ${POSITION_REROLL_STAR_COST} sao để đổi lá.`);
    dealPositionCard(selection.card, selection.nextUsedCardIds, selection.probabilities, true);
    offerSpendUndo(checkpoint, freeHolder !== null ? 'Đã đổi lá miễn phí' : `−${POSITION_REROLL_STAR_COST}★ ví chung · Đã đổi lá`);
  };

  const handlePairChoose = (index: 0 | 1) => {
    if (!pair) return;
    const { card, used } = pair.options[index];
    if (pair.source === 'event') {
      // The partner has seen it; the player opens it once the device is back.
      const played = beginStandardTurn({ card, used, probabilities: drawProbabilities });
      layChosenCard(played, false);
      setLiveMessage(`${partner.name} đã chọn lá cho ${currentPlayer.name}.`);
      return;
    }
    beginPositionTurn(used, luxuryDrawProbabilities ?? getLuxuryDrawProbabilities(positionOptions));
    onDrawPositionCard(card.id);
    markPositionOpened(card);
    layChosenCard(card, true);
  };

  // Event turns come before the draw that follows a milestone.
  const dueEvent = journeyPhase === 'standard' && drawState === 'idle' && !activeCard && !pair
    ? getDueEvent(gameEvents, intimacyPercent)
    : null;

  const paceCheckDue = journeyPhase === 'standard' && drawState === 'idle' && !activeCard && !pair
    && isPaceCheckDue(pace, intimacyPercent, dueEvent !== null);

  // Biến tấu: the table rule ran its turns; asked before anything else at the next draw.
  const ruleCheckDue = journeyPhase === 'standard' && drawState === 'idle' && !activeCard && !pair && isRuleCheckDue(gameEvents);
  const partnerWriting = journeyPhase === 'standard' && drawState === 'idle' && !activeCard && !pair && partnerCards?.phase === 'writing';
  const activePartnerCard = activeCard && isPartnerCardId(activeCard.id)
    ? partnerCards?.cards.find((card) => card.id === activeCard.id) ?? null
    : null;
  const activeRule = journeyPhase === 'standard' && gameEvents.activeRule ? findTableRule(gameEvents.activeRule.id) : null;

  // Quà & bất ngờ: a gift box (either deck) or the lucky wheel (Tim Hồng) waits before a draw,
  // after the event turns, the pace check and the rule check.
  const surpriseSlotFree = surprisesOn && drawState === 'idle' && !activeCard && !pair && !finalChoice
    && !dueEvent && !paceCheckDue && !ruleCheckDue && !partnerWriting;
  const dueGift = surpriseSlotFree && (journeyPhase === 'standard' || journeyPhase === 'position') && extras.giftDue;
  const dueWheel = surpriseSlotFree && !dueGift && journeyPhase === 'standard' && isWheelDue(extras, intimacyPercent);

  /** Gives a gift to a player; returns how it is announced. */
  const giveGift = (gift: GiftKind, player: PlayerIndex): string => {
    const name = player === 0 ? player1.name : player2.name;
    const other = player === 0 ? player2.name : player1.name;
    if (gift === 'stars') {
      onPlayerRewardsChange(giftStarsTo(playerRewards, player, GIFT_STARS));
      onAddRewardEvent({ kind: 'surprise_stars', playerIndex: player, amount: GIFT_STARS, round: currentRound, timestamp: Date.now() });
    } else if (gift === 'lighter') {
      setLighterUsed((used) => (player === 0 ? [false, used[1]] : [used[0], false]));
    } else {
      setExtras((current) => addGiftToken(current, player, gift));
    }
    return fillSurpriseText(GIFT_TEXT[gift], { p: name, q: other, n: GIFT_STARS });
  };

  const handleGiftOpen = (): string => {
    soundEngine.play('milestone');
    soundEngine.haptic([16, 40, 24]);
    const gift = pickGift(journeyPhase === 'position' ? 'position' : 'standard', Math.random, { lighterUsed: lighterUsed[currentPlayerIndex] });
    const text = giveGift(gift, currentPlayerIndex);
    setLiveMessage(text);
    return text;
  };

  const handleGiftClose = () => {
    closeUndo();
    setExtras((current) => finishGiftBox(current));
  };

  /** Spins the wheel: a gift for the player whose turn it is, or a playful forfeit for one of the two. */
  const handleWheelSpin = (): { index: number; text: string } => {
    soundEngine.playTick();
    const spin = spinWheel(currentPlayerIndex, Math.random);
    if (spin.slice.kind === 'gift') {
      const text = giveGift(spin.slice.gift, spin.player);
      setLiveMessage(text);
      return { index: spin.index, text };
    }
    // The wheel's forfeit is paid at once: the spin is final.
    const forfeit = pickForfeit(spin.player);
    const paid = payForfeit([playerRewards[0], playerRewards[1]], forfeit.index, spin.player, Date.now());
    if (paid[spin.player] !== playerRewards[spin.player]) onPlayerRewardsChange(paid);
    const text = forfeit.text;
    setLiveMessage(text);
    return { index: spin.index, text };
  };

  const handleWheelClose = () => {
    closeUndo();
    setExtras((current) => finishWheel(current));
  };

  /**
   * A light forfeit for a player, fresh while some are left (TableSnapshot.extras.forfeitsUsed, so a
   * reload does not bring one back). The one that pays stars is picked only when the player has them;
   * it is paid by payForfeit.
   */
  const pickForfeit = (player: PlayerIndex): { index: number; text: string } => {
    const name = player === 0 ? player1.name : player2.name;
    const other = player === 0 ? player2.name : player1.name;
    const canPay = playerRewards[player].starBalance >= FORFEIT_PAY_STARS;
    const used = canPay ? extras.forfeitsUsed : [...extras.forfeitsUsed, FORFEIT_PAY_STARS_INDEX];
    const index = pickForfeitIndex(LIGHT_FORFEITS.length, used, Math.random);
    setExtras((current) => ({ ...current, forfeitsUsed: [...current.forfeitsUsed, index] }));
    return { index, text: fillSurpriseText(LIGHT_FORFEITS[index], { p: name, q: other }) };
  };

  /** The forfeit that costs stars: the player gives them to the partner. Other forfeits change nothing. */
  const payForfeit = (
    rewards: [PlayerRewardState, PlayerRewardState],
    index: number,
    player: PlayerIndex,
    now: number,
  ): [PlayerRewardState, PlayerRewardState] => {
    if (index !== FORFEIT_PAY_STARS_INDEX) return rewards;
    const taken = takeStars(rewards, player, FORFEIT_PAY_STARS);
    if (!taken) return rewards;
    const partnerIndex: PlayerIndex = player === 0 ? 1 : 0;
    onAddRewardEvent({ kind: 'surprise_stars', playerIndex: partnerIndex, amount: FORFEIT_PAY_STARS, round: currentRound, timestamp: now });
    return giftStarsTo(taken, partnerIndex, FORFEIT_PAY_STARS);
  };

  /** "Quay phạt nhẹ" in the penalty prompt: the words now, the stars (if any) once it is done. */
  const handleSpinForfeit = (): string => {
    const forfeit = pickForfeit(performingPlayerIndex);
    pendingForfeitRef.current = forfeit.index;
    return forfeit.text;
  };
  const handleForfeitDone = () => {
    const index = pendingForfeitRef.current;
    pendingForfeitRef.current = null;
    finalizeSkippedTurn(outfitStates, index);
  };

  /** The wheel's slices, in the order of WHEEL_SLICES. */
  const wheelLabels = WHEEL_SLICES.map((slice) => (slice.kind === 'gift' ? GIFT_SLICE_TEXT[slice.gift] : FORFEIT_SLICE_TEXT));

  // Đặt cược: before a timed Dare starts, the partner may bet their own stars that it gets done in time.
  const bettorIndex: PlayerIndex = performingPlayerIndex === 0 ? 1 : 0;
  const betOnCard = surprisesOn && activeCard && extras.bet?.cardId === activeCard.id ? extras.bet : null;
  const betOffer = surprisesOn && drawState === 'drawn' && isRevealed && !scene && !completionCommittedRef.current
    && !activePartnerCard
    && (betOnCard !== null || canOfferBet(activeCard, { timerStarted: hasTimerStarted, bettorBalance: playerRewards[bettorIndex].starBalance }));
  const handleBet = (stars: number) => {
    if (!activeCard || betOnCard || hasTimerStarted) return;
    const taken = takeStars(playerRewards, bettorIndex, stars);
    if (!taken) return;
    soundEngine.play('spend');
    onPlayerRewardsChange(taken);
    onAddRewardEvent({ kind: 'bet_stake', playerIndex: bettorIndex, amount: -stars, cardId: activeCard.id, round: currentRound, timestamp: Date.now() });
    setExtras((current) => placeBet(current, { cardId: activeCard.id, bettor: bettorIndex, stars }));
    setLiveMessage(fillSurpriseText(SURPRISE_TEXT.betPlaced, { q: bettorIndex === 0 ? player1.name : player2.name, n: stars }));
  };

  const handlePaceChoose = (choice: GamePace) => {
    if (!paceCheckDue || scene) return;
    closeUndo();
    setDrawError(null);
    soundEngine.playTick();
    // The removals still to come follow the new pace's card clock.
    const nextClock = buildCardClock(
      progressionConfig,
      getStandardGainScale(settings.gameLength, choice, extras, surprisesOn),
      getPaceBandShift(choice),
    );
    setDynamicClothingScheduler((current) => retimeClothingSchedule(current, intimacyPercent, cardClock, nextClock, currentRound));
    setPace(choice);
    setNotice({ tone: choice === 'steady' ? 'calm' : 'gain', text: PACE_NOTICE[choice] });
    setLiveMessage(PACE_NOTICE[choice]);
  };

  const handleEventAccept = () => {
    if (!dueEvent || scene) return;
    closeUndo();
    setNotice(null);
    setDrawError(null);
    if (dueEvent.kind === 'match') {
      const questions = pickMatchQuestions(gameEvents, dueEvent.milestone);
      setGameEvents((current) => ({ ...current, askedIds: [...current.askedIds, ...questions.map((question) => question.id)] }));
      setMatchQuestions(questions);
      return;
    }
    if (dueEvent.kind === 'double') {
      setGameEvents((current) => ({ ...finishEvent(current, dueEvent), doubleNext: true }));
      setNotice({ tone: 'gain', text: 'Lá hoàn thành kế tiếp: gấp đôi %' });
      return;
    }
    if (dueEvent.kind === 'blindfold') {
      setGameEvents((current) => ({ ...finishEvent(current, dueEvent), blindfoldNext: true }));
      setNotice({ tone: 'gain', text: `Lá kế tiếp: ${currentPlayer.name} bịt mắt · +${BLINDFOLD_STAR_REWARD}★ khi xong` });
      setLiveMessage(`Lá kế tiếp, ${currentPlayer.name} nhắm mắt và ${partner.name} đọc to.`);
      return;
    }
    if (dueEvent.kind === 'dice') {
      setDiceRoll(rollEventDice(dueEvent.milestone));
      return;
    }
    if (dueEvent.kind === 'rule') {
      const rule = pickTableRule(dueEvent.milestone, gameEvents.askedIds);
      setGameEvents((current) => startTableRule(finishEvent(current, dueEvent), rule));
      setNotice({ tone: 'gain', text: `Luật ${RULE_TURNS} lượt: ${rule.text}` });
      setLiveMessage(`Luật cho ${RULE_TURNS} lượt tới: ${rule.text}.`);
      return;
    }
    setGameEvents((current) => finishEvent(current, dueEvent));
    const chosen = (forceClothingDare ? selectJourneyPair({ ...journeySelectionOptions, preferredType: 'dare' }) : null)
      ?? selectJourneyPair(journeySelectionOptions);
    if (!chosen) {
      warn('Không đủ hai lá phù hợp để đổi vai. Hai bạn rút bài như thường nhé.');
      return;
    }
    setDrawProbabilitySnapshot({ deck: 'standard', probabilities: chosen.probabilities });
    setPair({ source: 'event', options: [chosen.options[0], chosen.options[1]] });
    setPairOpen(false);
  };

  const handleEventRefuse = () => {
    if (!dueEvent) return;
    closeUndo();
    setNotice(null);
    soundEngine.playTick();
    setGameEvents((current) => finishEvent(current, dueEvent));
  };

  const handleDiceDone = (done: boolean) => {
    setDiceRoll(null);
    soundEngine.stopTimerAlarm();
    if (!dueEvent) return;
    setGameEvents((current) => finishEvent(current, dueEvent));
    if (!done) {
      soundEngine.playTick();
      return;
    }
    onPlayerRewardsChange(giftStarsTo(playerRewards, currentPlayerIndex, DICE_STAR_REWARD));
    onAddRewardEvent({ kind: 'remix_stars', playerIndex: currentPlayerIndex, amount: DICE_STAR_REWARD, round: currentRound, timestamp: Date.now() });
    setNotice({ tone: 'gain', text: `Xúc xắc xong · +${DICE_STAR_REWARD}★ cho ${currentPlayer.name}` });
  };

  /** "Giữ được luật chứ?": kept, both earn stars; either way the rule is over. */
  const handleRuleAnswer = (kept: boolean) => {
    if (!ruleCheckDue) return;
    closeUndo();
    setGameEvents((current) => endTableRule(current));
    if (!kept) {
      soundEngine.playTick();
      setNotice({ tone: 'calm', text: 'Luật đã hết, lần sau nhé' });
      return;
    }
    onPlayerRewardsChange(giftStars(playerRewards, RULE_STAR_REWARD));
    const now = Date.now();
    ([0, 1] as const).forEach((playerIndex) => onAddRewardEvent({ kind: 'remix_stars', playerIndex, amount: RULE_STAR_REWARD, round: currentRound, timestamp: now }));
    setNotice({ tone: 'gain', text: `Giữ được luật · +${RULE_STAR_REWARD}★ mỗi người` });
  };

  const handleMatchDone = (matches: number) => {
    setMatchQuestions(null);
    if (!dueEvent) return;
    setGameEvents((current) => finishEvent(current, dueEvent));
    if (matches <= 0) return;
    const stars = matches * MATCH_STAR_REWARD;
    onPlayerRewardsChange(giftStars(playerRewards, stars));
    const now = Date.now();
    ([0, 1] as const).forEach((playerIndex) => onAddRewardEvent({
      kind: 'event_stars',
      playerIndex,
      amount: stars,
      round: currentRound,
      timestamp: now,
    }));
    setNotice({ tone: 'gain', text: `Đoán trùng ${matches} câu · +${stars}★ mỗi người` });
  };

  const handleDraw = () => {
    if (drawState !== 'idle' || scene) return;
    if (journeyPhase === 'standard') handleStartDraw();
    else handlePositionDraw();
  };

  const sharedStarBalance = getSharedStarBalance(playerRewards);
  const finalFlipCost = (flips: 2 | 3, current: FinalChoiceState['flips']): number => (
    flips === 3
      ? current === 2 ? FINAL_FLIP_THREE_STAR_COST - FINAL_FLIP_TWO_STAR_COST : FINAL_FLIP_THREE_STAR_COST
      : FINAL_FLIP_TWO_STAR_COST
  );

  const chooseFinalCard = (card: CardItem) => {
    setFinalChoice(null);
    completionCommittedRef.current = false;
    soundEngine.play('final');
    soundEngine.haptic([40, 50, 40, 50, 120]);
    if (!reduceMotion) fireFinalConfetti();
    setActiveCard(card);
    setIsRevealed(!concealedRef.current);
    setCardFlipped(true);
    setDrawState('drawn');
    prepareTimer(null);
    setDrawError(null);
    onDrawPositionCard(card.id);
    openedPositionIdRef.current = null;
    markPositionOpened(card);
    setLiveMessage('Hai bạn đã chọn lá cuối.');
  };

  const handleBuyFinalFlips = (flips: 2 | 3) => {
    if (!finalChoice || finalChoice.flips >= flips || finalChoice.candidates.length < flips) return;
    if (!payShared(finalFlipCost(flips, finalChoice.flips), 'final_card_flips')) return;
    setFinalChoice({
      ...finalChoice,
      flips,
      revealedIds: flips === 3 ? finalChoice.candidates.map((card) => card.id) : finalChoice.revealedIds,
    });
    setLiveMessage(flips === 3 ? 'Đã lật cả 3 lá. Hãy chọn 1 lá.' : 'Hai bạn được lật 2 lá rồi chọn 1.');
  };

  const handleFlipFinalCard = (card: CardItem) => {
    if (!finalChoice || finalChoice.flips === 1) return;
    if (finalChoice.revealedIds.includes(card.id) || finalChoice.revealedIds.length >= finalChoice.flips) return;
    soundEngine.playCardFlip();
    setFinalChoice({ ...finalChoice, revealedIds: [...finalChoice.revealedIds, card.id] });
  };

  const handleEnterPositionJourney = () => {
    if (outfitStates.some((outfit) => getOutfitStage(outfit) === 'dressed')) {
      setLiveMessage('Cả hai cần chỉ còn đồ lót mới vào Bộ Tư thế.');
      return;
    }
    closeUndo();
    prepareTimer(null);
    setLiveMessage('');
    setDrawError(null);
    setNotice(null);
    setActiveCard(null);
    setDrawState('idle');
    setIsRevealed(false);
    onJourneyPhaseChange('position');
  };

  const handlePositionAdvance = (completed: boolean) => {
    if (!activeCard || completionCommittedRef.current) return;
    if (completed) {
      handleComplete();
      return;
    }
    completionCommittedRef.current = true;
    offerUndo(null);
    recordResolution(activeCard, 'skipped');
    soundEngine.play('skip');
    // Quà & bất ngờ: a pass breaks the chain (no stars change hands here).
    endExtrasTurn(false, [playerRewards[0], playerRewards[1]], currentPlayerIndex, Date.now());
    setNotice({ tone: 'calm', text: 'Đã bỏ qua lá này' });
    advanceNextTurn('skipped');
  };

  const preparationTargetIndex = ([0, 1] as const).find(
    (index) => getRemovableGarments(outfitStates[index]).length > 0,
  );
  const handlePrepareNextGarment = () => {
    if (preparationTargetIndex === undefined) return;
    closeUndo();
    setRemovalRequest({ source: 'preparation', targetIndex: preparationTargetIndex });
  };

  const isPositionCard = activeCard ? getCardDeck(activeCard) === 'position' : false;
  const isFinalPositionCard = activeCard?.position?.family === 'have_sex';
  const inPositionDeck = journeyPhase === 'position' || journeyPhase === 'final';
  const removalTargetIndices = activeCard ? getRemovalTargetIndices(activeCard, currentPlayerIndex) : [];
  const completionActionLabel = activeCard?.gameplayEffect?.kind === 'pass_turn'
    ? 'Chuyển lượt'
    : activeCard?.clothingEffect?.kind === 'swap_garments'
    ? 'Chọn 2 món để đổi'
    : activeCard?.clothingEffect?.kind === 'remove_garment'
      ? removalTargetIndices.length === 2
        ? 'Chọn 2 món để cùng bỏ'
        : `Chọn 1 món của ${removalTargetIndices[0] === 0 ? player1.name : player2.name}`
      : 'Đã hoàn thành';
  const heatLevel = (() => {
    if (journeyPhase === 'position_consent') return 5;
    if (journeyPhase === 'standard') {
      const expected = DIFFICULTY_STARS.reduce((sum, star) => sum + star * drawProbabilities.stars[star], 0);
      return Math.min(5, Math.max(1, Math.round(expected || 1)));
    }
    const stars = luxuryDrawProbabilities?.stars;
    const total = stars ? POSITION_DIFFICULTY_STARS.reduce((sum, star) => sum + stars[star], 0) : 0;
    if (!stars || total <= 0) return 5;
    const expected = POSITION_DIFFICULTY_STARS.reduce((sum, star) => sum + star * stars[star], 0) / total;
    return Math.min(5, Math.max(1, Math.round(expected - 5)));
  })();
  const clothingNote = (() => {
    const effect = activeCard?.clothingEffect;
    if (!activeCard || !effect || getCardDeck(activeCard) === 'position') return null;
    if (effect.kind === 'swap_garments') return cardClothingText({ kind: 'swap' });
    const targets = getRemovalTargetIndices(activeCard, currentPlayerIndex);
    if (targets.length === 2) return cardClothingText({ kind: 'both' });
    if (targets.length === 0) return null;
    if (targets[0] === currentPlayerIndex) return cardClothingText({ kind: 'self', name: currentPlayer.name });
    return cardClothingText({ kind: 'other', name: targets[0] === 0 ? player1.name : player2.name });
  })();
  const turnLine = !activeCard
    ? ''
    : isFinalPositionCard
      ? 'Lá cuối của hai bạn'
      : isPositionCard
        ? `Lượt của ${currentPlayer.name}`
        : `${performingPlayer.name} ${activeCard.type === 'truth' ? 'trả lời' : 'thực hiện'}`;
  const canApplyPenaltyGarment = getRemovableGarments(outfitStates[performingPlayerIndex]).length > 0;
  const penaltyLockedReason = intimacyPercent < PENALTY_GARMENT_MIN_PERCENT
    ? penaltyLockedText(PENALTY_GARMENT_MIN_PERCENT)
    : undefined;

  // What the middle of the table shows right now. Scripts read it from `data-game-state`.
  const positionEmpty = inPositionDeck && !finalChoice && !activeCard && drawState === 'idle' && Boolean(drawError);
  const tableState = journeyPhase === 'position_consent'
    ? 'position-consent'
    : inPositionDeck && finalChoice
      ? 'final-choice'
      : positionEmpty
        ? 'position-empty'
        : drawState === 'selecting_type'
          ? 'choose'
          : drawState === 'shuffling' || drawState === 'drawing'
            ? 'moving'
            : pair
              ? 'pair'
              : !activeCard
                ? partnerWriting ? 'partner-writing' : ruleCheckDue ? 'rule-check' : dueEvent ? 'event' : paceCheckDue ? 'pace' : dueGift ? 'gift' : dueWheel ? 'wheel' : 'idle'
                : !isRevealed
                  ? 'hidden'
                  : isFinalPositionCard
                    ? 'final'
                    : isPositionCard ? 'position' : 'answer';
  const partnerIndex: PlayerIndex = currentPlayerIndex === 0 ? 1 : 0;
  const partner = partnerIndex === 0 ? player1 : player2;
  const boostPending = pendingDifficultyBoosts.some((boost) => boost.targetPlayerIndex === partnerIndex);
  const canDropCard = drawState === 'drawn' && activeCard !== null && !isFinalPositionCard;

  const handleReveal = () => {
    if (!activeCard) return;
    releaseActionFocus();
    soundEngine.playTick();
    setIsRevealed(true);
    // The card's badges lie under this message.
    setNotice((current) => (current?.tone === 'restored' ? null : current));
    if (isPositionCard) markPositionOpened(activeCard);
  };

  const handleDropCard = () => {
    setShowPause(false);
    if (!canDropCard) return;
    if (isPositionCard) handlePositionAdvance(false);
    else finalizeSkippedTurn();
  };

  const openPause = useCallback(() => setShowPause(true), []);

  // The guide points at the idle table: on the first turn of a first game, or when asked for.
  const [guideWanted, setGuideWanted] = useState(() => !initialSnapshot && !hasSeenTableGuide());
  const handledGuideRequestRef = useRef(guideRequestId);
  useEffect(() => {
    if (guideRequestId === handledGuideRequestRef.current) return;
    handledGuideRequestRef.current = guideRequestId;
    setGuideWanted(true);
    if (tableState !== 'idle') setNotice({ tone: 'calm', text: 'Hướng dẫn sẽ hiện ở lượt rút kế tiếp' });
  }, [guideRequestId, tableState]);
  const showGuide = guideWanted && tableState === 'idle' && !isPaused && scene === null;

  const guarded = useActionGuard(tableState, currentRound, hasTimerStarted, pairOpen);

  const renderPanel = (index: PlayerIndex) => (
    <PlayerPanel
      player={index === 0 ? player1 : player2}
      outfitState={displayOutfits[index]}
      rewardState={playerRewards[index]}
      hasPendingDifficultyBoost={pendingDifficultyBoosts.some((boost) => boost.targetPlayerIndex === index)}
      active={currentPlayerIndex === index}
      mood={figureMood}
      spotlit={scene?.targets.includes(index) ?? false}
      width={panelSize.width}
      height={panelSize.height}
    />
  );

  const renderActions = () => {
    if (scene) return <TableActions state="none" />;
    switch (tableState) {
      case 'idle':
        return (
          <TableActions
            state="idle"
            deck={inPositionDeck ? 'position' : 'standard'}
            playerName={currentPlayer.name}
            boost={!inPositionDeck && intimacyPercent < 100
              ? { targetName: partner.name, pending: boostPending, balance: playerRewards[currentPlayerIndex].starBalance }
              : null}
            sharedBalance={canBuyPositionDraw ? sharedStarBalance : null}
            freePair={surprisesOn && findTokenHolder(extras, currentPlayerIndex, 'pair') !== null}
            onDraw={guarded(handleDraw)}
            onBoost={guarded(handleQueueDifficultyBoost)}
            onPair={guarded(handlePositionPair)}
            onFamily={guarded(handleOpenFamilies)}
          />
        );
      case 'choose':
        return <TableActions state="choose" onBack={guarded(() => setDrawState('idle'))} />;
      case 'moving':
        return (
          <TableActions
            state="moving"
            text={inPositionDeck ? `Đang chọn lá cho ${currentPlayer.name}…` : 'Đang xáo bài…'}
            onSkip={skipDrawSequence}
          />
        );
      case 'hidden':
        return <TableActions state="hidden" luxury={isPositionCard} onReveal={guarded(handleReveal)} />;
      case 'answer':
        return (
          <TableActions
            state="answer"
            startSeconds={timerSeconds !== null && !hasTimerStarted ? timerSeconds : null}
            skipLabel={activeCard?.type === 'truth' ? 'Không trả lời' : 'Không thực hiện'}
            completeLabel={completionActionLabel}
            reroll={activePartnerCard ? null : {
              playerName: performingPlayer.name,
              balance: playerRewards[performingPlayerIndex].starBalance,
              used: activeCardWasRerolled,
              free: surprisesOn && extras.tokens[performingPlayerIndex].reroll > 0,
            }}
            note={activePartnerCard ? PARTNER_CARD_NOTE : undefined}
            lighter={canChooseLighter && !activePartnerCard}
            onSkip={guarded(handleSkip)}
            onStart={guarded(handleTimerControl)}
            onComplete={guarded(handleComplete)}
            onReroll={guarded(handleReroll)}
            onLighter={guarded(handleLighter)}
          />
        );
      case 'position':
        return (
          <TableActions
            state="position"
            completeLabel={completionActionLabel}
            reroll={journeyPhase === 'position'
              ? { balance: sharedStarBalance, used: activeCardWasRerolled, free: surprisesOn && findTokenHolder(extras, currentPlayerIndex, 'reroll') !== null }
              : null}
            onSkip={guarded(() => handlePositionAdvance(false))}
            onComplete={guarded(() => handlePositionAdvance(true))}
            onReroll={guarded(handlePositionReroll)}
          />
        );
      case 'final':
        return <TableActions state="final" onFinish={guarded(handleComplete)} />;
      default:
        return <TableActions state="none" />;
    }
  };

  const toast: TableNotice | null = drawError && !positionEmpty
    ? { tone: 'warning', text: drawError }
    : notice && !scene && (notice.tone === 'warning' || notice.tone === 'restored' || drawState === 'idle')
      ? notice
      : null;


  // ----- From here on the app's own: what the web does with the page, done for a phone. -----

  // Screen readers hear what the web reads from its live region.
  useEffect(() => {
    const message = drawError || liveMessage;
    if (message) AccessibilityInfo.announceForAccessibility(message);
  }, [drawError, liveMessage]);

  // Laid out for a phone held sideways: a player on each side, the card and its buttons between.
  const [area, setArea] = useState({ width: 0, height: 0 });
  const onRootLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setArea((current) => (current.width === width && current.height === height ? current : { width, height }));
  };
  const bodyHeight = Math.max(200, area.height - HEADER_HEIGHT - GAP);
  const panelWidth = Math.round(Math.min(150, Math.max(104, area.width * 0.15)));
  const centerWidth = Math.max(0, area.width - panelWidth * 2 - GAP * 2);
  let cardHeight = bodyHeight;
  let cardWidth = cardHeight * (11 / 15);
  if (centerWidth - cardWidth - GAP < ACTIONS_MIN_WIDTH) {
    cardWidth = Math.max(150, centerWidth - GAP - ACTIONS_MIN_WIDTH);
    cardHeight = Math.min(bodyHeight, cardWidth * (15 / 11));
  }
  const panelSize = { width: panelWidth, height: bodyHeight };

  // The card on the table, and a copy of the one that just left, which plays its way out.
  const cardKey = activeCard && (drawState === 'drawing' || drawState === 'drawn') ? `${activeCard.id}:${currentRound}` : null;
  const cardProps: TableCardProps | null = activeCard && cardKey
    ? {
        card: activeCard,
        flipped: cardFlipped,
        quickFlip,
        revealed: revealedCard !== null,
        favorite: favorites.includes(activeCard.id),
        turnLine,
        clothingNote,
        eventNote: activePartnerCard
          ? { kind: 'partner', text: `Lá ${activePartnerCard.writer === 0 ? player1.name : player2.name} viết` }
          : gameEvents.blindfoldNext && !isPositionCard
            ? { kind: 'blindfold', text: `Bịt mắt · ${partner.name} đọc to` }
            : null,
        ownCard: activePartnerCard !== null,
        bonus: (() => {
          const kind = surprisesOn ? getBonusKind(extras, activeCard) : null;
          if (kind === 'golden') return { kind, text: SURPRISE_TEXT.goldenNote };
          if (kind === 'surprise') return { kind, text: fillSurpriseText(SURPRISE_TEXT.surpriseNote, { n: SURPRISE_HEART_BONUS }) };
          return null;
        })(),
        revealHint: revealHintText(isPositionCard ? null : performingPlayer.name),
        timer: timerSeconds === null
          ? null
          : { seconds: timerSeconds, total: timerTotal, started: hasTimerStarted, running: isTimerRunning },
        reduceMotion,
        feedback: cardFeedback[activeCard.id]?.kind ?? null,
        onFeedback: (kind) => handleCardFeedback(activeCard.id, kind),
        onToggleFavorite: () => onToggleFavorite(activeCard.id),
        onTimerControl: guarded(handleTimerControl),
        onTimerExtend: handleTimerExtend,
        width: cardWidth,
        height: cardHeight,
      }
    : null;
  const shownCardRef = useRef<{ key: string; props: TableCardProps } | null>(null);
  const [leavingCards, setLeavingCards] = useState<{ key: string; exit: CardExit; props: TableCardProps }[]>([]);
  // Every render: the copy must look like the card did at its last moment on the table.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const shown = shownCardRef.current;
    if (shown && shown.key !== cardKey) {
      const leaving = { key: `${shown.key}:${Date.now()}`, exit: cardExit, props: shown.props };
      setLeavingCards((list) => [...list.slice(-2), leaving]);
    }
    shownCardRef.current = cardKey && cardProps ? { key: cardKey, props: cardProps } : null;
  });
  const dropLeavingCard = useCallback((key: string) => {
    setLeavingCards((list) => list.filter((item) => item.key !== key));
  }, []);

  // Where the guide points: the buttons, the progress, the tools.
  const rootRef = useRef<View>(null);
  const actionsRef = useRef<View>(null);
  const progressRef = useRef<View>(null);
  const toolsRef = useRef<View>(null);
  const measureGuideAnchor = useCallback((anchor: GuideAnchor) => new Promise<GuideBox | null>((resolve) => {
    const target = { actions: actionsRef, progress: progressRef, tools: toolsRef }[anchor].current;
    const root = rootRef.current;
    if (!target || !root) {
      resolve(null);
      return;
    }
    root.measureInWindow((rootX, rootY) => {
      target.measureInWindow((x, y, width, height) => {
        resolve(width > 0 && height > 0 ? { x: x - rootX, y: y - rootY, width, height } : null);
      });
    });
  }), []);

  const span = tableState === 'position-consent'
    ? (
      <PositionConsent
        players={[player1, player2]}
        outfitStates={displayOutfits}
        nextToPrepare={preparationTargetIndex === undefined ? null : preparationTargetIndex === 0 ? player1.name : player2.name}
        reduceMotion={reduceMotion}
        onPrepare={guarded(handlePrepareNextGarment)}
        onFinish={guarded(() => finishGame('pink_complete'))}
        onEnter={guarded(handleEnterPositionJourney)}
      />
    )
    : tableState === 'final-choice' && finalChoice
      ? (
        <FinalChoice
          choice={finalChoice}
          sharedStarBalance={sharedStarBalance}
          flipThreeCost={finalFlipCost(3, finalChoice.flips)}
          reduceMotion={reduceMotion}
          onFlip={handleFlipFinalCard}
          onBuyFlips={handleBuyFinalFlips}
          onChoose={chooseFinalCard}
        />
      )
      : tableState === 'position-empty'
        ? (
          <PositionEmpty
            message={drawError ?? ''}
            onPass={guarded(() => advanceNextTurn('skipped'))}
            onFinish={guarded(() => finishGame('no_cards'))}
          />
        )
        : tableState === 'pair' && pair
          ? (
            <PairChoice
              pair={pair}
              open={pairOpen}
              chooserName={pair.source === 'event' ? partner.name : currentPlayer.name}
              playerName={currentPlayer.name}
              reduceMotion={reduceMotion}
              onOpen={guarded(() => setPairOpen(true))}
              onChoose={(index) => guarded(() => handlePairChoose(index))()}
            />
          )
          : tableState === 'pace'
            ? <PaceCheck reduceMotion={reduceMotion} onChoose={(choice) => guarded(() => handlePaceChoose(choice))()} />
          : tableState === 'event' && dueEvent
            ? (
              <EventTurn
                event={dueEvent}
                player={currentPlayer}
                partner={partner}
                seatNames={[player1.name, player2.name]}
                questions={matchQuestions}
                dice={diceRoll}
                concealed={concealed}
                reduceMotion={reduceMotion}
                onAccept={guarded(handleEventAccept)}
                onRefuse={guarded(handleEventRefuse)}
                onMatchDone={handleMatchDone}
                onDiceDone={handleDiceDone}
              />
            )
          : tableState === 'partner-writing' && partnerCards
            ? (
              <PartnerCardsWriter
                state={partnerCards}
                names={[player1.name, player2.name]}
                reduceMotion={reduceMotion}
                onAdd={(draft) => setPartnerCards((current) => (current ? addPartnerCard(current, current.writer, draft) : current))}
                onRemove={(id) => setPartnerCards((current) => (current ? removePartnerCard(current, id) : current))}
                onDone={() => setPartnerCards((current) => (current ? finishWriting(current) : current))}
              />
            )
          : tableState === 'rule-check' && activeRule
            ? <RuleCheck rule={activeRule} reduceMotion={reduceMotion} onAnswer={(kept) => guarded(() => handleRuleAnswer(kept))()} />
          : tableState === 'gift'
            ? (
              <GiftBox
                key={`gift-${extras.giftBoxes}`}
                playerName={currentPlayer.name}
                reduceMotion={reduceMotion}
                onOpen={handleGiftOpen}
                onDone={guarded(handleGiftClose)}
                onLater={guarded(handleGiftClose)}
              />
            )
          : tableState === 'wheel'
            ? (
              <LuckyWheel
                slices={wheelLabels}
                reduceMotion={reduceMotion}
                onSpin={handleWheelSpin}
                onDone={guarded(handleWheelClose)}
                onSkip={guarded(handleWheelClose)}
              />
            )
            : null;

  const toastView = toast && (
    <TableToast
      key={toast.text}
      notice={toast}
      undo={undo && toast.tone !== 'warning'
        ? { id: undo.id, held: undoHeld, onUndo: handleUndo, onHold: setUndoHovered }
        : null}
      reduceMotion={reduceMotion}
    />
  );

  return (
    <View ref={rootRef} collapsable={false} style={styles.root} onLayout={onRootLayout} testID="game-root">
      {/* First, so under the table: the confetti flies around the card and the panels, never over
          their words (as on the web, utils/confetti.ts). */}
      <ConfettiHost />
      <GameHeader
        player={currentPlayer}
        playerIndex={currentPlayerIndex}
        round={currentRound}
        targetRounds={settings.roundsMode === 'target' ? settings.targetRounds : null}
        journeyPhase={journeyPhase}
        intimacyPercent={intimacyPercent}
        luxuryPercent={luxuryIntimacyPercent}
        garmentsLeft={countGarments(outfitStates)}
        heatLevel={heatLevel}
        oddsAreForOpenCard={drawProbabilitySnapshot !== null}
        drawProbabilities={drawProbabilities}
        luxuryProbabilities={luxuryDrawProbabilities}
        difficultyBoostActive={activeDifficultyBoost !== null}
        doubleNext={gameEvents.doubleNext && intimacyPercent < 100}
        blindfoldNext={gameEvents.blindfoldNext && !activeCard && intimacyPercent < 100}
        tableRule={activeRule && gameEvents.activeRule && gameEvents.activeRule.turnsLeft > 0
          ? { text: activeRule.text, turnsLeft: gameEvents.activeRule.turnsLeft }
          : null}
        streak={surprisesOn ? extras.streak : 0}
        locked={navigationLocked}
        isMuted={isMuted}
        hasSound={soundEngine.hasSound()}
        isMusicOn={isMusicOn}
        hasMusic={soundEngine.hasMusic()}
        hapticsOn={canVibrate ? hapticsOn : null}
        coupleName={coupleName}
        reduceMotion={reduceMotion}
        onToggleMute={handleToggleMute}
        onToggleMusic={handleToggleMusic}
        onToggleHaptics={() => setHapticsOn(soundEngine.toggleHaptics())}
        onOpenRules={onOpenRules}
        onOpenCollection={() => {
          closeUndo();
          onOpenCollection();
        }}
        onOpenSummary={() => {
          closeUndo();
          onOpenSummary();
        }}
        onOpenAccount={onOpenAccountModal && (() => {
          closeUndo();
          onOpenAccountModal();
        })}
        onHide={onQuickHide}
        onPause={openPause}
        onEnd={() => setShowEndConfirm(true)}
        progressRef={progressRef}
        toolsRef={toolsRef}
      />

      {area.width > 0 && (
        <View style={styles.stage} testID="game-stage" accessibilityLabel={`${currentPlayer.name} đang tới lượt, còn ${getPresentGarmentSlots(outfitStates[currentPlayerIndex]).length} món đồ.`}>
          {renderPanel(0)}

          <View style={[styles.center, { width: centerWidth, height: bodyHeight }]}>
            {span ? (
              <View style={styles.span}>
                {/* On a low landscape screen the big panels fill the height: the toast takes its
                    own row above them, and they slide down and back when it comes and goes. */}
                <View style={styles.spanToast} pointerEvents="box-none">{toastView}</View>
                <Animated.View layout={reduceMotion ? undefined : LinearTransition.duration(220)} style={styles.spanBody}>
                  {span}
                </Animated.View>
              </View>
            ) : (
              <View style={styles.tableRow}>
                <Pressable
                  testID="card-slot"
                  accessible={false}
                  disabled={tableState !== 'moving'}
                  onPress={tableState === 'moving' ? skipDrawSequence : undefined}
                  style={{ width: cardWidth, height: cardHeight }}
                >
                  <TableDeck
                    kind={inPositionDeck ? 'position' : 'standard'}
                    phase={drawState === 'idle' ? 'idle' : drawState === 'shuffling' ? 'shuffling' : tableState === 'final' ? 'gone' : 'behind'}
                    onDraw={guarded(handleDraw)}
                    width={cardWidth}
                    height={cardHeight}
                  />
                  {leavingCards.map((item) => (
                    <TableCard key={item.key} {...item.props} leaving={item.exit} onLeft={() => dropLeavingCard(item.key)} />
                  ))}
                  {cardProps && <TableCard key={cardKey} {...cardProps} />}
                  {sparkId > 0 && <CardSpark key={sparkId} size={cardHeight} />}
                  {tableState === 'choose' && (
                    <ChooseType
                      playerName={currentPlayer.name}
                      truthLockedReason={truthLockedReason}
                      dareAvailable={availableDrawTypes.includes('dare')}
                      reduceMotion={reduceMotion}
                      onChoose={(type) => guarded(() => executeDrawCard(type))()}
                    />
                  )}
                  <TurnStrip player={currentPlayer} round={currentRound} visible={tableState === 'idle'} reduceMotion={reduceMotion} />
                </Pressable>
                <View ref={actionsRef} collapsable={false} style={styles.actions}>
                  <View style={styles.actionsToast} pointerEvents="box-none">{toastView}</View>
                  {/* Đặt cược sits above the buttons, and gives way to the toasts. */}
                  {betOffer && !toast && activeCard && (
                    <View style={styles.bet}>
                      <StarBet
                        bettorName={bettorIndex === 0 ? player1.name : player2.name}
                        playerName={performingPlayer.name}
                        balance={playerRewards[bettorIndex].starBalance}
                        placed={betOnCard?.stars ?? null}
                        onBet={handleBet}
                      />
                    </View>
                  )}
                  {renderActions()}
                </View>
              </View>
            )}
          </View>

          {renderPanel(1)}
        </View>
      )}

      {scene && (
        <RemovalStage
          figures={scene.targets.map((index) => ({ player: index === 0 ? player1 : player2, outfit: displayOutfits[index] }))}
          caption={scene.outfits ? scene.announcement : null}
          onSkip={() => finishSceneRef.current?.()}
        />
      )}
      {showPenaltyPrompt && activeCard && (
        <PenaltyPrompt
          visible
          playerName={performingPlayer.name}
          playerAvatar={performingPlayer.avatar}
          cardType={activeCard.type}
          penaltyEnabled={settings.penaltyClothingEnabled}
          canRemoveGarment={canApplyPenaltyGarment}
          lockedReason={penaltyLockedReason}
          canChooseLighter={canChooseLighter}
          notForUs={cardFeedback[activeCard.id]?.kind === 'not_for_us'}
          onToggleNotForUs={() => handleCardFeedback(activeCard.id, 'not_for_us')}
          onReturn={() => setShowPenaltyPrompt(false)}
          onChooseGarment={handlePenaltyGarmentChoice}
          onChooseLighter={handleLighter}
          onContinueWithoutPenalty={() => finalizeSkippedTurn()}
          onSpinForfeit={surprisesOn ? handleSpinForfeit : undefined}
          onForfeitDone={surprisesOn ? handleForfeitDone : undefined}
        />
      )}
      {removalRequest && (
        <GarmentRemovalDialog
          visible
          targetName={removalRequest.targetIndex === 0 ? player1.name : player2.name}
          outfitState={outfitStates[removalRequest.targetIndex]}
          source={removalRequest.source}
          onConfirm={handleConfirmRemoval}
          onCancel={handleCancelRemoval}
          onContinueWithoutRemoval={handleContinueWithoutRemoval}
        />
      )}
      {showSwapDialog && (
        <GarmentSwapDialog
          visible
          playerNames={[player1.name, player2.name]}
          outfitStates={outfitStates}
          onConfirm={handleConfirmSwap}
          onCancel={() => setShowSwapDialog(false)}
        />
      )}
      {showDualRemovalDialog && (
        <DualGarmentRemovalDialog
          visible
          playerNames={[player1.name, player2.name]}
          outfitStates={outfitStates}
          onConfirm={handleConfirmDualRemoval}
          onCancel={() => setShowDualRemovalDialog(false)}
          onContinueWithoutRemoval={handleContinueWithoutRemoval}
        />
      )}
      {showPause && (
        <PauseDialog
          canDropCard={canDropCard}
          reduceMotion={reduceMotion}
          onContinue={() => setShowPause(false)}
          onDropCard={handleDropCard}
          onEnd={() => {
            setShowPause(false);
            setShowEndConfirm(true);
          }}
        />
      )}
      {showEndConfirm && (
        <ConfirmDialog
          icon={<Flag size={20} color="#fecdd3" />}
          title="Kết thúc ván này?"
          description="Ván dừng ở đây, sang phần tổng kết."
          confirmLabel="Kết thúc ván"
          cancelLabel="Chơi tiếp"
          onCancel={() => setShowEndConfirm(false)}
          onConfirm={() => {
            setShowEndConfirm(false);
            finishGame('manual');
          }}
        />
      )}
      {familyOptions && (
        <FamilyPicker
          options={familyOptions}
          balance={sharedStarBalance}
          reduceMotion={reduceMotion}
          onChoose={handleChooseFamily}
          onClose={() => setFamilyOptions(null)}
        />
      )}
      {showGuide && area.width > 0 && (
        <TableGuide quickHide={Boolean(onQuickHide)} onClose={() => setGuideWanted(false)} measure={measureGuideAnchor} area={area} />
      )}
    </View>
  );
};

const HEADER_HEIGHT = 50;
const GAP = 8;
/** The buttons beside the card need this much room; the card gets smaller first. */
const ACTIONS_MIN_WIDTH = 190;

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 8, paddingTop: 4, paddingBottom: 6 },
  stage: { flex: 1, flexDirection: 'row', alignItems: 'stretch', gap: GAP, marginTop: GAP },
  center: { alignItems: 'center', justifyContent: 'center' },
  span: { flex: 1, alignSelf: 'stretch' },
  spanToast: { alignItems: 'center', zIndex: 5 },
  spanBody: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  tableRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: GAP, alignSelf: 'stretch' },
  actions: { flex: 1, alignSelf: 'stretch', justifyContent: 'center', paddingVertical: 4 },
  actionsToast: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', zIndex: 5 },
  bet: { alignItems: 'center', marginBottom: 8 },
});
