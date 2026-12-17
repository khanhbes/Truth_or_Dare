/**
 * Full-journey Monte Carlo simulator. It mirrors GameTable: the same selection options
 * (clothing preferences, account novelty, director), the clothing plan on the card clock (a Dare as
 * soon as a removal is due, a rest draw after each one), skip penalties (never before 20%), the "both outfits empty"
 * rule before the Position deck, event turns at 25/50/75%, the free lighter card, stars
 * spent in the Position deck and the three-card Have Sex choice.
 *
 * Usage:
 *   npx tsx scripts/simulate-journey.ts [--runs=600] [--config=default|staging] [--live=FILE]
 *     [--skip=0.08] [--penalty=0.5] [--posskip=0.05]
 *     [--events=0.85] [--match=0.45] [--lighter=0.5] [--spend=0.5]
 *     [--sessions=10 --couples=200 [--rotation=0]]   (multi-session novelty and Xoay vòng mode)
 *     [--style=classic|remix] [--partner-cards=0..3] [--rule-kept=0.7]
 *     [--length=standard|short] [--pace=slower|steady|hotter] [--keep-underwear] [--exclude=oral,blowjob,handjob,other]
 *     [--surprises=0] [--forfeit=0.3] [--surprise-cards=0] [--golden=0] [--replan=0] [--min-slack=3] [--surprise-rate=1]
 *     [--temper-pace=0]
 *
 * --length, --pace, --keep-underwear and --exclude are the couple's Setup choices and their answer at
 * the 50% check-in (the pace applies from there on).
 *
 * --live=FILE reads a saved copy of GET /api/catalog instead of the snapshot in data/catalog.
 * --events=0 --lighter=0 --spend=0 plays without event turns, lighter cards and Position purchases.
 *
 * --style=remix plays Biến tấu: the remix event plan (blindfold, dice, rule; Classic keeps the very same
 * random draws as before), and with --partner-cards=N each player writes N cards for the other.
 * Writing happens before the first draw and is reported apart (minutes.writing).
 * --sessions plays games in a row per couple with the play history (Xoay vòng); --rotation=0 turns it off
 * to compare.
 *
 * Quà & bất ngờ (utils/surprises.ts) is on unless --surprises=0: the temperament (and the Tim Hồng
 * speed it sets), surprise and golden cards, shifted event marks, gift boxes, the wheel, light forfeits
 * (--forfeit = how often a skip is paid with one), chains and bets. --surprise-cards=0, --golden=0,
 * --replan=0 and --temper-pace=0 leave out one part to see what it does. --min-slack=N and
 * --surprise-rate=K try another gate for surprise cards (N draws to spare in the clothing plan) and K
 * times their chance, without changing the game.
 *
 * Play style (all are assumptions): skip/posskip = cards refused; penalty = a refusal paid with a
 * garment; events = events accepted; match = an answer both picked; lighter = a refusal turned
 * into the free lighter card; spend = eagerness to buy in the Position deck.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { CardItem, ExcludablePositionFamily, GameLength, GamePace, OutfitState, PlayerIndex, PlayerRewardState } from '../src/types';
import { EXPANSION_CARDS, EXPANSION_CLOTHING_CARDS } from '../src/data/expansionCards';
import { INITIAL_CARDS } from '../src/data/cards';
import { createCardDirectorState, recordDirectedCard, recordDirectorStarsSpent } from '../src/utils/cardDirector';
import { migrateLegacyLuxuryConfig, parseStoredCards } from '../src/utils/cardSchema';
import { getRemovalTargetIndices, mergeEditedSystemCard, normalizeCardClothingEffect } from '../src/utils/cardSelection';
import { normalizeCardTimerSeconds, resolveCardTimerSeconds } from '../src/utils/cardTimer';
import { withoutCardFrames } from '../src/utils/cardFrames';
import {
  advanceClothingTurn,
  clothingEffectFamily,
  createClothingJourney,
  getActiveOpportunity,
  resolveClothingOpportunity,
} from '../src/utils/clothingJourney';
import {
  DEFAULT_LUXURY_PROGRESSION_CONFIG,
  DEFAULT_PROGRESSION_CONFIG,
  calculateCompletedCardIntimacy,
  calculateCompletedPositionLuxury,
  deriveDifficultyStars,
  getGainScale,
  getPaceBandShift,
  isPaceCheckDue,
  withoutExcludedPositionFamilies,
  getCardTurnAudience,
  getPositionFamilyOptions,
  hydrateLuxuryProgressionConfig,
  hydrateProgressionConfig,
  selectJourneyCard,
  selectJourneyPair,
  selectLighterJourneyCard,
  selectLuxuryPositionCard,
  selectPositionPair,
  selectSurpriseJourneyCard,
} from '../src/utils/progression';
import {
  consumeScheduledRemoval,
  createDynamicClothingSchedule,
  getActiveClothingRemovalTarget,
  getClothingPlanSlack,
  buildCardClock,
  injectClothingDirective,
  isClothingRestDraw,
  replanClothingSchedule,
  retimeClothingSchedule,
  shouldForceClothingDare,
  shouldInjectClothingDirective,
  updateDynamicClothingScheduler,
} from '../src/utils/dynamicClothingScheduler';
import {
  BLINDFOLD_STAR_REWARD,
  DICE_STAR_REWARD,
  DOUBLE_MULTIPLIER,
  MATCH_QUESTION_COUNT,
  MATCH_STAR_REWARD,
  RULE_STAR_REWARD,
  countRuleTurn,
  createGameEvents,
  endTableRule,
  finishEvent,
  getDueEvent,
  isRuleCheckDue,
  pickTableRule,
  rollEventDice,
  startTableRule,
} from '../src/utils/gameEvents';
import {
  PARTNER_CARD_LIMIT,
  createPartnerCards,
  addPartnerCard,
  finishWriting,
  markPartnerCardPlayed,
  pickDuePartnerCard,
  toPartnerCardItem,
  type PartnerCardHeat,
  type PartnerCardsState,
} from '../src/utils/partnerCards';
import { createPlayHistory, recordGamePlayed, type PlayHistory } from '../src/utils/playHistory';
import {
  GIFT_STARS,
  STREAK_STARS,
  SURPRISE_HEART_BONUS,
  SURPRISE_MIN_SLACK,
  createSurpriseState,
  endSurpriseTurn,
  finishGiftBox,
  passSurpriseTurn,
  finishWheel,
  getStandardGainScale,
  goldenExtraStars,
  isWheelDue,
  maySurpriseDraw,
  pickGift,
  recordSurpriseDraw,
  rollGoldenCard,
  rollSurpriseDraw,
  spinWheel,
  type BonusCardKind,
  type GameTemperament,
  type SurpriseState,
} from '../src/utils/surprises';
import {
  FINAL_FLIP_THREE_STAR_COST,
  FINAL_FLIP_TWO_STAR_COST,
  POSITION_FAMILY_STAR_COST,
  POSITION_PAIR_STAR_COST,
  POSITION_REROLL_STAR_COST,
  awardStars,
  createRewardStates,
  giftStarsTo,
  getSharedStarBalance,
  giftStars,
  spendSharedStars,
} from '../src/utils/rewards';
import {
  DEFAULT_OUTFITS,
  createOutfitState,
  getOutfitStage,
  getPresentGarmentSlots,
  getRemovableGarments,
  removeGarment,
  swapGarments,
} from '../src/utils/wardrobe';

const arg = (name: string, fallback: string) =>
  process.argv.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const runs = Number(arg('runs', '600'));
const configMode = arg('config', 'default');
const liveFile = arg('live', '');
const skipRate = Number(arg('skip', '0.08'));
const penaltyRate = Number(arg('penalty', '0.5'));
const positionSkipRate = Number(arg('posskip', '0.05'));
const eventRate = Number(arg('events', '0.85'));
const matchRate = Number(arg('match', '0.45'));
const lighterRate = Number(arg('lighter', '0.5'));
const spendRate = Number(arg('spend', '0.5'));
const sessions = Number(arg('sessions', '0'));
const couples = Number(arg('couples', '200'));
const gameLength: GameLength = arg('length', 'standard') === 'short' ? 'short' : 'standard';
const paceAnswer: GamePace = (['slower', 'steady', 'hotter'] as const).find((pace) => pace === arg('pace', 'steady')) ?? 'steady';
const keepUnderwear = process.argv.includes('--keep-underwear');
const excludedFamilies = arg('exclude', '').split(',').filter(Boolean) as ExcludablePositionFamily[];
const playStyle: 'classic' | 'remix' = arg('style', 'classic') === 'remix' ? 'remix' : 'classic';
const partnerCardsEach = playStyle === 'remix' ? Math.max(0, Math.min(PARTNER_CARD_LIMIT, Number(arg('partner-cards', '0')) || 0)) : 0;
const ruleKeptRate = Number(arg('rule-kept', '0.7'));
const rotationOn = arg('rotation', '1') !== '0';
/** Quà & bất ngờ (utils/surprises.ts): on unless --surprises=0. */
const surprisesOn = arg('surprises', '1') !== '0';
/** A skipped card: how often the couple spins a light forfeit instead of the other choices. */
const forfeitRate = Number(arg('forfeit', '0.3'));
/** Diagnosis: --temper-pace=0 keeps Tim Hồng at one speed whatever the temperament (the game scales it). */
const temperPaceOn = arg('temper-pace', '1') !== '0';
/** Diagnosis: --surprise-cards=0 or --golden=0 leave out the surprise or the golden cards. */
const surpriseCardsOn = arg('surprise-cards', '1') !== '0';
const goldenOn = arg('golden', '1') !== '0';
/** Diagnosis: --replan=0 keeps the first clothing plan after a surprise card. */
const replanOn = arg('replan', '1') !== '0';
/** Diagnosis: --min-slack=N lets a surprise card come only with N draws to spare (the game uses SURPRISE_MIN_SLACK). */
const minSlack = Number(arg('min-slack', String(SURPRISE_MIN_SLACK)));
/** Diagnosis: --surprise-rate=K multiplies the chance of a surprise card on a draw that may have one. */
const surpriseRate = Math.max(0.01, Number(arg('surprise-rate', '1')));

const root = path.resolve(import.meta.dirname, '..');
const readJson = (file: string) => JSON.parse(fs.readFileSync(file, 'utf8'));

const loadDeck = (): CardItem[] => {
  if (!liveFile) {
    const catalog = readJson(path.join(root, 'data/catalog/catalog.json'));
    return withoutCardFrames([...catalog.cards, ...EXPANSION_CLOTHING_CARDS]);
  }
  // The same merge as the app: built-in cards with the cloud's edits, plus the cloud's own cards.
  const live = readJson(path.resolve(liveFile));
  const edited = new Map(parseStoredCards(live.editedCards).map((card) => [card.id, card] as const));
  const deleted = new Set<string>(live.deletedSystemCardIds ?? []);
  return withoutCardFrames([
    ...[...INITIAL_CARDS, ...EXPANSION_CARDS]
      .filter((card) => !deleted.has(card.id))
      .map((card) => mergeEditedSystemCard(card, edited.get(card.id))),
    ...parseStoredCards(live.customCards),
  ]);
};
const cards: CardItem[] = [...withoutExcludedPositionFamilies(loadDeck().map((card) => normalizeCardClothingEffect(card)), excludedFamilies)];
const stored = liveFile ? readJson(path.resolve(liveFile)) : readJson(path.join(root, 'data/catalog/seed-bundle.json'));
const useStored = liveFile ? configMode !== 'default' || !process.argv.some((item) => item.startsWith('--config=')) : configMode === 'staging';
const progressionConfig = useStored ? hydrateProgressionConfig(stored.progressionConfig) : DEFAULT_PROGRESSION_CONFIG;
const luxuryConfig = useStored
  ? hydrateLuxuryProgressionConfig(migrateLegacyLuxuryConfig(stored.luxuryProgressionConfig))
  : DEFAULT_LUXURY_PROGRESSION_CONFIG;
const LEVELS: CardItem['level'][] = ['gentle', 'intimate', 'passionate'];

const random = Math.random;
const pick = <T,>(items: readonly T[]): T | null => (items.length ? items[Math.floor(random() * items.length)] : null);
const avg = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : NaN);
const pct = (values: number[], p: number) => {
  if (!values.length) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
};
const round = (value: number) => Math.round(value * 10) / 10;
const stat = (values: number[]) => ({ avg: round(avg(values)), p10: round(pct(values, 10)), p50: round(pct(values, 50)), p90: round(pct(values, 90)) });

// ---------------- Time model (seconds, assumptions) ----------------
const TRUTH_SECONDS = 90;
const DARE_OVERHEAD = 45;
const DARE_WITHOUT_TIMER = 45;
const REMOVAL_SECONDS = 25;
const SKIP_SECONDS = 30;
const PENALTY_SECONDS = 20;
const PASS_SECONDS = 20;
/** The pace check-in at 50% Tim Hồng. */
const PACE_SECONDS = 20;
const FINAL_SECONDS = 60;
const MATCH_SECONDS = 150;
const SWAP_SECONDS = 45;
const DOUBLE_SECONDS = 10;
const REFUSED_EVENT_SECONDS = 5;
const LIGHTER_SECONDS = 10;
const POSITION_OVERHEAD = 45;
/** Untimed Position card when the couple goes at its own pace. */
const POSITION_FREE_SECONDS = 150;
const PAIR_SECONDS = 30;
const FAMILY_SECONDS = 20;
const REROLL_SECONDS = 10;
const FLIP_SECONDS = 15;
/** Biến tấu (assumptions): the blindfold notice, and the card read aloud for the blindfolded player. */
const BLINDFOLD_SECONDS = 10;
const BLINDFOLD_READ_SECONDS = 15;
/** The dice: rolling and reading, plus the seconds it rolled. */
const DICE_OVERHEAD = 30;
/** A table rule: reading it out, and the "kept it?" question three turns later. */
const RULE_SECONDS = 15;
const RULE_CHECK_SECONDS = 10;
/** Writing one card for the partner, and handing the phone over. */
const WRITE_CARD_SECONDS = 45;
const HANDOVER_SECONDS = 15;
/** Quà & bất ngờ (assumptions): opening a gift box, the wheel, a light forfeit, a bet. */
const GIFT_SECONDS = 15;
const WHEEL_SECONDS = 30;
const FORFEIT_SECONDS = 20;
const BET_SECONDS = 5;

const standardSeconds = (card: CardItem, removal: boolean) =>
  (card.type === 'truth' ? TRUTH_SECONDS : DARE_OVERHEAD + (resolveCardTimerSeconds(card) ?? DARE_WITHOUT_TIMER))
  + (removal ? REMOVAL_SECONDS : 0);

interface SessionResult {
  standardDraws: number;
  standardCompleted: number;
  extensionDraws: number;
  firstRemovalAt: number | null;
  bothUnderwearAt: number | null;
  allRemovedByCards: boolean;
  removals: Record<'scheduled' | 'fixed' | 'penalty', number>;
  /** The Tim Hồng draws (1 = the first) on which at least one garment came off. */
  removalDraws: number[];
  /** What asked for each of those removals. */
  removalSources: Array<'scheduled' | 'fixed' | 'penalty'>;
  standardNew: number;
  repeats: number;
  starsByBand: number[][];
  truthByBand: number[][];
  performed: [number, number];
  starsEarned: [number, number];
  eventsOffered: number;
  eventsPlayed: number;
  eventStars: number;
  lighterUsed: number;
  positionStart: number;
  spent: Record<'pair' | 'family' | 'reroll' | 'flips', number>;
  starsLeft: number;
  positionDraws: number;
  positionNew: number;
  families: Record<string, number>;
  finalId: string | null;
  finalNew: boolean | null;
  reachedPosition: boolean;
  stuck: boolean;
  standardSeconds: number;
  /** Position deck: at the couple's own pace, and exactly by the suggested time. */
  positionSeconds: { free: number; hint: number };
  /** Tim Hồng when the couple answered the pace check-in. */
  paceCheckAt: number | null;
  /** Biến tấu. */
  remix: { blindfold: number; dice: number; rulesKept: number; rulesLost: number; partnerPlayed: number; partnerSkipped: number; stars: number };
  /** Written cards that never came, by heat and by the player they were written for. */
  partnerMissed: Record<string, number>;
  /** Before the first draw: writing the partner cards. */
  writingSeconds: number;
  /** Every deck card met in the game, for the play history. */
  cardIds: string[];
  /** Cards met in the game right before (Xoay vòng). */
  standardFromLastGame: number;
  positionFromLastGame: number;
  /** Quà & bất ngờ. */
  surprise: {
    temperament: GameTemperament | null;
    cards: number;
    /** Draws on which a surprise card was due by chance, found or not (no card fits: a plain draw). */
    rolls: number;
    /** Draws that could have been a surprise card (maySurpriseDraw). */
    eligible: number;
    /** Tim Hồng % at which each surprise card was drawn. */
    at: number[];
    golden: number;
    gifts: number;
    wheels: number;
    forfeits: number;
    bestStreak: number;
    stars: number;
  };
}

const HEATS: readonly PartnerCardHeat[] = ['gentle', 'intimate', 'passionate'];
/** Each player writes N cards for the other: heat and type picked at random (an assumption). */
const writePartnerCards = (count: number): PartnerCardsState => {
  let state = createPartnerCards();
  for (const writer of [0, 1] as const) {
    for (let index = 0; index < count; index += 1) {
      state = addPartnerCard(state, writer, { type: random() < 0.6 ? 'dare' : 'truth', heat: HEATS[Math.floor(random() * 3)], text: `Lá ${writer}-${index}` }, index);
    }
    state = finishWriting(state);
  }
  return state;
};

const simulateSession = (unlocked: Set<string>, history: PlayHistory | null = null): SessionResult => {
  let outfits: [OutfitState, OutfitState] = [
    createOutfitState(DEFAULT_OUTFITS[0], 0, { keepUnderwear }),
    createOutfitState(DEFAULT_OUTFITS[1], 1, { keepUnderwear }),
  ];
  let pace: GamePace | null = null;
  // With the surprises on, the temperament comes first: it sets how fast Tim Hồng fills, so the card
  // clock is built with it (as on the table). Off, the random draws are the same as before.
  let extras: SurpriseState | null = surprisesOn ? createSurpriseState(random) : null;
  /** Tim Hồng's scale for this game's length, pace and temperament (surprises.getStandardGainScale). */
  const standardScale = (): number => getStandardGainScale(gameLength, pace, extras, surprisesOn && temperPaceOn);
  let clock = buildCardClock(progressionConfig, standardScale());
  let scheduler = createDynamicClothingSchedule(outfits, random, clock);
  let journey = createClothingJourney();
  let director = createCardDirectorState([...unlocked]);
  let rewards: [PlayerRewardState, PlayerRewardState] = createRewardStates();
  // Classic keeps exactly the same random draws as before Biến tấu existed; with the surprises on,
  // each event comes at a Tim Hồng % drawn around its milestone.
  let events = playStyle === 'remix' ? createGameEvents(0, random, 'remix', surprisesOn) : createGameEvents(0, random, 'classic', surprisesOn);
  let partner: PartnerCardsState | null = partnerCardsEach > 0 ? writePartnerCards(partnerCardsEach) : null;
  const metIds = new Set<string>();
  const fromLastGame = (id: string) => history !== null && history.gamesPlayed > 0 && history.lastPlayed[id] === history.gamesPlayed;
  let used: string[] = [];
  let intimacy = 0;
  let actor: PlayerIndex = 0;
  let turnNumber = 1;
  const lighterUsed: [boolean, boolean] = [false, false];
  const seen = new Set<string>();
  const result: SessionResult = {
    standardDraws: 0, standardCompleted: 0, extensionDraws: 0, firstRemovalAt: null, bothUnderwearAt: null,
    allRemovedByCards: false, removals: { scheduled: 0, fixed: 0, penalty: 0 }, removalDraws: [], removalSources: [], standardNew: 0, repeats: 0,
    starsByBand: Array.from({ length: 6 }, () => [0, 0, 0, 0, 0]),
    truthByBand: Array.from({ length: 6 }, () => [0, 0]),
    performed: [0, 0], starsEarned: [0, 0], eventsOffered: 0, eventsPlayed: 0, eventStars: 0, lighterUsed: 0,
    positionStart: 0, spent: { pair: 0, family: 0, reroll: 0, flips: 0 }, starsLeft: 0,
    positionDraws: 0, positionNew: 0, families: {}, finalId: null, finalNew: null, reachedPosition: false, stuck: false,
    standardSeconds: 0, positionSeconds: { free: 0, hint: 0 }, paceCheckAt: null,
    remix: { blindfold: 0, dice: 0, rulesKept: 0, rulesLost: 0, partnerPlayed: 0, partnerSkipped: 0, stars: 0 },
    writingSeconds: partnerCardsEach > 0 ? 2 * (partnerCardsEach * WRITE_CARD_SECONDS + HANDOVER_SECONDS) : 0,
    cardIds: [], standardFromLastGame: 0, positionFromLastGame: 0, partnerMissed: {},
    surprise: { temperament: extras?.temperament ?? null, cards: 0, rolls: 0, eligible: 0, at: [], golden: 0, gifts: 0, wheels: 0, forfeits: 0, bestStreak: 0, stars: 0 },
  };
  /** A gift box or a wheel gift: stars count, tokens are left to the couple (they only save stars). */
  const takeGift = (stars: number, player: PlayerIndex) => {
    if (stars <= 0) return;
    rewards = giftStarsTo(rewards, player, stars);
    result.surprise.stars += stars;
  };
  /** A turn ended in either deck: the chain grows or breaks, and a gift box may come next. */
  const endExtras = (completed: boolean, player: PlayerIndex) => {
    if (!extras) return;
    const end = endSurpriseTurn(extras, completed, random);
    extras = end.state;
    result.surprise.bestStreak = Math.max(result.surprise.bestStreak, extras.bestStreak);
    if (end.streakReward === 'stars') {
      rewards = giftStars(rewards, STREAK_STARS);
      result.surprise.stars += STREAK_STARS * 2;
    }
    void player;
  };
  /** Before a draw: a waiting gift box is opened, the wheel spun once it is due. */
  const openExtras = (phase: 'standard' | 'position', addSeconds: (seconds: number) => void) => {
    if (!extras) return;
    if (extras.giftDue) {
      const gift = pickGift(phase, random, { lighterUsed: lighterUsed[actor] });
      if (gift === 'stars') takeGift(GIFT_STARS, actor);
      if (gift === 'lighter') lighterUsed[actor] = false;
      extras = finishGiftBox(extras);
      result.surprise.gifts += 1;
      addSeconds(GIFT_SECONDS);
    }
    if (phase === 'standard' && isWheelDue(extras, intimacy)) {
      const spin = spinWheel(actor, random);
      if (spin.slice.kind === 'gift' && spin.slice.gift === 'stars') takeGift(GIFT_STARS, spin.player);
      extras = finishWheel(extras);
      result.surprise.wheels += 1;
      addSeconds(WHEEL_SECONDS);
    }
  };
  const markRemoval = (source: keyof SessionResult['removals']) => {
    result.removals[source] += 1;
    // One entry per draw: a card that takes a garment from both counts once.
    if (result.removalDraws.at(-1) !== result.standardDraws) {
      result.removalDraws.push(result.standardDraws);
      result.removalSources.push(source);
    }
    if (result.firstRemovalAt === null) result.firstRemovalAt = intimacy;
    if (result.bothUnderwearAt === null && outfits.every((outfit) => getOutfitStage(outfit) !== 'dressed')) {
      result.bothUnderwearAt = intimacy;
    }
  };
  const removeOne = (target: PlayerIndex, source: keyof SessionResult['removals']) => {
    const slot = pick(getRemovableGarments(outfits[target]));
    if (!slot) return false;
    outfits[target] = removeGarment(outfits[target], slot);
    markRemoval(source);
    return true;
  };
  const advance = () => {
    journey = advanceClothingTurn(journey);
    actor = actor === 0 ? 1 : 0;
    turnNumber += 1;
  };
  const bothEmpty = () => outfits.every((outfit) => getOutfitStage(outfit) === 'empty');
  /** A standard turn ends (done, skipped or passed): a table rule counts down, the blindfold is over. */
  const endStandardTurn = () => {
    if (events.activeRule || events.blindfoldNext) events = { ...countRuleTurn(events), blindfoldNext: false };
    advance();
  };

  // ---------------- Standard (Tim Hồng) ----------------
  for (let turn = 0; turn < 400; turn += 1) {
    let due = getActiveClothingRemovalTarget(scheduler, intimacy, outfits, clock, turnNumber);
    const opportunity = getActiveOpportunity(journey, intimacy);
    let options = {
      cards, actorIndex: actor, outfits, usedCardIds: used, levels: LEVELS, intimacyPercent: intimacy,
      config: progressionConfig, difficultyBoost: false, accountUnlockedCardIds: unlocked,
      preferredClothingFamily: opportunity?.eventType === 'catch_up' ? 'opponent' as const : opportunity?.eventType ?? null,
      clothingHistory: journey.history, firstRemoval: journey.firstRemoval, directorState: director,
      bandShift: getPaceBandShift(pace), playHistory: history,
      clothingRest: isClothingRestDraw(scheduler, intimacy, outfits, clock, turnNumber),
    };
    // "Giữ được luật chứ?" comes before the next draw.
    if (isRuleCheckDue(events)) {
      const kept = random() < ruleKeptRate;
      events = endTableRule(events);
      result.standardSeconds += RULE_CHECK_SECONDS;
      if (kept) {
        rewards = giftStars(rewards, RULE_STAR_REWARD);
        result.remix.rulesKept += 1;
        result.remix.stars += RULE_STAR_REWARD * 2;
      } else result.remix.rulesLost += 1;
    }
    let force = shouldForceClothingDare(due);

    // An event comes before the draw that follows its milestone.
    const event = eventRate > 0 ? getDueEvent(events, intimacy) : null;
    let drawn: { card: CardItem; used: string[] } | null = null;
    if (event) {
      result.eventsOffered += 1;
      events = finishEvent(events, event);
      if (random() >= eventRate) result.standardSeconds += REFUSED_EVENT_SECONDS;
      else {
        result.eventsPlayed += 1;
        if (event.kind === 'match') {
          const matches = Array.from({ length: MATCH_QUESTION_COUNT }, () => random() < matchRate).filter(Boolean).length;
          rewards = giftStars(rewards, matches * MATCH_STAR_REWARD);
          result.eventStars += matches * MATCH_STAR_REWARD * 2;
          result.standardSeconds += MATCH_SECONDS;
        } else if (event.kind === 'double') {
          events = { ...events, doubleNext: true };
          result.standardSeconds += DOUBLE_SECONDS;
        } else if (event.kind === 'blindfold') {
          events = { ...events, blindfoldNext: true };
          result.remix.blindfold += 1;
          result.standardSeconds += BLINDFOLD_SECONDS;
        } else if (event.kind === 'dice') {
          const roll = rollEventDice(event.milestone, random);
          rewards = giftStarsTo(rewards, actor, DICE_STAR_REWARD);
          result.remix.dice += 1;
          result.remix.stars += DICE_STAR_REWARD;
          result.standardSeconds += DICE_OVERHEAD + roll.seconds;
        } else if (event.kind === 'rule') {
          events = startTableRule(events, pickTableRule(event.milestone, events.askedIds, random));
          result.standardSeconds += RULE_SECONDS;
        } else {
          const pair = (force ? selectJourneyPair({ ...options, preferredType: 'dare' }) : null)
            ?? selectJourneyPair({ ...options, preferredType: null });
          drawn = pair ? pick(pair.options) : null;
          result.standardSeconds += SWAP_SECONDS;
        }
      }
    }

    // The check-in, once: past half way, after that milestone's event turn, before the next draw.
    if (!drawn && isPaceCheckDue(pace, intimacy, eventRate > 0 && getDueEvent(events, intimacy) !== null)) {
      pace = paceAnswer;
      result.paceCheckAt = intimacy;
      result.standardSeconds += PACE_SECONDS;
      const nextClock = buildCardClock(progressionConfig, standardScale(), getPaceBandShift(pace));
      scheduler = retimeClothingSchedule(scheduler, intimacy, clock, nextClock, turnNumber);
      clock = nextClock;
      options = { ...options, bandShift: getPaceBandShift(pace) };
      due = getActiveClothingRemovalTarget(scheduler, intimacy, outfits, clock, turnNumber);
      force = shouldForceClothingDare(due);
    }
    // Quà & bất ngờ: a waiting gift box, then the wheel once it is due.
    if (!drawn) openExtras('standard', (seconds) => { result.standardSeconds += seconds; });
    // Biến tấu: a card the partner wrote may take this draw.
    let written = false;
    if (!drawn && partner) {
      const due = pickDuePartnerCard(partner, { recipient: actor, intimacyPercent: intimacy, clothingDue: getActiveClothingRemovalTarget(scheduler, intimacy, outfits, clock, turnNumber) !== null, random });
      if (due) {
        partner = markPartnerCardPlayed(partner, due.id);
        drawn = { card: toPartnerCardItem(due), used };
        written = true;
      }
    }
    // Lá bất ngờ: one star over the cap, a card that takes nothing off; then maybe a golden card.
    let bonus: BonusCardKind | null = null;
    const surpriseContext = {
      intimacyPercent: intimacy,
      clothingDue: due !== null,
      // --min-slack=N tries another gate: the game's gate is slack >= SURPRISE_MIN_SLACK.
      clothingSlack: getClothingPlanSlack(scheduler, intimacy, clock) - (minSlack - SURPRISE_MIN_SLACK),
      boostPending: false,
    };
    if (!drawn && extras && surpriseCardsOn && maySurpriseDraw(extras, surpriseContext)) result.surprise.eligible += 1;
    // --surprise-rate=K tries K times the temperament's chance (a smaller roll is the same as a larger chance).
    if (!drawn && extras && surpriseCardsOn && rollSurpriseDraw(extras, surpriseContext, () => random() / surpriseRate)) {
      result.surprise.rolls += 1;
      const surprise = selectSurpriseJourneyCard({ ...options, preferredType: null });
      if (surprise?.card) {
        drawn = { card: surprise.card, used: surprise.nextUsedCardIds };
        bonus = 'surprise';
        result.surprise.cards += 1;
        result.surprise.at.push(intimacy);
      }
    }
    if (!drawn) {
      let selection = force ? selectJourneyCard({ ...options, preferredType: 'dare' }) : null;
      if (!selection?.card) selection = selectJourneyCard({ ...options, preferredType: null });
      if (!selection.card) { result.stuck = true; return result; }
      drawn = { card: selection.card, used: selection.nextUsedCardIds };
      if (extras && goldenOn && rollGoldenCard(extras, selection.card, random)) bonus = 'golden';
    }
    let card = drawn.card;
    used = drawn.used;
    if (extras) extras = recordSurpriseDraw(extras, card, bonus);
    if (!written) {
      if (!unlocked.has(card.id)) result.standardNew += 1;
      if (seen.has(card.id)) result.repeats += 1;
      if (fromLastGame(card.id)) result.standardFromLastGame += 1;
      seen.add(card.id);
      metIds.add(card.id);
    }
    let trigger = null as typeof due;
    if (due && shouldInjectClothingDirective(card)) {
      trigger = due;
      card = injectClothingDirective(card, actor, due.targetIndex);
    }
    director = recordDirectedCard(director, card);
    result.standardDraws += 1;
    if (intimacy >= 100) result.extensionDraws += 1;
    const band = Math.min(5, Math.floor(intimacy / 20));
    result.starsByBand[band][deriveDifficultyStars(card) - 1] += 1;
    result.truthByBand[band][card.type === 'truth' ? 0 : 1] += 1;

    if (card.gameplayEffect?.kind === 'pass_turn') {
      unlocked.add(card.id);
      result.standardSeconds += PASS_SECONDS;
      // A turn for the gift boxes; the chain stays as it is (surprises.passSurpriseTurn).
      if (extras) extras = passSurpriseTurn(extras);
      endStandardTurn();
      continue;
    }

    let refused = random() < skipRate;
    if (written) {
      // Never a penalty, no lighter card, never in the collection.
      if (refused) {
        result.remix.partnerSkipped += 1;
        result.standardSeconds += SKIP_SECONDS;
        if (trigger) scheduler = updateDynamicClothingScheduler(scheduler, trigger.itemId, trigger.targetIndex, 'skipped', intimacy, turnNumber, clock);
        endExtras(false, actor);
        if (intimacy >= 100 && bothEmpty()) break;
        endStandardTurn();
        continue;
      }
      result.remix.partnerPlayed += 1;
    }
    if (!written && refused && deriveDifficultyStars(card) >= 2 && !lighterUsed[actor] && random() < lighterRate) {
      const lighter = selectLighterJourneyCard({ ...options, usedCardIds: used, directorState: director, preferredType: null }, card);
      if (lighter.card) {
        lighterUsed[actor] = true;
        result.lighterUsed += 1;
        result.standardSeconds += LIGHTER_SECONDS;
        if (trigger) {
          scheduler = updateDynamicClothingScheduler(scheduler, trigger.itemId, trigger.targetIndex, 'skipped', intimacy, turnNumber, clock);
          trigger = null;
        }
        const active = getActiveOpportunity(journey, intimacy);
        if (active) journey = resolveClothingOpportunity(journey, active.index, 'rerolled');
        card = lighter.card;
        used = lighter.nextUsedCardIds;
        director = recordDirectedCard(director, card);
        metIds.add(card.id);
        refused = random() < skipRate;
        if (card.gameplayEffect?.kind === 'pass_turn') {
          unlocked.add(card.id);
          result.standardSeconds += PASS_SECONDS;
          if (extras) extras = passSurpriseTurn(extras);
          endStandardTurn();
          continue;
        }
      }
    }

    if (!refused) {
      let includeBonus = false;
      let removalTarget: PlayerIndex | undefined;
      if (card.clothingEffect?.kind === 'swap_garments') {
        const first = pick(getRemovableGarments(outfits[0]));
        const second = pick(getRemovableGarments(outfits[1]));
        const swapped = first && second ? swapGarments(outfits, first, second) : null;
        if (swapped) { outfits = swapped.outfits; includeBonus = true; }
      } else if (card.clothingEffect?.kind === 'remove_garment') {
        const targets = getRemovalTargetIndices(card, actor);
        if (targets.length === 2) {
          removeOne(0, 'fixed');
          removeOne(1, 'fixed');
          scheduler = consumeScheduledRemoval(consumeScheduledRemoval(scheduler, 0, turnNumber), 1, turnNumber);
          includeBonus = true;
        } else if (targets.length === 1 && getRemovableGarments(outfits[targets[0]]).length > 0) {
          removeOne(targets[0], trigger ? 'scheduled' : 'fixed');
          removalTarget = targets[0];
          includeBonus = true;
          if (!trigger) scheduler = consumeScheduledRemoval(scheduler, targets[0], turnNumber);
        }
      }
      const multiplier = events.doubleNext ? DOUBLE_MULTIPLIER : 1;
      if (events.doubleNext) events = { ...events, doubleNext: false };
      const scale = standardScale();
      const plain = calculateCompletedCardIntimacy(intimacy, card, progressionConfig, includeBonus, multiplier, scale);
      // Lá bất ngờ adds its bonus on top; a golden card pays its stars twice.
      const gain = bonus === 'surprise'
        ? { ...plain, nextPercent: Math.min(100, plain.nextPercent + Math.round(SURPRISE_HEART_BONUS * scale)) }
        : plain;
      if (bonus === 'golden') {
        const goldenStars = goldenExtraStars(deriveDifficultyStars(card));
        rewards = giftStarsTo(rewards, actor, goldenStars);
        result.surprise.golden += 1;
        result.surprise.stars += goldenStars;
      }
      // Đặt cược on some timed Dares: a few seconds, stars only change hands.
      if (extras && card.type === 'dare' && resolveCardTimerSeconds(card) && random() < 0.3) result.standardSeconds += BET_SECONDS;
      if (!written) unlocked.add(card.id);
      if (events.blindfoldNext) {
        rewards = giftStarsTo(rewards, actor, BLINDFOLD_STAR_REWARD);
        result.remix.stars += BLINDFOLD_STAR_REWARD;
        result.standardSeconds += BLINDFOLD_READ_SECONDS;
      }
      result.standardCompleted += 1;
      result.performed[actor] += 1;
      result.starsEarned[actor] += deriveDifficultyStars(card);
      rewards = awardStars(rewards, actor, deriveDifficultyStars(card));
      const family = clothingEffectFamily(card.clothingEffect);
      if (family) {
        const active = getActiveOpportunity(journey, intimacy);
        journey = active
          ? resolveClothingOpportunity(journey, active.index, 'completed', family, removalTarget)
          : { ...journey, history: [...journey.history, family], pityCounter: 0, turnsSinceClothing: 0 };
      }
      if (trigger) scheduler = updateDynamicClothingScheduler(scheduler, trigger.itemId, trigger.targetIndex, 'completed', gain.nextPercent, turnNumber);
      intimacy = gain.nextPercent;
      // Tim Hồng ran ahead of the card clock: the removals to come are spread again on what is left.
      if (bonus === 'surprise' && replanOn) scheduler = replanClothingSchedule(scheduler, intimacy, clock, turnNumber, random);
      result.standardSeconds += standardSeconds(card, includeBonus);
      endExtras(true, actor);
      if (intimacy >= 100 && bothEmpty()) break;
      endStandardTurn();
    } else {
      result.standardSeconds += SKIP_SECONDS;
      // Quà & bất ngờ: now and then the couple spins a light forfeit instead of the other choices.
      const forfeit = extras !== null && random() < forfeitRate;
      if (forfeit) {
        result.surprise.forfeits += 1;
        result.standardSeconds += FORFEIT_SECONDS;
      } else if (intimacy >= 20 && getRemovableGarments(outfits[actor]).length > 0 && random() < penaltyRate) {
        removeOne(actor, 'penalty');
        scheduler = consumeScheduledRemoval(scheduler, actor, turnNumber);
        result.standardSeconds += PENALTY_SECONDS;
      }
      endExtras(false, actor);
      const active = getActiveOpportunity(journey, intimacy);
      journey = active ? resolveClothingOpportunity(journey, active.index, 'skipped') : { ...journey, pityCounter: Math.min(5, journey.pityCounter + 1) };
      if (trigger) scheduler = updateDynamicClothingScheduler(scheduler, trigger.itemId, trigger.targetIndex, 'skipped', intimacy, turnNumber, clock);
      if (intimacy >= 100 && bothEmpty()) break;
      endStandardTurn();
    }
  }
  for (const card of partner?.cards ?? []) {
    if (card.played) continue;
    const key = `${card.heat}:${card.type}:for${card.recipient}`;
    result.partnerMissed[key] = (result.partnerMissed[key] ?? 0) + 1;
  }
  if (!(intimacy >= 100 && bothEmpty())) { result.stuck = true; return result; }
  result.allRemovedByCards = getPresentGarmentSlots(outfits[0]).length + getPresentGarmentSlots(outfits[1]).length === 0;
  result.reachedPosition = true;
  // The turn passes on when the couple agrees to the Position deck.
  advance();
  result.positionStart = getSharedStarBalance(rewards);

  // ---------------- Position (Luxury) ----------------
  let luxury = 0;
  let positionUsed: string[] = [];
  const addPositionSeconds = (seconds: number) => {
    result.positionSeconds.free += seconds;
    result.positionSeconds.hint += seconds;
  };
  const buy = (kind: keyof SessionResult['spent'], cost: number, seconds: number): boolean => {
    const spend = spendSharedStars(rewards, actor, cost);
    if (!spend) return false;
    rewards = spend.rewards;
    director = recordDirectorStarsSpent(director, cost);
    result.spent[kind] += 1;
    addPositionSeconds(seconds);
    return true;
  };
  for (let turn = 0; turn < 200; turn += 1) {
    const options = {
      cards, actorIndex: actor, outfits, usedCardIds: positionUsed, luxuryPercent: luxury,
      config: luxuryConfig, accountUnlockedCardIds: unlocked, playHistory: history,
    };
    openExtras('position', addPositionSeconds);
    let drawn: { card: CardItem; used: string[] } | null = null;
    if (luxury < 100 && random() < 0.4 * spendRate && getSharedStarBalance(rewards) >= POSITION_PAIR_STAR_COST) {
      const pair = selectPositionPair(options);
      if (pair && buy('pair', POSITION_PAIR_STAR_COST, PAIR_SECONDS)) drawn = pick(pair.options);
    } else if (luxury < 100 && random() < 0.3 * spendRate && getSharedStarBalance(rewards) >= POSITION_FAMILY_STAR_COST) {
      const groups = getPositionFamilyOptions(options).filter((group) =>
        selectLuxuryPositionCard({ ...options, familyKey: group.key, skipFinal: true }).card !== null);
      const group = groups.length >= 2 ? pick(groups) : null;
      const chosen = group ? selectLuxuryPositionCard({ ...options, familyKey: group.key, skipFinal: true }) : null;
      if (chosen?.card && buy('family', POSITION_FAMILY_STAR_COST, FAMILY_SECONDS)) {
        drawn = { card: chosen.card, used: chosen.nextUsedCardIds };
      }
    }
    if (!drawn) {
      const selection = selectLuxuryPositionCard(options);
      if (selection.finalCandidates?.length) {
        if (random() < spendRate && selection.finalCandidates.length > 1) {
          if (getSharedStarBalance(rewards) >= FINAL_FLIP_THREE_STAR_COST) buy('flips', FINAL_FLIP_THREE_STAR_COST, FLIP_SECONDS);
          else buy('flips', FINAL_FLIP_TWO_STAR_COST, FLIP_SECONDS);
        }
        const chosen = pick(selection.finalCandidates)!;
        metIds.add(chosen.id);
        result.finalId = chosen.id;
        result.finalNew = !unlocked.has(chosen.id);
        unlocked.add(chosen.id);
        addPositionSeconds(FINAL_SECONDS);
        break;
      }
      if (!selection.card) { advance(); continue; }
      drawn = { card: selection.card, used: selection.nextUsedCardIds };
    }
    positionUsed = drawn.used;
    let card = drawn.card;
    if (random() < 0.12 * spendRate && getSharedStarBalance(rewards) >= POSITION_REROLL_STAR_COST) {
      const other = selectLuxuryPositionCard({ ...options, usedCardIds: positionUsed, excludedCardIds: [card.id], skipFinal: true });
      if (other.card && buy('reroll', POSITION_REROLL_STAR_COST, REROLL_SECONDS)) {
        card = other.card;
        positionUsed = other.nextUsedCardIds;
      }
    }
    result.positionDraws += 1;
    if (!unlocked.has(card.id)) result.positionNew += 1;
    if (fromLastGame(card.id)) result.positionFromLastGame += 1;
    metIds.add(card.id);
    const family = `${card.position?.family}:${card.position?.turnAudience ?? card.position?.recipient ?? getCardTurnAudience(card)}`;
    result.families[family] = (result.families[family] ?? 0) + 1;
    if (random() < positionSkipRate) {
      addPositionSeconds(SKIP_SECONDS);
      endExtras(false, actor);
      advance();
      continue;
    }
    unlocked.add(card.id);
    endExtras(true, actor);
    luxury = calculateCompletedPositionLuxury(luxury, card, luxuryConfig, getGainScale(gameLength, pace, 'position')).nextPercent;
    result.positionSeconds.free += POSITION_OVERHEAD + (normalizeCardTimerSeconds(card.timerSeconds) ?? POSITION_FREE_SECONDS);
    result.positionSeconds.hint += POSITION_OVERHEAD + (resolveCardTimerSeconds(card) ?? POSITION_FREE_SECONDS);
    advance();
  }
  result.starsLeft = getSharedStarBalance(rewards);
  result.cardIds = [...metIds];
  return result;
};

if (sessions > 0) {
  const rows = Array.from({ length: sessions }, () => ({
    standardNew: [] as number[], positionNew: [] as number[], finalNew: [] as number[],
    standardLast: [] as number[], positionLast: [] as number[], finalLast: [] as number[],
  }));
  for (let couple = 0; couple < couples; couple += 1) {
    const unlocked = new Set<string>();
    let history: PlayHistory = createPlayHistory();
    for (let session = 0; session < sessions; session += 1) {
      const before = history;
      const outcome = simulateSession(unlocked, rotationOn ? history : null);
      // Measured the same way with rotation off: was the card met in the game right before?
      const lastGame = (id: string | null) => id !== null && before.gamesPlayed > 0 && before.lastPlayed[id] === before.gamesPlayed;
      history = recordGamePlayed(history, outcome.cardIds);
      rows[session].standardNew.push(outcome.standardNew / Math.max(1, outcome.standardDraws));
      if (outcome.reachedPosition) rows[session].positionNew.push(outcome.positionNew / Math.max(1, outcome.positionDraws));
      if (outcome.finalNew !== null) rows[session].finalNew.push(outcome.finalNew ? 1 : 0);
      if (session > 0) {
        const met = outcome.cardIds;
        const standardIds = met.filter((id) => cards.find((card) => card.id === id)?.deck !== 'position');
        const positionIds = met.filter((id) => { const card = cards.find((item) => item.id === id); return card?.deck === 'position' && card.position?.family !== 'have_sex'; });
        rows[session].standardLast.push(standardIds.filter(lastGame).length / Math.max(1, standardIds.length));
        if (outcome.reachedPosition) rows[session].positionLast.push(positionIds.filter(lastGame).length / Math.max(1, positionIds.length));
        if (outcome.finalId !== null) rows[session].finalLast.push(lastGame(outcome.finalId) ? 1 : 0);
      }
    }
  }
  console.log(JSON.stringify({
    deck: liveFile || 'data/catalog', couples, sessions, rotation: rotationOn, style: playStyle,
    newCardShareBySession: rows.map((row, index) => ({
      session: index + 1,
      standard: `${round(avg(row.standardNew) * 100)}%`,
      position: `${round(avg(row.positionNew) * 100)}%`,
      haveSex: `${round(avg(row.finalNew) * 100)}%`,
    })),
    /** Share of the cards met that were also met in the game right before. */
    fromLastGameBySession: rows.slice(1).map((row, index) => ({
      session: index + 2,
      standard: `${round(avg(row.standardLast) * 100)}%`,
      position: `${round(avg(row.positionLast) * 100)}%`,
      haveSex: `${round(avg(row.finalLast) * 100)}%`,
    })),
  }, null, 2));
} else {
  /**
   * When the garments come off along the Tim Hồng draws (GAMEPLAY_VA_LOGIC.md, the card clock):
   * the share of removal draws in each fifth of a game's draws, the draw of the first one, back-to-back
   * removal draws, the gaps between them and the share in a game's last three draws.
   */
  const removalTimeline = (games: SessionResult[]) => {
    const fifths = [0, 0, 0, 0, 0];
    let total = 0;
    let lastThree = 0;
    const gaps: number[] = [];
    const longestRuns: number[] = [];
    const backToBackBy: Record<string, number> = {};
    let backToBackFromCards = 0;
    for (const game of games) {
      let run = 0;
      let longest = 0;
      let fromCards = false;
      game.removalDraws.forEach((draw, index) => {
        fifths[Math.min(4, Math.floor(((draw - 1) / Math.max(1, game.standardDraws)) * 5))] += 1;
        total += 1;
        if (draw > game.standardDraws - 3) lastThree += 1;
        const previous = game.removalDraws[index - 1];
        if (previous !== undefined) gaps.push(draw - previous - 1);
        if (previous !== undefined && draw === previous + 1) {
          const key = `${game.removalSources[index - 1]} > ${game.removalSources[index]}`;
          backToBackBy[key] = (backToBackBy[key] ?? 0) + 1;
          if (game.removalSources[index - 1] !== 'penalty' && game.removalSources[index] !== 'penalty') fromCards = true;
        }
        run = previous !== undefined && draw === previous + 1 ? run + 1 : 1;
        longest = Math.max(longest, run);
      });
      longestRuns.push(longest);
      if (fromCards) backToBackFromCards += 1;
    }
    const share = (value: number) => `${round((value / Math.max(1, total)) * 100)}%`;
    return {
      byFifthOfDraws: fifths.map(share),
      firstRemovalDraw: stat(games.map((game) => game.removalDraws[0]).filter((draw): draw is number => draw !== undefined)),
      /** Games whose first garment came off on the 4th or 5th card (FIRST_REMOVAL_CARDS). */
      firstOnCard4or5: `${round((games.filter((game) => game.removalDraws[0] === 4 || game.removalDraws[0] === 5).length / Math.max(1, games.length)) * 100)}%`,
      /** Draws without a removal between two removal draws. */
      gap: stat(gaps),
      longestRun: stat(longestRuns),
      backToBackGames: `${round((longestRuns.filter((value) => value >= 2).length / Math.max(1, games.length)) * 100)}%`,
      /** Games with two removals in a row that the cards asked for, a skip penalty (the couple's own choice) left out. */
      backToBackFromCards: `${round((backToBackFromCards / Math.max(1, games.length)) * 100)}%`,
      inLastThreeDraws: share(lastThree),
      /** Back-to-back removal draws per game, by what asked for each of the two. */
      backToBackBy: Object.fromEntries(Object.entries(backToBackBy).sort().map(([key, value]) => [key, round(value / Math.max(1, games.length))])),
    };
  };
  const outcomes = Array.from({ length: runs }, () => simulateSession(new Set<string>()));
  const reached = outcomes.filter((outcome) => outcome.reachedPosition);
  const sum = (key: 'starsByBand' | 'truthByBand') => outcomes.reduce(
    (acc, outcome) => acc.map((row, band) => row.map((value, index) => value + outcome[key][band][index])),
    outcomes[0][key].map((row) => row.map(() => 0)),
  );
  const labels = ['0-19', '20-39', '40-59', '60-79', '80-99', '100'];
  const families: Record<string, number> = {};
  reached.forEach((outcome) => Object.entries(outcome.families).forEach(([key, value]) => { families[key] = (families[key] ?? 0) + value; }));
  const familyTotal = Object.values(families).reduce((a, b) => a + b, 0) || 1;
  const minutes = (seconds: (outcome: SessionResult) => number) => stat(reached.map((outcome) => seconds(outcome) / 60));
  const mean = (value: (outcome: SessionResult) => number) => round(avg(reached.map(value)));
  console.log(JSON.stringify({
    runs, deck: liveFile || 'data/catalog', cards: cards.length, config: useStored ? 'stored' : 'default',
    couple: { length: gameLength, pace: paceAnswer, keepUnderwear, excluded: excludedFamilies, style: playStyle, partnerCardsEach },
    playStyle: { skipRate, penaltyRate, positionSkipRate, eventRate, matchRate, lighterRate, spendRate },
    reachedPosition: `${round((reached.length / runs) * 100)}%`,
    minutes: {
      ownPace: minutes((outcome) => outcome.standardSeconds + outcome.positionSeconds.free),
      byTheHint: minutes((outcome) => outcome.standardSeconds + outcome.positionSeconds.hint),
      standard: minutes((outcome) => outcome.standardSeconds),
      positionOwnPace: minutes((outcome) => outcome.positionSeconds.free),
      positionByTheHint: minutes((outcome) => outcome.positionSeconds.hint),
      /** Before the first draw (Biến tấu, partner cards); not in ownPace or byTheHint. */
      writing: round(avg(outcomes.map((outcome) => outcome.writingSeconds)) / 60),
    },
    standard: {
      draws: stat(outcomes.map((outcome) => outcome.standardDraws)),
      completed: stat(outcomes.map((outcome) => outcome.standardCompleted)),
      extensionDrawsAt100: stat(outcomes.map((outcome) => outcome.extensionDraws)),
      /** Every garment in play came off by card before Tim Hồng reached 100%. */
      emptyBy100: `${round((reached.filter((outcome) => outcome.extensionDraws === 0).length / Math.max(1, reached.length)) * 100)}%`,
      paceCheckAt: stat(outcomes.map((outcome) => outcome.paceCheckAt).filter((value): value is number => value !== null)),
      repeatedCards: mean((outcome) => outcome.repeats),
      firstRemovalAt: stat(outcomes.map((outcome) => outcome.firstRemovalAt).filter((value): value is number => value !== null)),
      bothUnderwearAt: stat(outcomes.map((outcome) => outcome.bothUnderwearAt).filter((value): value is number => value !== null)),
      removalsPerSession: Object.fromEntries((['scheduled', 'fixed', 'penalty'] as const).map((key) => [key, round(avg(outcomes.map((outcome) => outcome.removals[key])))])),
      removalTimeline: removalTimeline(reached),
      performedByPlayer: [mean((outcome) => outcome.performed[0]), mean((outcome) => outcome.performed[1])],
      starsByBand: sum('starsByBand').map((row, band) => {
        const total = row.reduce((a, b) => a + b, 0) || 1;
        return `${labels[band]}% (n=${total}): ${row.map((value, star) => `${star + 1}★ ${Math.round((value / total) * 100)}%`).join(' ')}`;
      }),
      truthShareByBand: sum('truthByBand').map((row, band) => `${labels[band]}%: truth ${Math.round((row[0] / ((row[0] + row[1]) || 1)) * 100)}%`),
    },
    eventTurns: {
      offered: mean((outcome) => outcome.eventsOffered),
      played: mean((outcome) => outcome.eventsPlayed),
      lighterCardsUsed: mean((outcome) => outcome.lighterUsed),
    },
    ...(surprisesOn ? {
      /** Quà & bất ngờ, per game: how often each thing came, and the game length by temperament. */
      surprises: {
        surpriseCards: mean((outcome) => outcome.surprise.cards),
        surpriseRolls: mean((outcome) => outcome.surprise.rolls),
        surpriseEligibleDraws: mean((outcome) => outcome.surprise.eligible),
        gamesWithSurpriseCard: `${round((reached.filter((outcome) => outcome.surprise.cards > 0).length / Math.max(1, reached.length)) * 100)}%`,
        surpriseAt: stat(reached.flatMap((outcome) => outcome.surprise.at)),
        goldenCards: mean((outcome) => outcome.surprise.golden),
        giftBoxes: mean((outcome) => outcome.surprise.gifts),
        wheels: mean((outcome) => outcome.surprise.wheels),
        forfeits: mean((outcome) => outcome.surprise.forfeits),
        bestStreak: stat(reached.map((outcome) => outcome.surprise.bestStreak)),
        stars: mean((outcome) => outcome.surprise.stars),
        minutesByTemperament: Object.fromEntries((['calm', 'normal', 'fiery'] as const).map((temperament) => {
          const games = reached.filter((outcome) => outcome.surprise.temperament === temperament);
          return [temperament, { games: games.length, ownPace: stat(games.map((outcome) => (outcome.standardSeconds + outcome.positionSeconds.free) / 60)) }];
        })),
      },
    } : {}),
    ...(playStyle === 'remix' ? {
      remix: {
        blindfold: mean((outcome) => outcome.remix.blindfold),
        dice: mean((outcome) => outcome.remix.dice),
        rulesKept: mean((outcome) => outcome.remix.rulesKept),
        rulesLost: mean((outcome) => outcome.remix.rulesLost),
        partnerCardsPlayed: mean((outcome) => outcome.remix.partnerPlayed),
        partnerCardsSkipped: mean((outcome) => outcome.remix.partnerSkipped),
        partnerCardsNeverCame: round(avg(outcomes.map((outcome) => 2 * partnerCardsEach - outcome.remix.partnerPlayed - outcome.remix.partnerSkipped))),
        /** Per game, the written cards that never came, by heat:type:recipient. */
        neverCameBy: Object.fromEntries(Object.entries(outcomes.reduce<Record<string, number>>((acc, outcome) => {
          for (const [key, value] of Object.entries(outcome.partnerMissed)) acc[key] = (acc[key] ?? 0) + value;
          return acc;
        }, {})).sort().map(([key, value]) => [key, round(value / outcomes.length)])),
        stars: mean((outcome) => outcome.remix.stars),
      },
    } : {}),
    stars: {
      earnedByPlayer: [mean((outcome) => outcome.starsEarned[0]), mean((outcome) => outcome.starsEarned[1])],
      fromEvents: mean((outcome) => outcome.eventStars),
      atPositionStart: mean((outcome) => outcome.positionStart),
      positionPurchases: Object.fromEntries((['pair', 'family', 'reroll', 'flips'] as const).map((key) => [key, mean((outcome) => outcome.spent[key])])),
      leftAtTheEnd: mean((outcome) => outcome.starsLeft),
    },
    position: {
      draws: stat(reached.map((outcome) => outcome.positionDraws)),
      /** Games that ended on the three-card Have Sex choice. */
      haveSexChosen: `${round((reached.filter((outcome) => outcome.finalId !== null).length / Math.max(1, reached.length)) * 100)}%`,
      familyShare: Object.fromEntries(Object.entries(families).sort().map(([key, value]) => [key, `${round((value / familyTotal) * 100)}%`])),
    },
    stuck: outcomes.filter((outcome) => outcome.stuck).length,
  }, null, 2));
}
