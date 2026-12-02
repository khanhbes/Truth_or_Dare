import React, { lazy, Suspense, useCallback, useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { AnimatePresence } from 'motion/react';
import { ParticleBackground } from './components/ParticleBackground';
import { IntroScreen } from './components/IntroScreen';
import { hasLastSetup, markLastSetup } from './data/gameOptions';
import { SetupScreen } from './components/SetupScreen';
import { GameTable } from './components/GameTable';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SummaryModal } from './components/SummaryModal';
import { RulesModal } from './components/RulesModal';
import { ClosingRitual, type ClosingResult } from './components/ClosingRitual';
import { JournalModal } from './components/JournalModal';
import { QuickHide, useDiscreetTab, useQuickHideKey } from './components/QuickHide';
import { DarkRoomVeil } from './components/DarkRoomVeil';
import {
  CardItem,
  CardResolutionEvent,
  ClothingRemovalEvent,
  GameEndReason,
  GameSettings,
  IntimacyEvent,
  JourneyPhase,
  LuxuryProgressionConfig,
  OutfitState,
  PendingDifficultyBoost,
  Player,
  PlayerRewardState,
  PositionSessionStats,
  ProgressionConfig,
  RewardEvent,
} from './types';
import { INITIAL_CARDS } from './data/cards';
import { EXPANSION_CARDS } from './data/expansionCards';
import { withoutCardFrames } from './utils/cardFrames';
import {
  applyAccountCatalog,
  wouldBreakFinalChoice,
  type AccountCatalog,
} from './utils/accountCatalog';
import { mergeEditedSystemCard, normalizeCardClothingEffect } from './utils/cardSelection';
import { createGameOutfits, hydrateGameSettings } from './utils/wardrobe';
import { getCardDeck, hydrateLuxuryProgressionConfig, hydrateProgressionConfig } from './utils/progression';
import { browserCardImageStore, hydrateCardImages, prepareCardsForStorage } from './utils/cardImageStore';
import { DEFAULT_PLAYER_1, DEFAULT_PLAYER_2, loadStoredPlayer } from './utils/playerStorage';
import { createRewardStates } from './utils/rewards';
import { compareCollectionCards } from './utils/cardOrdering';
import {
  EMPTY_POSITION_SESSION_STATS,
  appendCardResolutionEvent,
  applyPositionResolution,
  recordPositionDraw,
  recordPositionOpen,
} from './utils/gameResolution';
import { PlayerLoginScreen } from './components/PlayerLoginScreen';
import { CoupleAccountModal } from './components/CoupleAccountModal';
import {
  fetchAdminPlayerStats,
  getPlayerSession,
  heartbeatPlayer,
  loginPlayer,
  logoutPlayer,
  type AdminPlayerStats,
  type PlayerSession,
} from './utils/playerSession';
import {
  CoupleApiError,
  fetchCoupleCatalog,
  getCoupleSession,
  hydrateAccountCardImages,
  loginCouple,
  logoutCouple,
  registerCouple,
  resetCoupleCatalog,
  saveCoupleCatalog,
  syncCoupleUnlockedCards,
  uploadAccountCardImage,
  type CoupleSession,
} from './utils/coupleSession';
import { parseStoredCards, type CatalogPayload } from './utils/cardSchema';
import {
  belongsToCurrentPlayer,
  clearGameSession,
  loadGameSession,
  saveGameSession,
  type SavedGameSession,
  type SessionCheckpoint,
  type TableSnapshot,
} from './utils/gameSession';
import {
  addJournalEntry,
  deleteJournalEntry,
  getGameMinutes,
  loadJournal,
  pickHighlights,
  type JournalEntry,
} from './utils/gameJournal';
import { soundEngine } from './utils/audio';
import { WelcomeTour } from './components/WelcomeTour';
import { resolveUnlockedCardsOnLoad } from './utils/unlockSync';
import {
  cardsOfGame,
  hydratePlayHistory,
  loadPlayHistory,
  mergePlayHistory,
  recordGamePlayed,
  savePlayHistory,
  type PlayHistory,
} from './utils/playHistory';
import { buildPlayReport, isPlayMetricsOff, type PlayReportEnd } from './utils/playMetrics';
import { sendPlayReport } from './utils/sendPlayReport';
import { countCardFeedbackSince, loadCardFeedback } from './utils/cardFeedback';
import { deviceStorage } from './utils/deviceStorage';
import {
  catalogCache,
  createCloudBackup,
  deleteCloudCard,
  exportLocalCatalogZip,
  fetchCloudCatalog,
  fetchCloudCatalogIfChanged,
  hydrateCloudCatalogImages,
  importCloudBackup,
  readCatalogZip,
  saveCloudCard,
  saveCloudConfig,
  type CatalogSyncStatus,
} from './utils/cloudCatalog';
import {
  applyContentFixStep,
  buildSystemCardEdit,
  planContentFix,
  type ContentFixCatalog,
  type ContentFixItem,
  type SystemCardEditTouched,
} from './utils/contentFixes';

const CardCollection = lazy(async () => {
  const module = await import('./components/CardCollection');
  return { default: module.CardCollection };
});

const AdminDashboard = lazy(async () => {
  const module = await import('./components/admin/AdminDashboard');
  return { default: module.AdminDashboard };
});

const STORAGE_KEYS = {
  CUSTOM_CARDS: 'tod_couples_custom_cards',
  EDITED_CARDS: 'tod_couples_edited_cards',
  FAVORITES: 'tod_couples_favorites',
  SETTINGS: 'tod_couples_settings',
  PLAYER1: 'tod_couples_player1',
  PLAYER2: 'tod_couples_player2',
  UNLOCKED_CARDS: 'tod_couples_unlocked_cards',
  UNLOCKED_OWNER: 'tod_couples_unlocked_owner',
  DELETED_SYSTEM_CARDS: 'tod_couples_deleted_system_cards',
  PROGRESSION_CONFIG: 'tod_couples_progression_config',
  LUXURY_PROGRESSION_CONFIG: 'tod_couples_luxury_progression_config',
};

type AppMode = 'player' | 'developer';

/** This tab only: a guest who refreshes is not sent back to the login screen. */
const GUEST_TAB_KEY = 'tod_guest_tab';
/** This tab only: a game was running, so a refresh goes straight back to it. */
const GAME_TAB_KEY = 'tod_game_tab';

/** A game stopped by hand before this many cards ends without the closing ritual. */
const CLOSING_MIN_CARDS = 5;

const readTabFlag = (key: string): boolean => {
  try { return sessionStorage.getItem(key) === '1'; } catch { return false; }
};
const writeTabFlag = (key: string, on: boolean) => {
  try {
    if (on) sessionStorage.setItem(key, '1');
    else sessionStorage.removeItem(key);
  } catch { /* Private windows may block storage; the game still works. */ }
};

/** Built-in cards plus the audit expansion (clothing cards and admin frames). */
const SYSTEM_CARDS: readonly CardItem[] = [...INITIAL_CARDS, ...EXPANSION_CARDS];

const loadStoredAppMode = (): AppMode => {
  return typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')
    ? 'developer'
    : 'player';
};

const loadStoredArray = <T,>(
  key: string,
  isValid: (value: unknown) => value is T,
): T[] => {
  try {
    const saved = localStorage.getItem(key);
    if (!saved) return [];
    const parsed: unknown = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed.filter(isValid) : [];
  } catch {
    return [];
  }
};

const loadStoredCards = (key: string): CardItem[] => {
  try {
    const saved = localStorage.getItem(key);
    return saved ? parseStoredCards(JSON.parse(saved)).map(normalizeCardClothingEffect) : [];
  } catch {
    return [];
  }
};

const loadStoredStringArray = (key: string): string[] => Array.from(new Set(
  loadStoredArray(
    key,
    (value): value is string => typeof value === 'string' && value.trim().length > 0,
  ),
));

export default function App() {
  const [screen, setScreen] = useState<'intro' | 'setup' | 'game' | 'collection'>('intro');
  const [collectionReturnScreen, setCollectionReturnScreen] = useState<'intro' | 'game'>('intro');
  const [showSummary, setShowSummary] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showClosing, setShowClosing] = useState(false);
  const [closingBackId, setClosingBackId] = useState(0);
  const [showJournal, setShowJournal] = useState(false);
  const [journalSaved, setJournalSaved] = useState(false);
  const [quickHidden, setQuickHidden] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const [guideRequestId, setGuideRequestId] = useState(0);
  /** The welcome cards, on every page load until closed or skipped (see showWelcome). */
  const [welcomeWanted, setWelcomeWanted] = useState(true);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [forceShowLoginScreen, setForceShowLoginScreen] = useState(false);
  const [gameEndReason, setGameEndReason] = useState<GameEndReason | null>(null);
  const [gameNavigationLocked, setGameNavigationLocked] = useState(false);
  const [appMode] = useState<AppMode>(loadStoredAppMode);
  const [playerSession, setPlayerSession] = useState<PlayerSession | null>(
    appMode === 'developer' ? { loggedIn: true } : null,
  );
  const [coupleSession, setCoupleSession] = useState<CoupleSession | null>(null);
  const [accountCatalog, setAccountCatalog] = useState<AccountCatalog | null>(null);
  const [accountDeckMessage, setAccountDeckMessage] = useState<string | null>(null);
  const accountCatalogRef = useRef<AccountCatalog | null>(null);
  const accountSaveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const [playerSessionError, setPlayerSessionError] = useState<string | null>(null);
  const [adminPlayerStats, setAdminPlayerStats] = useState<AdminPlayerStats | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [cloudCatalog, setCloudCatalog] = useState<CatalogPayload | null>(null);
  const [catalogSync, setCatalogSync] = useState<CatalogSyncStatus>({
    mode: 'loading',
    datasetRevision: 0,
    message: 'Đang kiểm tra catalog cloud…',
  });
  const datasetRevisionRef = useRef(0);
  const catalogSyncModeRef = useRef<CatalogSyncStatus['mode']>('loading');
  const mutationQueueRef = useRef<Promise<void>>(Promise.resolve());

  // Keep refs in sync so async closures never read stale values
  useEffect(() => { catalogSyncModeRef.current = catalogSync.mode; }, [catalogSync.mode]);

  // Every view is a full-page destination. Reset the document scroll before
  // paint so entering the game from the bottom of Setup never clips its header.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);

  // Load custom cards from localStorage
  const [customCards, setCustomCards] = useState<CardItem[]>(() =>
    loadStoredCards(STORAGE_KEYS.CUSTOM_CARDS)
  );

  const [editedCards, setEditedCards] = useState<CardItem[]>(() =>
    loadStoredCards(STORAGE_KEYS.EDITED_CARDS)
  );

  // Load favorited card IDs
  const [favorites, setFavorites] = useState<string[]>(() =>
    loadStoredStringArray(STORAGE_KEYS.FAVORITES)
  );
  const [unlockedCardIds, setUnlockedCardIds] = useState<string[]>(() =>
    loadStoredStringArray(STORAGE_KEYS.UNLOCKED_CARDS)
  );
  const [deletedSystemCardIds, setDeletedSystemCardIds] = useState<string[]>(() =>
    loadStoredStringArray(STORAGE_KEYS.DELETED_SYSTEM_CARDS)
  );

  // Players
  const [player1, setPlayer1] = useState<Player>(() => loadStoredPlayer(STORAGE_KEYS.PLAYER1, DEFAULT_PLAYER_1));
  const [player2, setPlayer2] = useState<Player>(() => loadStoredPlayer(STORAGE_KEYS.PLAYER2, DEFAULT_PLAYER_2));

  // Settings
  const [settings, setSettings] = useState<GameSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      return hydrateGameSettings(saved ? JSON.parse(saved) : null);
    } catch {
      return hydrateGameSettings(null);
    }
  });
  const [progressionConfig, setProgressionConfig] = useState<ProgressionConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.PROGRESSION_CONFIG);
      return hydrateProgressionConfig(saved ? JSON.parse(saved) : null);
    } catch {
      return hydrateProgressionConfig(null);
    }
  });
  const [luxuryProgressionConfig, setLuxuryProgressionConfig] = useState<LuxuryProgressionConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.LUXURY_PROGRESSION_CONFIG);
      return hydrateLuxuryProgressionConfig(saved ? JSON.parse(saved) : null);
    } catch {
      return hydrateLuxuryProgressionConfig(null);
    }
  });

  // Current turn state
  const [currentPlayerIndex, setCurrentPlayerIndex] = useState<0 | 1>(0);
  const [currentRound, setCurrentRound] = useState<number>(1);
  const [outfitStates, setOutfitStates] = useState<[OutfitState, OutfitState]>(() => createGameOutfits(settings));
  const [clothingRemovalEvents, setClothingRemovalEvents] = useState<ClothingRemovalEvent[]>([]);
  const [intimacyPercent, setIntimacyPercent] = useState(0);
  const [luxuryIntimacyPercent, setLuxuryIntimacyPercent] = useState(0);
  const [intimacyEvents, setIntimacyEvents] = useState<IntimacyEvent[]>([]);
  const [journeyPhase, setJourneyPhase] = useState<JourneyPhase>('standard');
  const [sessionPositionCardIds, setSessionPositionCardIds] = useState<string[]>([]);
  const [positionSessionStats, setPositionSessionStats] = useState<PositionSessionStats>({ ...EMPTY_POSITION_SESSION_STATS });
  const [cardResolutionEvents, setCardResolutionEvents] = useState<CardResolutionEvent[]>([]);
  const [playerRewards, setPlayerRewards] = useState<[PlayerRewardState, PlayerRewardState]>(createRewardStates);
  const [pendingDifficultyBoosts, setPendingDifficultyBoosts] = useState<PendingDifficultyBoost[]>([]);
  const [rewardEvents, setRewardEvents] = useState<RewardEvent[]>([]);
  const [startedAt, setStartedAt] = useState<number | null>(null);

  // A running game is kept on this device (see utils/gameSession).
  const [savedGame, setSavedGame] = useState<SavedGameSession | null>(() =>
    (appMode === 'player' ? loadGameSession() : null),
  );
  const [resumeSnapshot, setResumeSnapshot] = useState<TableSnapshot | null>(null);
  const [gameId, setGameId] = useState(0);
  const [endRequestId, setEndRequestId] = useState(0);
  const [unlockSyncPending, setUnlockSyncPending] = useState(false);
  // The server could not be reached, so who owns the list on this device is unknown.
  const [sessionUnreachable, setSessionUnreachable] = useState(false);
  const tableSnapshotRef = useRef<TableSnapshot | null>(null);
  const saveTimerRef = useRef(0);
  const gameIsOpen = screen === 'game' || (screen === 'collection' && collectionReturnScreen === 'game');
  const gameIsRunning = gameIsOpen && gameEndReason === null;

  const owner = coupleSession?.loggedIn ? coupleSession.coupleName ?? null : null;
  // Xoay vòng (playHistory.ts): one history per account, one for guests; read when a game starts.
  const historyOwner = coupleSession?.loggedIn ? coupleSession.coupleId ?? owner : null;
  const [tablePlayHistory, setTablePlayHistory] = useState<PlayHistory | null>(null);
  const session: SessionCheckpoint = {
    owner,
    player1,
    player2,
    settings,
    currentPlayerIndex,
    currentRound,
    outfitStates,
    clothingRemovalEvents,
    intimacyPercent,
    luxuryIntimacyPercent,
    intimacyEvents,
    journeyPhase,
    sessionPositionCardIds,
    positionSessionStats,
    cardResolutionEvents,
    playerRewards,
    pendingDifficultyBoosts,
    rewardEvents,
    startedAt,
  };
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const getCheckpoint = useCallback(() => sessionRef.current, []);
  const gameOpenRef = useRef(false);
  gameOpenRef.current = gameIsOpen;
  const canSaveRef = useRef(false);
  canSaveRef.current = gameIsRunning && !gameNavigationLocked;

  const persistGame = useCallback(() => {
    window.clearTimeout(saveTimerRef.current);
    if (!canSaveRef.current || !tableSnapshotRef.current) return;
    saveGameSession({ ...sessionRef.current, table: tableSnapshotRef.current });
  }, []);
  // The table and this component change in the same moment; saving a little later catches both.
  const scheduleGameSave = useCallback(() => {
    window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(persistGame, 250);
  }, [persistGame]);
  const handleTableSnapshot = useCallback((snapshot: TableSnapshot) => {
    tableSnapshotRef.current = snapshot;
    scheduleGameSave();
  }, [scheduleGameSave]);

  useEffect(() => {
    if (gameIsRunning) scheduleGameSave();
  }, [
    gameIsRunning, gameNavigationLocked, scheduleGameSave, player1, player2, settings, currentPlayerIndex,
    currentRound, outfitStates, clothingRemovalEvents, intimacyPercent, luxuryIntimacyPercent, intimacyEvents,
    journeyPhase, sessionPositionCardIds, positionSessionStats, cardResolutionEvents, playerRewards,
    pendingDifficultyBoosts, rewardEvents, startedAt,
  ]);

  useEffect(() => {
    writeTabFlag(GAME_TAB_KEY, gameIsRunning);
  }, [gameIsRunning]);

  // Quick hide: one key or tap, and nothing of the game is seen or heard.
  // Only when the couple turned it on at Setup (GameSettings.quickHide).
  const canQuickHide = appMode === 'player' && Boolean(playerSession?.loggedIn) && !forceShowLoginScreen && settings.quickHide === true;
  useQuickHideKey(canQuickHide, () => setQuickHidden((hidden) => !hidden));
  useEffect(() => {
    soundEngine.setSilenced(quickHidden);
  }, [quickHidden]);
  useEffect(() => {
    if (appMode !== 'player') return;
    const onVisibility = () => setTabHidden(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [appMode]);
  // The tab only changes its name for a couple that wants the game hidden.
  useDiscreetTab(quickHidden || (canQuickHide && tabHidden && gameIsOpen));

  useEffect(() => {
    const saveWhenHidden = () => { if (document.visibilityState === 'hidden') persistGame(); };
    window.addEventListener('pagehide', persistGame);
    window.addEventListener('beforeunload', persistGame);
    document.addEventListener('visibilitychange', saveWhenHidden);
    return () => {
      window.removeEventListener('pagehide', persistGame);
      window.removeEventListener('beforeunload', persistGame);
      document.removeEventListener('visibilitychange', saveWhenHidden);
    };
  }, [persistGame]);

  const forgetGame = useCallback(() => {
    window.clearTimeout(saveTimerRef.current);
    tableSnapshotRef.current = null;
    clearGameSession();
    setSavedGame(null);
    setResumeSnapshot(null);
  }, []);

  // Browsers only allow sound after a first tap or key; get it ready in a quiet moment after that.
  useEffect(() => {
    let timer = 0;
    const warmUp = () => {
      window.removeEventListener('pointerdown', warmUp);
      window.removeEventListener('keydown', warmUp);
      timer = window.setTimeout(() => soundEngine.warmUp(), 700);
    };
    window.addEventListener('pointerdown', warmUp);
    window.addEventListener('keydown', warmUp);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', warmUp);
      window.removeEventListener('keydown', warmUp);
    };
  }, []);

  useEffect(() => {
    if (appMode === 'developer') return;
    let active = true;

    void Promise.all([
      getCoupleSession().catch(() => ({ loggedIn: false } as CoupleSession)),
      getPlayerSession().catch(() => ({ loggedIn: false } as PlayerSession)),
    ]).then(async ([cSession, pSession]) => {
      if (!active) return;

      if (cSession.loggedIn) {
        setCoupleSession(cSession);
        setPlayerSession({ loggedIn: true, displayName: cSession.coupleName });
        let localOwner: string | null = null;
        try { localOwner = localStorage.getItem(STORAGE_KEYS.UNLOCKED_OWNER); } catch {}
        const { cardIds, needsUpload } = resolveUnlockedCardsOnLoad({
          serverIds: Array.isArray(cSession.unlockedCardIds) ? cSession.unlockedCardIds : [],
          localIds: loadStoredStringArray(STORAGE_KEYS.UNLOCKED_CARDS),
          localOwner,
          accountName: cSession.coupleName,
        });
        setUnlockedCardIds(cardIds);
        if (needsUpload) void uploadUnlockedCards(cardIds);
      } else if (pSession.loggedIn) {
        setPlayerSession(pSession);
      } else if (readTabFlag(GUEST_TAB_KEY)) {
        setPlayerSession({ loggedIn: true, displayName: 'Khách' });
      } else {
        setPlayerSession({ loggedIn: false });
        if (cSession.unreachable) {
          setPlayerSessionError('Chưa kết nối được máy chủ. Hai bạn vẫn có thể chơi ngay; lá đã mở trên máy vẫn được giữ.');
        }
      }
      setSessionUnreachable(Boolean(cSession.unreachable));
    }).catch((error) => {
      if (!active) return;
      setPlayerSession({ loggedIn: false });
      setPlayerSessionError(error instanceof Error ? error.message : 'Không thể kiểm tra phiên đăng nhập.');
    });
    return () => { active = false; };
  }, [appMode]);

  useEffect(() => {
    if (appMode === 'developer' || !playerSession?.loggedIn) return;
    const sendHeartbeat = () => {
      if (document.visibilityState === 'visible') void heartbeatPlayer().catch(() => undefined);
    };
    sendHeartbeat();
    const interval = window.setInterval(sendHeartbeat, 60_000);
    document.addEventListener('visibilitychange', sendHeartbeat);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', sendHeartbeat);
    };
  }, [appMode, playerSession?.loggedIn]);

  useEffect(() => {
    if (appMode !== 'developer') return;
    let active = true;
    const refresh = () => {
      void fetchAdminPlayerStats().then((stats) => {
        if (active) setAdminPlayerStats(stats);
      }).catch(() => undefined);
    };
    refresh();
    const interval = window.setInterval(refresh, 30_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [appMode]);

  useEffect(() => {
    let active = true;
    const applyCatalog = async (payload: CatalogPayload, mode: 'cloud' | 'offline') => {
      if (!active) return;
      setCustomCards(payload.customCards);
      setEditedCards(payload.editedCards);
      setDeletedSystemCardIds(payload.deletedSystemCardIds);
      setProgressionConfig(hydrateProgressionConfig(payload.progressionConfig));
      setLuxuryProgressionConfig(hydrateLuxuryProgressionConfig(payload.luxuryProgressionConfig));
      setCloudCatalog(payload);
      datasetRevisionRef.current = payload.datasetRevision;
      setCatalogSync({
        mode,
        datasetRevision: payload.datasetRevision,
        updatedAt: payload.updatedAt,
        lastBackupAt: payload.lastBackupAt,
        message: mode === 'cloud'
          ? 'Đã đồng bộ với Cloudflare'
          : 'Đang dùng dữ liệu offline gần nhất',
      });
      try {
        const hydrated = await hydrateCloudCatalogImages(payload);
        if (!active) return;
        setCustomCards(hydrated.customCards);
        setEditedCards(hydrated.editedCards);
      } catch (error) {
        if (!active) return;
        setCatalogSync((current) => ({
          ...current,
          message: error instanceof Error
            ? `Catalog đã tải; một số ảnh đang thiếu: ${error.message}`
            : 'Catalog đã tải; một số ảnh chưa thể đồng bộ.',
        }));
      }
    };

    const bootstrapCatalog = async () => {
      let cached: CatalogPayload | null = null;
      try {
        cached = await catalogCache.get();
      } catch {
        // A broken browser cache must never prevent the cloud copy from loading.
      }
      try {
        const remote = await fetchCloudCatalog();
        await catalogCache.put(remote);
        await applyCatalog(remote, 'cloud');
      } catch (error) {
        if (!active) return;
        if (cached) {
          try {
            await applyCatalog(cached, 'offline');
            return;
          } catch {
            // Fall through to the legacy local copy below.
          }
        }
        setCatalogSync({
          mode: 'local',
          datasetRevision: 0,
          message: error instanceof Error
            ? `${error.message}. Đang dùng dữ liệu cục bộ trên thiết bị.`
            : 'Đang dùng dữ liệu cục bộ trên thiết bị.',
        });
      }
    };
    void bootstrapCatalog();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (catalogSync.mode === 'draft') return;
    let active = true;
    let running = false;
    const refreshCatalog = async () => {
      if (!active || running || document.visibilityState === 'hidden') return;
      running = true;
      try {
        const remote = await fetchCloudCatalogIfChanged(datasetRevisionRef.current);
        if (!active || !remote || remote.datasetRevision <= datasetRevisionRef.current) return;
        await catalogCache.put(remote);
        if (!active) return;
        setCustomCards(remote.customCards);
        setEditedCards(remote.editedCards);
        setDeletedSystemCardIds(remote.deletedSystemCardIds);
        setProgressionConfig(hydrateProgressionConfig(remote.progressionConfig));
        setLuxuryProgressionConfig(hydrateLuxuryProgressionConfig(remote.luxuryProgressionConfig));
        setCloudCatalog(remote);
        datasetRevisionRef.current = remote.datasetRevision;
        setCatalogSync({
          mode: 'cloud',
          datasetRevision: remote.datasetRevision,
          updatedAt: remote.updatedAt,
          lastBackupAt: remote.lastBackupAt,
          message: 'Đã nhận bản cập nhật thẻ mới',
        });
        const hydrated = await hydrateCloudCatalogImages(remote);
        if (!active) return;
        setCustomCards(hydrated.customCards);
        setEditedCards(hydrated.editedCards);
      } catch {
        // A transient poll failure must not replace or clear the last valid catalog.
      } finally {
        running = false;
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && !gameOpenRef.current) void refreshCatalog();
    };
    const interval = window.setInterval(() => {
      // Suppress mid-game polling to avoid catalog churn during gameplay
      if (!gameOpenRef.current) void refreshCatalog();
    }, 10_000);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [catalogSync.mode]);

  // Combine built-in cards + custom cards (memoized to avoid re-computation every render)
  const allCards = useMemo(() => {
    const editedCardMap = new Map<string, CardItem>(
      editedCards.map((card) => [card.id, card] as const),
    );
    return [
      ...SYSTEM_CARDS
        .filter((card) => !deletedSystemCardIds.includes(card.id))
        .map((card) => mergeEditedSystemCard(card, editedCardMap.get(card.id))),
      ...customCards,
    ].sort(compareCollectionCards);
  }, [customCards, editedCards, deletedSystemCardIds]);

  // Cards players can meet: the shared catalog with the couple account's own
  // deck applied (own cards added, removed cards hidden). Frames that still
  // wait for admin content never reach players.
  const playerCards = useMemo(
    () => withoutCardFrames(applyAccountCatalog(allCards, appMode === 'player' ? accountCatalog : null))
      .sort(compareCollectionCards),
    [allCards, accountCatalog, appMode],
  );
  const hiddenAccountCards = useMemo(() => {
    if (!accountCatalog) return [];
    const hidden = new Set(accountCatalog.hiddenCardIds);
    return withoutCardFrames(allCards.filter((card) => hidden.has(card.id)));
  }, [allCards, accountCatalog]);

  // Filter available cards by active levels selected in settings (memoized)
  const availableCards = useMemo(
    () => playerCards.filter(
      (card) => getCardDeck(card) === 'position' || settings.levels.includes(card.level),
    ),
    [playerCards, settings.levels],
  );

  useEffect(() => {
    let active = true;
    const hydrateImages = async () => {
      const [customResult, editedResult] = await Promise.all([
        hydrateCardImages(customCards),
        hydrateCardImages(editedCards),
      ]);
      if (!active) return;
      const applyImages = (current: CardItem[], hydrated: CardItem[]) => {
        const byId = new Map(hydrated.map((card) => [card.id, card.customImage] as const));
        return current.map((card) => byId.get(card.id) ? { ...card, customImage: byId.get(card.id) } : card);
      };
      setCustomCards((current) => applyImages(current, customResult.cards));
      setEditedCards((current) => applyImages(current, editedResult.cards));
      const errors = [...customResult.errors, ...editedResult.errors];
      if (errors.length) setStorageError(errors[0]);
    };
    void hydrateImages();
    return () => { active = false; };
    // Only hydrate the metadata loaded during initial render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Save changes to localStorage. Image bytes are committed to IndexedDB first;
  // failed migrations retain the legacy base64 value so data is never lost.
  useEffect(() => {
    if (catalogSync.mode !== 'local' && catalogSync.mode !== 'draft') return;
    let active = true;
    void prepareCardsForStorage(customCards).then((result) => {
      if (!active) return;
      try {
        localStorage.setItem(STORAGE_KEYS.CUSTOM_CARDS, JSON.stringify(result.cards));
        if (result.errors.length) setStorageError(result.errors[0]);
      } catch {
        setStorageError('Không đủ dung lượng để lưu bài riêng. Ảnh và nội dung hiện vẫn được giữ trong phiên này.');
      }
    });
    return () => { active = false; };
  }, [customCards, catalogSync.mode]);

  useEffect(() => {
    if (catalogSync.mode !== 'local' && catalogSync.mode !== 'draft') return;
    let active = true;
    void prepareCardsForStorage(editedCards).then((result) => {
      if (!active) return;
      try {
        localStorage.setItem(STORAGE_KEYS.EDITED_CARDS, JSON.stringify(result.cards));
        if (result.errors.length) setStorageError(result.errors[0]);
      } catch {
        setStorageError('Không đủ dung lượng để lưu chỉnh sửa thẻ. Dữ liệu hiện vẫn được giữ trong phiên này.');
      }
    });
    return () => { active = false; };
  }, [editedCards, catalogSync.mode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.FAVORITES, JSON.stringify(favorites));
    } catch {}
  }, [favorites]);

  // The list is stored together with whose it is, so accounts never mix.
  useEffect(() => {
    if (appMode === 'player' && playerSession === null) return;
    try {
      localStorage.setItem(STORAGE_KEYS.UNLOCKED_CARDS, JSON.stringify(unlockedCardIds));
      if (coupleSession?.loggedIn && coupleSession.coupleName) {
        localStorage.setItem(STORAGE_KEYS.UNLOCKED_OWNER, coupleSession.coupleName);
      } else if (!sessionUnreachable) {
        localStorage.removeItem(STORAGE_KEYS.UNLOCKED_OWNER);
      }
    } catch {}
  }, [appMode, playerSession === null, unlockedCardIds, coupleSession?.loggedIn, coupleSession?.coupleName, sessionUnreachable]);

  useEffect(() => {
    if (catalogSync.mode !== 'local' && catalogSync.mode !== 'draft') return;
    try {
      localStorage.setItem(STORAGE_KEYS.DELETED_SYSTEM_CARDS, JSON.stringify(deletedSystemCardIds));
    } catch {}
  }, [deletedSystemCardIds, catalogSync.mode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.PLAYER1, JSON.stringify(player1));
      localStorage.setItem(STORAGE_KEYS.PLAYER2, JSON.stringify(player2));
    } catch {}
  }, [player1, player2]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    } catch {}
  }, [settings]);

  useEffect(() => {
    if (catalogSync.mode !== 'local' && catalogSync.mode !== 'draft') return;
    try {
      localStorage.setItem(STORAGE_KEYS.PROGRESSION_CONFIG, JSON.stringify(progressionConfig));
    } catch {}
  }, [progressionConfig, catalogSync.mode]);

  useEffect(() => {
    if (catalogSync.mode !== 'local' && catalogSync.mode !== 'draft') return;
    try {
      localStorage.setItem(STORAGE_KEYS.LUXURY_PROGRESSION_CONFIG, JSON.stringify(luxuryProgressionConfig));
    } catch {}
  }, [luxuryProgressionConfig, catalogSync.mode]);

  const applyAccountCatalogState = (next: AccountCatalog | null) => {
    accountCatalogRef.current = next;
    setAccountCatalog(next);
  };

  useEffect(() => {
    if (appMode !== 'player' || !coupleSession?.loggedIn) {
      applyAccountCatalogState(null);
      return;
    }
    let active = true;
    void fetchCoupleCatalog().then(async (catalog) => {
      if (!active) return;
      applyAccountCatalogState(catalog);
      const customCardsWithImages = await hydrateAccountCardImages(catalog.customCards);
      if (!active || accountCatalogRef.current?.revision !== catalog.revision) return;
      applyAccountCatalogState({ ...catalog, customCards: customCardsWithImages });
    }).catch(() => {
      if (active) setAccountDeckMessage('Chưa tải được bộ thẻ riêng của tài khoản; đang dùng bộ thẻ mặc định.');
    });
    return () => { active = false; };
  }, [appMode, coupleSession?.loggedIn, coupleSession?.coupleId]);

  /** Optimistically applies a deck change, then saves it in order on the server. */
  const updateAccountDeck = (
    change: (current: AccountCatalog) => Pick<AccountCatalog, 'customCards' | 'hiddenCardIds'>,
    label: string,
  ) => {
    const current = accountCatalogRef.current;
    if (!current) return;
    const nextLists = change(current);
    applyAccountCatalogState({ ...current, ...nextLists });
    setAccountDeckMessage(`${label}…`);
    accountSaveQueueRef.current = accountSaveQueueRef.current.then(async () => {
      const latest = accountCatalogRef.current;
      if (!latest) return;
      const customCards = await Promise.all(latest.customCards.map(uploadAccountCardImage));
      const saved = await saveCoupleCatalog({
        customCards: customCards.map(({ customImage: _inline, ...card }) => card),
        hiddenCardIds: latest.hiddenCardIds,
      }, latest.revision);
      const inlineImages = new Map<string, string | undefined>(latest.customCards.map((card) => [card.id, card.customImage]));
      applyAccountCatalogState({
        ...saved,
        customCards: saved.customCards.map((card) => ({ ...card, customImage: inlineImages.get(card.id) })),
        hiddenCardIds: accountCatalogRef.current?.hiddenCardIds ?? saved.hiddenCardIds,
      });
      setAccountDeckMessage('Đã lưu bộ thẻ của tài khoản.');
    }).catch(async (error) => {
      if (error instanceof CoupleApiError && error.code === 'STALE_ACCOUNT_CATALOG') {
        const fresh = await fetchCoupleCatalog().catch(() => null);
        if (fresh) applyAccountCatalogState({ ...fresh, customCards: await hydrateAccountCardImages(fresh.customCards) });
        setAccountDeckMessage('Bộ thẻ vừa được đổi trên thiết bị khác; đã tải bản mới nhất, hãy thao tác lại.');
        return;
      }
      setAccountDeckMessage(error instanceof Error ? `Chưa lưu được: ${error.message}` : 'Chưa lưu được bộ thẻ.');
    });
  };

  const handleAccountAddCard = (card: CardItem) => {
    const id = card.id.startsWith('acct-') ? card.id : `acct-${Date.now()}`;
    const ownCard: CardItem = { ...card, id, isCustom: true };
    updateAccountDeck((current) => ({
      customCards: [ownCard, ...current.customCards.filter((item) => item.id !== id)],
      hiddenCardIds: current.hiddenCardIds,
    }), 'Đang thêm thẻ riêng');
  };

  const handleAccountUpdateCard = (card: CardItem) => {
    if (!accountCatalogRef.current?.customCards.some((item) => item.id === card.id)) return;
    updateAccountDeck((current) => ({
      customCards: current.customCards.map((item) => item.id === card.id ? { ...card, isCustom: true } : item),
      hiddenCardIds: current.hiddenCardIds,
    }), 'Đang lưu thẻ riêng');
  };

  const handleAccountDeleteCard = (card: CardItem) => {
    const current = accountCatalogRef.current;
    if (!current) return;
    if (current.customCards.some((item) => item.id === card.id)) {
      updateAccountDeck((latest) => ({
        customCards: latest.customCards.filter((item) => item.id !== card.id),
        hiddenCardIds: latest.hiddenCardIds,
      }), 'Đang xóa thẻ riêng');
      return;
    }
    if (wouldBreakFinalChoice(playerCards, card)) {
      setAccountDeckMessage('Cần giữ ít nhất 3 lá Have Sex cho màn chọn lá cuối.');
      return;
    }
    updateAccountDeck((latest) => ({
      customCards: latest.customCards,
      hiddenCardIds: latest.hiddenCardIds.includes(card.id) ? latest.hiddenCardIds : [...latest.hiddenCardIds, card.id],
    }), 'Đang xóa thẻ khỏi bộ của tài khoản');
  };

  const handleAccountRestoreCard = (cardId: string) => {
    updateAccountDeck((current) => ({
      customCards: current.customCards,
      hiddenCardIds: current.hiddenCardIds.filter((id) => id !== cardId),
    }), 'Đang khôi phục thẻ');
  };

  const handleAccountResetDeck = () => {
    setAccountDeckMessage('Đang khôi phục bộ thẻ mặc định…');
    accountSaveQueueRef.current = accountSaveQueueRef.current.then(async () => {
      const reset = await resetCoupleCatalog();
      applyAccountCatalogState(reset);
      setAccountDeckMessage('Đã khôi phục bộ thẻ mặc định. Tiến trình đã mở được giữ nguyên.');
    }).catch((error) => {
      setAccountDeckMessage(error instanceof Error ? `Chưa khôi phục được: ${error.message}` : 'Chưa khôi phục được bộ thẻ.');
    });
  };

  // Favorite toggle
  const handleToggleFavorite = (cardId: string) => {
    setFavorites((prev) =>
      prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId]
    );
  };

  const queueCloudMutation = (
    label: string,
    mutation: (expectedRevision: number) => Promise<{ datasetRevision: number }>,
  ) => {
    if (catalogSync.mode === 'draft') {
      // Already in draft — don't stack another draft message, just queue the attempt
    }
    setCatalogSync((current) => ({ ...current, message: `${label}…` }));
    mutationQueueRef.current = mutationQueueRef.current.then(async () => {
      // If we are not connected to cloud, try to reconnect first so the
      // mutation goes through (e.g. user edits stars while on cached data)
      if (catalogSyncModeRef.current !== 'cloud') {
        try {
          const remote = await fetchCloudCatalog();
          await catalogCache.put(remote);
          datasetRevisionRef.current = remote.datasetRevision;
          setCustomCards(remote.customCards);
          setEditedCards(remote.editedCards);
          setDeletedSystemCardIds(remote.deletedSystemCardIds);
          setProgressionConfig(hydrateProgressionConfig(remote.progressionConfig));
          setLuxuryProgressionConfig(hydrateLuxuryProgressionConfig(remote.luxuryProgressionConfig));
          setCloudCatalog(remote);
          setCatalogSync({
            mode: 'cloud',
            datasetRevision: remote.datasetRevision,
            updatedAt: remote.updatedAt,
            lastBackupAt: remote.lastBackupAt,
            message: `Đã kết nối lại cloud. ${label}…`,
          });
        } catch {
          setCatalogSync((current) => ({
            ...current,
            mode: 'draft',
            message: `${label} đang được giữ dưới dạng bản nháp trên thiết bị. Hãy kết nối lại rồi thử lưu.`,
          }));
          return;
        }
      }
      const result = await mutation(datasetRevisionRef.current);
      datasetRevisionRef.current = result.datasetRevision;
      const remote = await fetchCloudCatalog();
      await catalogCache.put(remote);
      setCloudCatalog(remote);
      datasetRevisionRef.current = remote.datasetRevision;
      setCatalogSync({
        mode: 'cloud',
        datasetRevision: remote.datasetRevision,
        updatedAt: remote.updatedAt,
        lastBackupAt: remote.lastBackupAt,
        message: 'Đã lưu và đồng bộ với Cloudflare',
      });
    }).catch((error) => {
      setCatalogSync((current) => ({
        ...current,
        mode: 'draft',
        message: error instanceof Error
          ? `${error.message} Bản chỉnh sửa vẫn còn trên thiết bị.`
          : 'Không thể đồng bộ. Bản chỉnh sửa vẫn còn trên thiết bị.',
      }));
    });
  };

  const unlockedCardIdsRef = useRef(unlockedCardIds);
  unlockedCardIdsRef.current = unlockedCardIds;

  /** Sends the opened cards to the account; a failed upload is remembered and retried. */
  const uploadUnlockedCards = async (cardIds: string[]) => {
    const result = await syncCoupleUnlockedCards(cardIds);
    setUnlockSyncPending(!result?.success);
  };

  useEffect(() => {
    if (!unlockSyncPending || !coupleSession?.loggedIn) return;
    const retry = () => { void uploadUnlockedCards(unlockedCardIdsRef.current); };
    const interval = window.setInterval(retry, 60_000);
    window.addEventListener('online', retry);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('online', retry);
    };
  }, [unlockSyncPending, coupleSession?.loggedIn]);

  // Add custom card
  const handleAddCustomCard = (newCard: CardItem) => {
    setCustomCards((prev) => [newCard, ...prev]);
    queueCloudMutation('Đang thêm thẻ', async (expectedRevision) => {
      const result = await saveCloudCard(newCard, 'custom', expectedRevision);
      setCustomCards((current) => current.map((card) => card.id === result.card.id ? result.card : card));
      return result;
    });
  };

  const handleUnlockCard = (cardId: string) => {
    if (unlockedCardIdsRef.current.includes(cardId)) return;
    const next = [...unlockedCardIdsRef.current, cardId];
    unlockedCardIdsRef.current = next;
    // Written at once as well: the last card of a tab that is being closed counts too.
    try { localStorage.setItem(STORAGE_KEYS.UNLOCKED_CARDS, JSON.stringify(next)); } catch {}
    setUnlockedCardIds(next);
    if (coupleSession?.loggedIn) void uploadUnlockedCards(next);
  };

  const handleDeleteCard = (card: CardItem) => {
    if (card.position?.family === 'have_sex') return;
    const cardId = card.id;
    if (card.isCustom) {
      setCustomCards((current) => current.filter((item) => item.id !== cardId));
    } else {
      setDeletedSystemCardIds((current) => current.includes(cardId) ? current : [...current, cardId]);
      setEditedCards((current) => current.filter((item) => item.id !== cardId));
    }
    setFavorites((current) => current.filter((id) => id !== cardId));
    setUnlockedCardIds((current) => current.filter((id) => id !== cardId));
    if (card.customImageId) {
      void browserCardImageStore.delete(card.customImageId).catch(() => {
        setStorageError('Đã xóa lá bài nhưng chưa thể dọn ảnh cũ khỏi bộ nhớ trình duyệt.');
      });
    }
    queueCloudMutation('Đang xóa thẻ', (expectedRevision) =>
      deleteCloudCard(cardId, card.isCustom ? 'custom' : 'system', expectedRevision));
  };

  const openCollection = (returnScreen: 'intro' | 'game') => {
    if (returnScreen === 'game' && gameNavigationLocked) return;
    setCollectionReturnScreen(returnScreen);
    setScreen('collection');
  };

  const handleUpdateCard = (updatedCard: CardItem, touched: SystemCardEditTouched) => {
    if (updatedCard.deck === 'position' && updatedCard.position?.family === 'have_sex') {
      updatedCard = { ...updatedCard };
      delete updatedCard.clothingEffect;
    }
    if (updatedCard.isCustom) {
      setCustomCards((prev) => prev.map((card) => card.id === updatedCard.id ? updatedCard : card));
      queueCloudMutation('Đang lưu thẻ', async (expectedRevision) => {
        const result = await saveCloudCard(updatedCard, 'custom', expectedRevision);
        setCustomCards((current) => current.map((card) => card.id === result.card.id ? result.card : card));
        return result;
      });
      return;
    }
    const previousRawEdit = editedCards.find((card) => card.id === updatedCard.id);
    const nextRawEdit = buildSystemCardEdit(updatedCard, previousRawEdit, touched);

    setEditedCards((prev) => [nextRawEdit, ...prev.filter((card) => card.id !== updatedCard.id)]);
    queueCloudMutation('Đang lưu chỉnh sửa thẻ', async (expectedRevision) => {
      const result = await saveCloudCard(nextRawEdit, 'system_override', expectedRevision);
      setEditedCards((current) => current.map((card) => card.id === result.card.id ? result.card : card));
      return result;
    });
  };

  const handleProgressionConfigChange = (config: ProgressionConfig) => {
    setProgressionConfig(config);
    queueCloudMutation('Đang lưu cấu hình Tim hồng', (expectedRevision) =>
      saveCloudConfig('progression', config, expectedRevision));
  };

  const handleLuxuryProgressionConfigChange = (config: LuxuryProgressionConfig) => {
    setLuxuryProgressionConfig(config);
    queueCloudMutation('Đang lưu cấu hình Tim Luxury', (expectedRevision) =>
      saveCloudConfig('luxury_progression', config, expectedRevision));
  };

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  };

  const handleExportCatalog = async (): Promise<string> => {
    const backup = await exportLocalCatalogZip({
      schemaVersion: cloudCatalog?.schemaVersion,
      datasetRevision: datasetRevisionRef.current,
      customCards: [...customCards].sort(compareCollectionCards),
      editedCards: [...editedCards].sort(compareCollectionCards),
      deletedSystemCardIds,
      progressionConfig,
      luxuryProgressionConfig,
      cloudAssets: cloudCatalog?.assets,
    });
    downloadBlob(backup, `true-or-dare-r${datasetRevisionRef.current}.todbackup.zip`);
    return `Đã xuất ${SYSTEM_CARDS.length - deletedSystemCardIds.length + customCards.length} thẻ từ trạng thái hiện tại trên thiết bị.`;
  };

  const handleCreateCloudBackup = async (): Promise<string> => {
    if (catalogSync.mode !== 'cloud') throw new Error('Cần kết nối cloud để tạo snapshot R2.');
    const result = await createCloudBackup();
    setCatalogSync((current) => ({
      ...current,
      lastBackupAt: new Date().toISOString(),
      message: `Đã tạo snapshot ${result.id}`,
    }));
    return 'Đã tạo snapshot thủ công trên R2.';
  };

  const handleImportCatalog = async (file: File): Promise<string> => {
    // A brand-new D1 catalog intentionally returns 503 until its first seed.
    // Do not gate the bootstrap import on an already-connected catalog; the
    // protected admin endpoint remains the source of truth for authorization.
    const bundle = await readCatalogZip(file);
    const dryRun = await importCloudBackup(bundle, { dryRun: true, replace: true });
    const total = SYSTEM_CARDS.length - dryRun.counts.deletedSystemCards + dryRun.counts.customCards;
    if (!window.confirm(
      `Dry-run hợp lệ: ${total} thẻ, ${dryRun.counts.assets} ảnh. Tiếp tục thay catalog hiện tại? Cloud sẽ tự tạo backup trước khi thay.`,
    )) return 'Đã kiểm tra backup; chưa thay đổi dữ liệu cloud.';
    await importCloudBackup(bundle, { dryRun: false, replace: true });
    const remote = await adoptCloudCatalog('Đã phục hồi backup và đồng bộ catalog mới');
    return `Đã phục hồi ${SYSTEM_CARDS.length - remote.counts.deletedSystemCards + remote.counts.customCards} thẻ.`;
  };

  /** Takes the cloud catalog, as it is now, into the app: after a restore or a content fix pack. */
  const adoptCloudCatalog = async (message: string) => {
    const remote = await fetchCloudCatalog();
    await catalogCache.put(remote);
    const hydrated = await hydrateCloudCatalogImages(remote);
    setCustomCards(hydrated.customCards);
    setEditedCards(hydrated.editedCards);
    setDeletedSystemCardIds(hydrated.deletedSystemCardIds);
    setProgressionConfig(hydrateProgressionConfig(hydrated.progressionConfig));
    setLuxuryProgressionConfig(hydrateLuxuryProgressionConfig(hydrated.luxuryProgressionConfig));
    setCloudCatalog(remote);
    datasetRevisionRef.current = remote.datasetRevision;
    setCatalogSync({
      mode: 'cloud',
      datasetRevision: remote.datasetRevision,
      updatedAt: remote.updatedAt,
      lastBackupAt: remote.lastBackupAt,
      message,
    });
    return remote;
  };

  /**
   * Admin "Gói sửa nội dung": an R2 snapshot first, then the ticked items one by one, each saved the
   * way the card editor saves it and checked against the catalog revision. The first error stops the
   * run; items already done are skipped, so running it again is safe. Waits for any save in progress.
   */
  const handleApplyContentFixes = (
    items: readonly ContentFixItem[],
    onProgress?: (done: number, total: number) => void,
  ): Promise<string> => {
    if (catalogSync.mode !== 'cloud') return Promise.reject(new Error('Cần kết nối cloud để áp dụng gói sửa.'));
    const run = async (): Promise<string> => {
      const backup = await createCloudBackup();
      const remote = await fetchCloudCatalog();
      let catalog: ContentFixCatalog = remote;
      let revision = remote.datasetRevision;
      let applied = 0;
      let skipped = 0;
      for (const [index, item] of items.entries()) {
        const step = planContentFix(item, catalog, SYSTEM_CARDS);
        try {
          if (step.kind === 'save') {
            revision = (await saveCloudCard(step.card, step.table, revision)).datasetRevision;
          } else if (step.kind === 'delete') {
            revision = (await deleteCloudCard(item.cardId, step.table, revision)).datasetRevision;
          }
        } catch (error) {
          await adoptCloudCatalog('Gói sửa đã dừng giữa chừng.').catch(() => undefined);
          const reason = error instanceof Error ? error.message : 'Lỗi không rõ.';
          throw new Error(`Dừng ở mục ${index + 1} (${item.cardId}): ${reason} Đã áp dụng ${applied} mục trước đó. Bản sao lưu trước khi sửa: ${backup.id}.`);
        }
        catalog = applyContentFixStep(catalog, item, step);
        if (step.kind === 'skip') skipped += 1;
        else applied += 1;
        onProgress?.(index + 1, items.length);
      }
      await adoptCloudCatalog(`Đã áp dụng gói sửa (${applied} mục).`);
      return `Đã áp dụng ${applied} mục${skipped ? `, bỏ qua ${skipped} mục đã có sẵn` : ''}. Bản sao lưu trước khi sửa: ${backup.id}.`;
    };
    const result = mutationQueueRef.current.then(run);
    mutationQueueRef.current = result.then(() => undefined, () => undefined);
    return result;
  };

  // Once a game was started from Setup, the first screen and the end of a game offer it again.
  const [lastSetupSaved, setLastSetupSaved] = useState(() => hasLastSetup());

  // Anonymous numbers for the admin's "Số liệu" page (playMetrics.ts): once per game,
  // never the couple's own cards, and nothing when they switched it off in Setup.
  const reportedGamesRef = useRef(new Set<number>());
  const favoritesAtStartRef = useRef<ReadonlySet<string>>(new Set());
  const reportGame = (endReason: PlayReportEnd, game: {
    startedAt: number | null;
    endedAt: number;
    resolutions: readonly CardResolutionEvent[];
    gameLength: GameSettings['gameLength'];
    playStyle?: GameSettings['playStyle'];
    /** Cards made favourite during the game, when that is known. */
    likedCardIds?: readonly string[];
  }) => {
    // A game where no card was played says nothing about the cards.
    if (appMode !== 'player' || game.startedAt === null || game.resolutions.length === 0) return;
    if (reportedGamesRef.current.has(game.startedAt)) return;
    reportedGamesRef.current.add(game.startedAt);
    const storage = deviceStorage();
    if (isPlayMetricsOff(storage)) return;
    const publicIds = new Set(allCards.map((card) => card.id));
    const ownIds = new Set(accountCatalog?.customCards.map((card) => card.id) ?? []);
    sendPlayReport(buildPlayReport({
      playStyle: game.playStyle === 'remix' ? 'remix' : 'classic',
      gameLength: game.gameLength,
      endReason,
      startedAt: game.startedAt,
      endedAt: game.endedAt,
      resolutions: game.resolutions,
      favoriteCardIds: game.likedCardIds,
      feedback: loadCardFeedback(storage),
      feedbackSince: game.startedAt,
      isPrivateCard: (id) => ownIds.has(id) || !publicIds.has(id),
    }));
  };
  /** The game on the table, as it is now. */
  const reportRunningGame = (endReason: PlayReportEnd, endedAt = Date.now()) => reportGame(endReason, {
    startedAt,
    endedAt,
    resolutions: cardResolutionEvents,
    gameLength: settings.gameLength,
    playStyle: settings.playStyle,
    likedCardIds: favorites.filter((id) => !favoritesAtStartRef.current.has(id)),
  });
  /** A game thrown away (a new game over a stored one, "Bỏ", logging out) was abandoned. */
  const reportDiscardedGame = () => {
    if (screen === 'game' && startedAt !== null && gameEndReason === null) {
      reportRunningGame('abandoned');
      return;
    }
    if (!savedGame) return;
    reportGame('abandoned', {
      startedAt: savedGame.startedAt,
      endedAt: savedGame.savedAt,
      resolutions: savedGame.cardResolutionEvents,
      gameLength: savedGame.settings.gameLength,
      playStyle: savedGame.settings.playStyle,
    });
  };

  // Start game handler
  const handleStartGame = (p1: Player, p2: Player, newSettings: GameSettings) => {
    reportDiscardedGame();
    favoritesAtStartRef.current = new Set(favorites);
    markLastSetup();
    setLastSetupSaved(true);
    setPlayer1(p1);
    setPlayer2(p2);
    setSettings(newSettings);
    setCurrentPlayerIndex(0);
    setCurrentRound(1);
    setOutfitStates(createGameOutfits(newSettings));
    setClothingRemovalEvents([]);
    setIntimacyPercent(0);
    setLuxuryIntimacyPercent(0);
    setIntimacyEvents([]);
    setJourneyPhase('standard');
    setSessionPositionCardIds([]);
    setPositionSessionStats({ ...EMPTY_POSITION_SESSION_STATS });
    setCardResolutionEvents([]);
    setPlayerRewards(createRewardStates());
    setPendingDifficultyBoosts([]);
    setRewardEvents([]);
    setStartedAt(Date.now());
    setGameEndReason(null);
    setShowSummary(false);
    forgetGame();
    setTablePlayHistory(loadPlayHistory(deviceStorage(), historyOwner));
    setGameId((id) => id + 1);
    setScreen('game');
  };

  /** Everything about a game that lives outside the table, as it was at some moment. */
  const putSession = (state: SessionCheckpoint) => {
    setPlayer1(state.player1);
    setPlayer2(state.player2);
    setSettings(state.settings);
    setCurrentPlayerIndex(state.currentPlayerIndex);
    setCurrentRound(state.currentRound);
    setOutfitStates(state.outfitStates);
    setClothingRemovalEvents(state.clothingRemovalEvents);
    setIntimacyPercent(state.intimacyPercent);
    setLuxuryIntimacyPercent(state.luxuryIntimacyPercent);
    setIntimacyEvents(state.intimacyEvents);
    setJourneyPhase(state.journeyPhase);
    setSessionPositionCardIds(state.sessionPositionCardIds);
    setPositionSessionStats(state.positionSessionStats);
    setCardResolutionEvents(state.cardResolutionEvents);
    setPlayerRewards(state.playerRewards);
    setPendingDifficultyBoosts(state.pendingDifficultyBoosts);
    setRewardEvents(state.rewardEvents);
    setStartedAt(state.startedAt);
  };

  /** Puts a saved game back on the table exactly where it stopped. */
  const handleResumeGame = (saved: SavedGameSession) => {
    favoritesAtStartRef.current = new Set(favorites);
    putSession(saved);
    setGameEndReason(null);
    setShowSummary(false);
    setShowClosing(false);
    setGameNavigationLocked(false);
    tableSnapshotRef.current = saved.table;
    setResumeSnapshot(saved.table);
    setSavedGame(null);
    setTablePlayHistory(loadPlayHistory(deviceStorage(), historyOwner));
    setGameId((id) => id + 1);
    setScreen('game');
  };

  const resumableGame = savedGame
    && playerSession?.loggedIn
    && belongsToCurrentPlayer(savedGame, coupleSession?.loggedIn ? coupleSession.coupleName : null)
    ? savedGame
    : null;

  // A refresh in the same tab goes straight back to the table.
  const autoResumeRef = useRef(appMode === 'player' && readTabFlag(GAME_TAB_KEY));
  useEffect(() => {
    if (!autoResumeRef.current || playerSession === null) return;
    if (!playerSession.loggedIn) return;
    autoResumeRef.current = false;
    if (resumableGame && screen === 'intro') handleResumeGame(resumableGame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerSession, coupleSession]);

  /** After a crash: back to the first screen, where the saved game can be continued or dropped. */
  const handleLeaveBrokenGame = () => {
    setGameNavigationLocked(false);
    setShowSummary(false);
    setGameEndReason(null);
    setSavedGame(loadGameSession());
    setScreen('intro');
  };

  /** After a crash: the last saved turn. */
  const handleRecoverGame = () => {
    const session = loadGameSession();
    if (session) handleResumeGame(session);
    else handleLeaveBrokenGame();
  };

  // Turn rotation
  const handleNextTurn = () => {
    setCurrentPlayerIndex((prev) => (prev === 0 ? 1 : 0));
    setCurrentRound((prev) => prev + 1);
  };

  /** The same couple and setup again, without Setup (they ticked 18+ on the card). */
  const handleReplaySetup = () => {
    setShowClosing(false);
    handleStartGame(
      { ...player1, completedCount: 0, skippedCount: 0 },
      { ...player2, completedCount: 0, skippedCount: 0 },
      settings,
    );
  };

  // Restart new session
  const handleRestartSession = () => {
    // "Bỏ ván, chơi lại" while the game is still running.
    if (gameEndReason === null) reportRunningGame('abandoned');
    setPlayer1((prev) => ({ ...prev, completedCount: 0, skippedCount: 0 }));
    setPlayer2((prev) => ({ ...prev, completedCount: 0, skippedCount: 0 }));
    setCurrentPlayerIndex(0);
    setCurrentRound(1);
    setOutfitStates(createGameOutfits(settings));
    setClothingRemovalEvents([]);
    setIntimacyPercent(0);
    setLuxuryIntimacyPercent(0);
    setIntimacyEvents([]);
    setJourneyPhase('standard');
    setSessionPositionCardIds([]);
    setPositionSessionStats({ ...EMPTY_POSITION_SESSION_STATS });
    setCardResolutionEvents([]);
    setPlayerRewards(createRewardStates());
    setPendingDifficultyBoosts([]);
    setRewardEvents([]);
    setStartedAt(null);
    setShowSummary(false);
    setGameEndReason(null);
    forgetGame();
    setScreen('setup');
  };

  const handleFinishGame = (reason: GameEndReason) => {
    forgetGame();
    finishedAtRef.current = Date.now();
    setGameEndReason(reason);
    setJournalSaved(false);
    // A game that barely started ends without ceremony.
    if (reason !== 'manual' || player1.completedCount + player2.completedCount >= CLOSING_MIN_CARDS) setShowClosing(true);
    else setShowSummary(true);
  };

  /** The couple's journal: only what they chose to keep, only on this device. */
  const finishedAtRef = useRef(0);

  /**
   * Xoay vòng: the cards of a finished game wait a few games before they are likely again.
   * Kept on this device; an account also keeps it on the server, so its devices rotate alike.
   */
  const recordedGamesRef = useRef(new Set<number>());
  const recordPlayedGame = () => {
    if (appMode !== 'player' || startedAt === null || recordedGamesRef.current.has(startedAt)) return;
    const cards = cardsOfGame(cardResolutionEvents);
    if (cards.length === 0) return;
    recordedGamesRef.current.add(startedAt);
    const storage = deviceStorage();
    const before = loadPlayHistory(storage, historyOwner);
    savePlayHistory(storage, recordGamePlayed(before, cards), historyOwner);
    if (!coupleSession?.loggedIn) return;
    const accountOwner = historyOwner;
    void syncCoupleUnlockedCards(unlockedCardIdsRef.current, { playHistory: before, gameCardIds: cards }).then((result) => {
      if (result?.playHistory) savePlayHistory(storage, hydratePlayHistory(result.playHistory), accountOwner);
    });
  };

  // Sent after the render that ends the game, so the last card's result is in.
  useEffect(() => {
    if (gameEndReason === null) return;
    reportRunningGame(gameEndReason, finishedAtRef.current || Date.now());
    recordPlayedGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameEndReason]);

  const [journal, setJournal] = useState<JournalEntry[]>([]);
  useEffect(() => {
    if (appMode === 'player' && playerSession !== null) setJournal(loadJournal(owner));
  }, [appMode, playerSession, owner]);

  const highlights = useMemo(
    () => (showClosing ? pickHighlights(allCards, cardResolutionEvents, clothingRemovalEvents) : []),
    [showClosing, allCards, cardResolutionEvents, clothingRemovalEvents],
  );

  const handleCloseRitual = (result: ClosingResult | null) => {
    setShowClosing(false);
    setShowSummary(true);
    if (!result || gameEndReason === null) return;
    const finishedAt = finishedAtRef.current || Date.now();
    const saved = addJournalEntry({
      id: `game-${finishedAt}`,
      owner,
      finishedAt,
      minutes: getGameMinutes(startedAt, finishedAt),
      endReason: gameEndReason,
      players: [
        { name: player1.name, avatar: player1.avatar },
        { name: player2.name, avatar: player2.avatar },
      ],
      intimacyPercent,
      luxuryPercent: luxuryIntimacyPercent,
      cardsCompleted: player1.completedCount + player2.completedCount,
      garmentsRemoved: clothingRemovalEvents.filter((event) => event.action === 'removed').length,
      positionsCompleted: positionSessionStats.completed,
      moments: result.moments,
      notes: result.notes,
    });
    setJournal(loadJournal(owner));
    setJournalSaved(saved);
    if (!saved) setStorageError('Chưa lưu được nhật ký: trình duyệt không cho lưu trên máy này.');
  };

  const handleReturnHome = () => {
    forgetGame();
    setShowSummary(false);
    setShowClosing(false);
    setGameEndReason(null);
    setScreen('intro');
  };

  const signInCouple = async (coupleName: string, pin: string) => {
    try { sessionStorage.removeItem('tod_deliberate_logout'); } catch {}
    // A guest's cards join the account; cards of another account stay with that account.
    const session = await loginCouple(coupleName, pin, coupleSession?.loggedIn ? [] : unlockedCardIds);
    setCoupleSession(session);
    setPlayerSession({ loggedIn: true, displayName: session.coupleName });
    setUnlockedCardIds(Array.isArray(session.unlockedCardIds) ? session.unlockedCardIds : []);
    setUnlockSyncPending(false);
    if (session.playHistory && session.coupleId) {
      const storage = deviceStorage();
      savePlayHistory(
        storage,
        mergePlayHistory(loadPlayHistory(storage, session.coupleId), hydratePlayHistory(session.playHistory)),
        session.coupleId,
      );
    }
    // A temporary PIN from the admin: the account box opens at "Đổi mã PIN".
    if (session.mustChangePin) setShowAccountModal(true);
  };

  const createCouple = async (coupleName: string, pin: string) => {
    try { sessionStorage.removeItem('tod_deliberate_logout'); } catch {}
    const session = await registerCouple(coupleName, pin);
    setCoupleSession(session);
    setPlayerSession({ loggedIn: true, displayName: session.coupleName });
    setUnlockedCardIds([]);
    setUnlockSyncPending(false);
  };

  const handleLogout = async () => {
    try {
      sessionStorage.setItem('tod_deliberate_logout', 'true');
    } catch {}
    await logoutCouple();
    await logoutPlayer().catch(() => undefined);
    setCoupleSession(null);
    applyAccountCatalogState(null);
    setAccountDeckMessage(null);
    setPlayerSession({ loggedIn: false });
    setUnlockedCardIds([]);
    try { localStorage.setItem(STORAGE_KEYS.UNLOCKED_CARDS, JSON.stringify([])); } catch {}
    setUnlockSyncPending(false);
    writeTabFlag(GUEST_TAB_KEY, false);
    reportDiscardedGame();
    forgetGame();
    setShowAccountModal(false);
    setForceShowLoginScreen(false);
    setScreen('intro');
  };

  // The welcome cards: once per page load (a reload shows them again), on the first screen, never
  // over a game to resume. A load that goes elsewhere first (the table after a refresh) or finds a
  // game to resume skips them, so they do not pop up later when the couple comes back here.
  const showWelcome = welcomeWanted && appMode === 'player' && Boolean(playerSession?.loggedIn)
    && !forceShowLoginScreen && screen === 'intro' && !resumableGame && !quickHidden
    && !showRules && !showJournal && !showAccountModal;
  useEffect(() => {
    if (welcomeWanted && (screen !== 'intro' || resumableGame)) setWelcomeWanted(false);
  }, [welcomeWanted, screen, resumableGame]);
  // One extra history entry catches the Back button (and the phone's back
  // gesture): it closes what is open or asks first, instead of leaving the site.
  const overlayOpen = showWelcome || showRules || showAccountModal || showJournal || (showSummary && gameEndReason === null);
  const guardBack = appMode === 'player' && Boolean(playerSession?.loggedIn) && (screen !== 'intro' || overlayOpen);
  const guardBackRef = useRef(false);
  guardBackRef.current = guardBack;
  const removingGuardRef = useRef(false);
  useEffect(() => {
    if (appMode !== 'player') return;
    const guarded = Boolean(window.history.state?.todGuard);
    if (guardBack && !guarded) {
      window.history.pushState({ todGuard: true }, '');
    } else if (!guardBack && guarded && !removingGuardRef.current) {
      // Back on the first screen: one Back should leave again.
      removingGuardRef.current = true;
      window.history.back();
    }
  }, [appMode, guardBack]);
  const handleBackRef = useRef<() => void>(() => {});
  handleBackRef.current = () => {
    if (showWelcome) setWelcomeWanted(false);
    else if (showRules) setShowRules(false);
    else if (showJournal) setShowJournal(false);
    else if (showClosing) setClosingBackId((id) => id + 1);
    else if (showAccountModal) setShowAccountModal(false);
    else if (showSummary && gameEndReason === null) setShowSummary(false);
    else if (screen === 'collection') setScreen(collectionReturnScreen);
    else if (screen === 'setup') setScreen('intro');
    else if (screen === 'game' && gameEndReason === null) setEndRequestId((id) => id + 1);
    else if (screen === 'game') handleReturnHome();
  };
  useEffect(() => {
    if (appMode !== 'player') return;
    const onPopState = () => {
      if (removingGuardRef.current) removingGuardRef.current = false;
      else handleBackRef.current();
      // Still inside the app: keep catching the next Back.
      window.setTimeout(() => {
        if (guardBackRef.current && !window.history.state?.todGuard) {
          window.history.pushState({ todGuard: true }, '');
        }
      }, 0);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [appMode]);

  const keepGameMounted = gameIsOpen;

  if (appMode === 'player' && playerSession === null) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#12090f] text-sm text-rose-200" role="status">
        Đang kiểm tra phiên người chơi…
      </div>
    );
  }

  if (appMode === 'developer') {
    return (
      <div className="relative min-h-screen overflow-x-hidden supports-[overflow:clip]:overflow-x-clip">
        <ParticleBackground />
        <Suspense fallback={<div className="relative z-10 grid min-h-screen place-items-center text-sm text-amber-100">Đang mở trang quản trị…</div>}>
          <AdminDashboard
            cards={allCards}
            favorites={favorites}
            onToggleFavorite={handleToggleFavorite}
            unlockedCardIds={unlockedCardIds}
            onAddCustomCard={handleAddCustomCard}
            onUpdateCard={handleUpdateCard}
            onDeleteCard={handleDeleteCard}
            progressionConfig={progressionConfig}
            onProgressionConfigChange={handleProgressionConfigChange}
            luxuryProgressionConfig={luxuryProgressionConfig}
            onLuxuryProgressionConfigChange={handleLuxuryProgressionConfigChange}
            catalogSync={catalogSync}
            playerStats={adminPlayerStats}
            onExportCatalog={handleExportCatalog}
            onImportCatalog={handleImportCatalog}
            onCreateCloudBackup={handleCreateCloudBackup}
            onApplyContentFixes={handleApplyContentFixes}
          />
        </Suspense>
      </div>
    );
  }

  if (forceShowLoginScreen || (appMode === 'player' && !playerSession?.loggedIn)) {
    return (
      <PlayerLoginScreen
        initialError={playerSessionError}
        onLogin={async (displayName) => {
          try { sessionStorage.removeItem('tod_deliberate_logout'); } catch {}
          const session = await loginPlayer(displayName);
          setPlayerSession(session);
          setForceShowLoginScreen(false);
          setPlayerSessionError(null);
        }}
        onCoupleLogin={async (coupleName, pin) => {
          await signInCouple(coupleName, pin);
          setForceShowLoginScreen(false);
          setPlayerSessionError(null);
        }}
        onCoupleRegister={async (coupleName, pin) => {
          await createCouple(coupleName, pin);
          setForceShowLoginScreen(false);
          setPlayerSessionError(null);
        }}
        onSkip={() => {
          writeTabFlag(GUEST_TAB_KEY, true);
          setForceShowLoginScreen(false);
          setPlayerSession({ loggedIn: true, displayName: 'Khách' });
        }}
      />
    );
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden supports-[overflow:clip]:overflow-x-clip">
      {/* Romantic Ambient Particle Background */}
      <ParticleBackground heat={screen === 'game' ? (journeyPhase === 'standard' ? intimacyPercent / 100 : 1) : 0} />

      {/* Main Screen Views */}
      <main className="relative z-10">
        {screen === 'intro' && (
          <div key="intro" className="screen-enter">
          <IntroScreen
            mode={appMode}
            coupleName={coupleSession?.coupleName}
            unlockedCount={unlockedCardIds.length}
            onOpenLogin={() => setForceShowLoginScreen(true)}
            onOpenAccountModal={() => setShowAccountModal(true)}
            onStart={() => setScreen('setup')}
            onOpenCollection={() => openCollection('intro')}
            onOpenRules={() => setShowRules(true)}
            savedGame={resumableGame}
            onResume={() => { if (resumableGame) handleResumeGame(resumableGame); }}
            onDiscardSavedGame={() => {
              reportDiscardedGame();
              forgetGame();
            }}
            journalCount={journal.length}
            onOpenJournal={() => setShowJournal(true)}
            lastSetup={lastSetupSaved ? { player1, player2, settings } : null}
            onQuickStart={handleReplaySetup}
            outfits={settings.outfits}
            covered={overlayOpen}
          />
          </div>
        )}

        {screen === 'setup' && (
          <div key="setup" className="screen-enter">
          <SetupScreen
            initialPlayer1={player1}
            initialPlayer2={player2}
            initialSettings={settings}
            coupleName={coupleSession?.coupleName}
            unlockedCount={unlockedCardIds.length}
            onOpenAccountModal={() => setShowAccountModal(true)}
            onLogout={handleLogout}
            onBack={() => setScreen('intro')}
            onOpenRules={() => setShowRules(true)}
            onStartGame={handleStartGame}
          />
          </div>
        )}

        {keepGameMounted && (
          <div className="screen-fade" hidden={screen !== 'game'} aria-hidden={screen !== 'game' || undefined}>
            <ErrorBoundary
              key={gameId}
              fallback={(
                <div className="mx-auto grid min-h-[80svh] max-w-md place-items-center px-4 text-center">
                  <div className="rounded-3xl border border-rose-300/25 bg-[#1a0b11]/95 p-6 text-white">
                    <h2 className="font-serif-romantic text-2xl font-bold">Bàn chơi gặp trục trặc</h2>
                    <p className="mt-2 text-sm leading-relaxed text-neutral-300">
                      Ván của hai bạn đã được lưu. Khôi phục để chơi tiếp từ lượt gần nhất.
                    </p>
                    <div className="mt-5 grid gap-2 sm:grid-cols-2">
                      <button type="button" onClick={handleLeaveBrokenGame} className="min-h-11 rounded-full border border-white/15 px-4 text-sm font-semibold">Về trang đầu</button>
                      <button type="button" onClick={handleRecoverGame} className="min-h-11 rounded-full bg-gold-gradient px-4 text-sm font-bold text-neutral-950">Khôi phục ván</button>
                    </div>
                  </div>
                </div>
              )}
            >
            <GameTable
            key={gameId}
            initialSnapshot={resumeSnapshot}
            onSnapshot={handleTableSnapshot}
            endRequestId={endRequestId}
            player1={player1}
            player2={player2}
            currentPlayerIndex={currentPlayerIndex}
            currentRound={currentRound}
            settings={settings}
            outfitStates={outfitStates}
            availableCards={availableCards}
            favorites={favorites}
            onToggleFavorite={handleToggleFavorite}
            onOpenCollection={() => openCollection('game')}
            onOpenRules={() => setShowRules(true)}
            onOpenSummary={() => {
              setGameEndReason(null);
              setShowSummary(true);
            }}
            coupleName={coupleSession?.coupleName}
            onOpenAccountModal={() => setShowAccountModal(true)}
            onFinishGame={handleFinishGame}
            isSuspended={screen !== 'game' || showRules || showSummary || showClosing || showAccountModal}
            concealed={quickHidden || tabHidden}
            onQuickHide={canQuickHide ? () => setQuickHidden(true) : undefined}
            guideRequestId={guideRequestId}
            onCheckpoint={getCheckpoint}
            onRestoreCheckpoint={putSession}
            onNavigationLockChange={setGameNavigationLocked}
            onUpdatePlayers={(p1, p2) => {
              setPlayer1(p1);
              setPlayer2(p2);
            }}
            onUpdateOutfits={setOutfitStates}
            onAddClothingRemovalEvent={(event) => {
              setClothingRemovalEvents((events) => [...events, event]);
            }}
            unlockedCardIds={unlockedCardIds}
            playHistory={tablePlayHistory}
            onUnlockCard={handleUnlockCard}
            onNextTurn={handleNextTurn}
            progressionConfig={progressionConfig}
            luxuryProgressionConfig={luxuryProgressionConfig}
            intimacyPercent={intimacyPercent}
            luxuryIntimacyPercent={luxuryIntimacyPercent}
            journeyPhase={journeyPhase}
            sessionPositionCardIds={sessionPositionCardIds}
            onIntimacyPercentChange={setIntimacyPercent}
            onLuxuryIntimacyPercentChange={setLuxuryIntimacyPercent}
            onAddIntimacyEvents={(events) => setIntimacyEvents((current) => [...current, ...events])}
            onJourneyPhaseChange={setJourneyPhase}
            onDrawPositionCard={() => setPositionSessionStats(recordPositionDraw)}
            onOpenPositionCard={() => setPositionSessionStats(recordPositionOpen)}
            onSessionPositionCardIdsChange={setSessionPositionCardIds}
            playerRewards={playerRewards}
            pendingDifficultyBoosts={pendingDifficultyBoosts}
            onPlayerRewardsChange={setPlayerRewards}
            onPendingDifficultyBoostsChange={setPendingDifficultyBoosts}
            onAddRewardEvent={(event) => setRewardEvents((events) => [...events, event])}
            onAddCardResolutionEvent={(event) => {
              setCardResolutionEvents((events) => appendCardResolutionEvent(events, event));
              setPositionSessionStats((stats) => applyPositionResolution(stats, event));
            }}
          />
          </ErrorBoundary>
          </div>
        )}

        {screen === 'collection' && (
          <div className="screen-fade">
          <Suspense fallback={<div className="grid min-h-screen place-items-center text-sm text-rose-200">Đang mở Bộ sưu tập…</div>}>
            <CardCollection
            cards={playerCards}
            mode={appMode}
            unlockedCardIds={!accountCatalog
              ? unlockedCardIds
              : [...unlockedCardIds, ...accountCatalog.customCards.map((card) => card.id)]}
            backDestination={collectionReturnScreen === 'game' ? 'game' : 'home'}
            favorites={favorites}
            onToggleFavorite={handleToggleFavorite}
            onAddCustomCard={accountCatalog ? handleAccountAddCard : undefined}
            onUpdateCard={accountCatalog ? handleAccountUpdateCard : undefined}
            onDeleteCard={accountCatalog ? handleAccountDeleteCard : undefined}
            accountDeck={accountCatalog ? {
              ownCardIds: accountCatalog.customCards.map((card) => card.id),
              hiddenCards: hiddenAccountCards,
              onRestoreCard: handleAccountRestoreCard,
              onResetToDefault: handleAccountResetDeck,
              statusMessage: accountDeckMessage,
            } : undefined}
            progressionConfig={progressionConfig}
            luxuryProgressionConfig={luxuryProgressionConfig}
            coupleName={coupleSession?.coupleName}
            onOpenAccountModal={() => setShowAccountModal(true)}
            onBack={() => setScreen(collectionReturnScreen)}
          />
          </Suspense>
          </div>
        )}
      </main>

      {showClosing && (
        <ClosingRitual
          players={[player1, player2]}
          highlights={highlights}
          backRequestId={closingBackId}
          onFinish={handleCloseRitual}
        />
      )}

      {/* Summary Stats Modal */}
      {showSummary && (
        <SummaryModal
          player1={player1}
          player2={player2}
          totalRounds={currentRound}
          favoritesCount={favorites.length}
          outfitStates={outfitStates}
          removalEvents={clothingRemovalEvents}
          intimacyPercent={intimacyPercent}
          luxuryIntimacyPercent={luxuryIntimacyPercent}
          intimacyEvents={intimacyEvents}
          positionSessionStats={positionSessionStats}
          cardResolutionEvents={cardResolutionEvents}
          journeyPhase={journeyPhase}
          playerRewards={playerRewards}
          rewardEvents={rewardEvents}
          onRestart={handleRestartSession}
          onReplay={handleReplaySetup}
          onClose={() => {
            if (!gameEndReason) setShowSummary(false);
          }}
          onHome={handleReturnHome}
          terminal={gameEndReason !== null}
          endReason={gameEndReason}
          journalSaved={gameEndReason !== null && journalSaved}
          markedCount={countCardFeedbackSince(loadCardFeedback(deviceStorage()), startedAt)}
        />
      )}

      <AnimatePresence>
        {showRules && (
          <RulesModal
            inGame={screen === 'game'}
            onClose={() => setShowRules(false)}
            onShowGuide={screen === 'game' ? () => {
              setShowRules(false);
              setGuideRequestId((id) => id + 1);
            } : undefined}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showWelcome && <WelcomeTour key="welcome" onClose={() => setWelcomeWanted(false)} />}
      </AnimatePresence>

      <AnimatePresence>
        {showJournal && (
          <JournalModal
            entries={journal}
            onDelete={(id) => {
              deleteJournalEntry(id);
              setJournal(loadJournal(owner));
            }}
            onClose={() => setShowJournal(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showAccountModal && (
          <CoupleAccountModal
            coupleSession={coupleSession}
            unlockedCardIds={unlockedCardIds}
            onLogin={signInCouple}
            onRegister={createCouple}
            onLogout={handleLogout}
            gameInProgress={gameIsRunning}
            unlockSyncPending={unlockSyncPending}
            onClose={() => setShowAccountModal(false)}
            onRefreshUnlocked={(cards) => {
              setUnlockedCardIds(cards);
              setUnlockSyncPending(false);
            }}
          />
        )}
      </AnimatePresence>

      {storageError && (
        <div role="alert" className="fixed bottom-4 left-1/2 z-[90] flex w-[min(92vw,34rem)] -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border border-rose-300/35 bg-[#1a0b11]/95 px-4 py-3 text-xs text-rose-100 shadow-2xl">
          <span>{storageError}</span>
          <button type="button" onClick={() => setStorageError(null)} className="min-h-10 shrink-0 rounded-full border border-white/15 px-3 font-semibold">Đóng</button>
        </div>
      )}

      {quickHidden && <QuickHide onReturn={() => setQuickHidden(false)} />}
      <DarkRoomVeil />
    </div>
  );
}
