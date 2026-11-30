/**
 * The game screen: everything about a game that lives outside the table, as the web's App.tsx
 * keeps it (truth-or-dare-for-couples/src/App.tsx): the session state, saving it after each change
 * so a closed app continues where it stopped, quick hide, and the end (closing ritual, journal,
 * summary).
 */
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AppState, BackHandler } from 'react-native';
import { Stack, useIsFocused, useRouter } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import { AppShell } from '@/components/AppShell';
import { RulesModal } from '@/components/RulesModal';
import { SummaryModal } from '@/components/SummaryModal';
import { ClosingRitual, type ClosingResult } from '@/components/ClosingRitual';
import { QuickHide } from '@/components/game/QuickHide';
import { GameTable } from '@/screens/GameTable';
import { useAppData } from '@/state/AppData';
import type { CardResolutionEvent, GameEndReason } from '@/shared/types';
import { createGameOutfits } from '@/shared/utils/wardrobe';
import { getCardDeck } from '@/shared/utils/progression';
import { createRewardStates } from '@/shared/utils/rewards';
import {
  EMPTY_POSITION_SESSION_STATS,
  appendCardResolutionEvent,
  applyPositionResolution,
  recordPositionDraw,
  recordPositionOpen,
} from '@/shared/utils/gameResolution';
import {
  clearGameSession,
  loadGameSession,
  saveGameSession,
  type SessionCheckpoint,
  type TableSnapshot,
} from '@/shared/utils/gameSession';
import { addJournalEntry, getGameMinutes, pickHighlights } from '@/shared/utils/gameJournal';
import { soundEngine } from '@/utils/audio';
import { reportDiscardedGame, reportGame } from '@/utils/playReports';
import type { PlayReportEnd } from '@/shared/utils/playMetrics';
import { markLastSetup } from '@/shared/data/gameOptions';
import { cardsOfGame, loadPlayHistory, recordGamePlayed, savePlayHistory, type PlayHistory } from '@/shared/utils/playHistory';
import { countCardFeedbackSince, loadCardFeedback } from '@/shared/utils/cardFeedback';
import { deviceStorage } from '@/platform/deviceStorage';

/** A game stopped by hand before this many cards ends without the closing ritual. */
const CLOSING_MIN_CARDS = 5;

export default function GameScreen() {
  const router = useRouter();
  const focused = useIsFocused();
  const reduceMotion = Boolean(useReducedMotion());
  const data = useAppData();
  const { takeGameStart, requestGameStart, setGameOpen, setPlayers, setSettings, unlockCard, toggleFavorite } = data;

  // How this game starts: new from Setup, or the saved one. Opened directly (a reload on the
  // web), the saved game continues if there is one.
  const [start] = useState(() => {
    const requested = takeGameStart();
    if (requested?.kind === 'resume') return { saved: requested.saved };
    if (requested?.kind === 'new') return { saved: null };
    const saved = loadGameSession();
    return saved ? { saved } : null;
  });

  const [session, setSession] = useState<SessionCheckpoint>(() => {
    if (start?.saved) {
      const { table: _table, ...checkpoint } = start.saved;
      void _table;
      return checkpoint;
    }
    return {
      owner: null,
      player1: data.player1,
      player2: data.player2,
      settings: data.settings,
      currentPlayerIndex: 0,
      currentRound: 1,
      outfitStates: createGameOutfits(data.settings),
      clothingRemovalEvents: [],
      intimacyPercent: 0,
      luxuryIntimacyPercent: 0,
      intimacyEvents: [],
      journeyPhase: 'standard',
      sessionPositionCardIds: [],
      positionSessionStats: { ...EMPTY_POSITION_SESSION_STATS },
      cardResolutionEvents: [],
      playerRewards: createRewardStates(),
      pendingDifficultyBoosts: [],
      rewardEvents: [],
      startedAt: Date.now(),
    };
  });
  const [resumeSnapshot] = useState<TableSnapshot | null>(() => start?.saved?.table ?? null);
  const [gameEndReason, setGameEndReason] = useState<GameEndReason | null>(null);
  const [showSummary, setShowSummary] = useState(false);
  const [showClosing, setShowClosing] = useState(false);
  const [closingBackId, setClosingBackId] = useState(0);
  const [journalSaved, setJournalSaved] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [quickHidden, setQuickHidden] = useState(false);
  const [appHidden, setAppHidden] = useState(false);
  const [guideRequestId, setGuideRequestId] = useState(0);
  const [endRequestId, setEndRequestId] = useState(0);
  const [navigationLocked, setNavigationLocked] = useState(false);

  // Nothing to play: back to the first screen.
  useEffect(() => {
    if (!start) router.replace('/');
  }, [start, router]);

  // Anonymous numbers for the admin (utils/playReports.ts): only cards of the shared catalog.
  const publicCardIds = useMemo(() => new Set(data.allCards.map((card) => card.id)), [data.allCards]);
  // "Thích" counts the cards made favourite during this game only.
  const [favoritesAtStart] = useState(() => new Set(data.favorites));
  // Xoay vòng: the cards of the last games, read once when the game starts (shared/utils/playHistory.ts).
  // The app has no accounts yet, so the history is the device's own, as for a guest on the web.
  const [playHistory] = useState<PlayHistory>(() => loadPlayHistory(deviceStorage(), null));
  const recordedGameRef = useRef(false);
  const recordPlayedGame = () => {
    if (recordedGameRef.current) return;
    const cards = cardsOfGame(session.cardResolutionEvents);
    if (cards.length === 0) return;
    recordedGameRef.current = true;
    const storage = deviceStorage();
    savePlayHistory(storage, recordGamePlayed(loadPlayHistory(storage, null), cards), null);
  };

  // A new game starts with nothing saved from the last one; a stored game it replaces was abandoned.
  // From the first new game on, the first screen offers this setup again ("Chơi như lần trước").
  useEffect(() => {
    if (!start || start.saved) return;
    reportDiscardedGame(loadGameSession(), publicCardIds);
    clearGameSession();
    markLastSetup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start]);

  const patch = useCallback(<K extends keyof SessionCheckpoint>(key: K, value: SessionCheckpoint[K] | ((current: SessionCheckpoint[K]) => SessionCheckpoint[K])) => {
    setSession((current) => ({
      ...current,
      [key]: typeof value === 'function' ? (value as (current: SessionCheckpoint[K]) => SessionCheckpoint[K])(current[key]) : value,
    }));
  }, []);

  // The players' names and avatars stay remembered, as on the web.
  useEffect(() => {
    setPlayers(session.player1, session.player2);
  }, [session.player1, session.player2, setPlayers]);

  useEffect(() => {
    setGameOpen(true);
    return () => setGameOpen(false);
  }, [setGameOpen]);

  // ----- Saving: a closed or crashed app continues at the last turn. -----
  const gameIsRunning = gameEndReason === null && start !== null;
  const sessionRef = useRef(session);
  const tableSnapshotRef = useRef<TableSnapshot | null>(resumeSnapshot);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const canSaveRef = useRef(false);
  useLayoutEffect(() => {
    sessionRef.current = session;
    canSaveRef.current = gameIsRunning && !navigationLocked;
  });

  const persistGame = useCallback(() => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    if (!canSaveRef.current || !tableSnapshotRef.current) return;
    saveGameSession({ ...sessionRef.current, table: tableSnapshotRef.current });
  }, []);
  // The table and this screen change in the same moment; saving a little later catches both.
  const scheduleGameSave = useCallback(() => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(persistGame, 250);
  }, [persistGame]);
  const handleTableSnapshot = useCallback((snapshot: TableSnapshot) => {
    tableSnapshotRef.current = snapshot;
    scheduleGameSave();
  }, [scheduleGameSave]);
  useEffect(() => {
    if (gameIsRunning) scheduleGameSave();
  }, [gameIsRunning, navigationLocked, session, scheduleGameSave]);

  const forgetGame = useCallback(() => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    tableSnapshotRef.current = null;
    clearGameSession();
  }, []);

  // Leaving the app saves at once, and nothing of the game stays visible in the app switcher.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      setAppHidden(state !== 'active');
      if (state !== 'active') persistGame();
    });
    return () => subscription.remove();
  }, [persistGame]);

  useEffect(() => {
    soundEngine.setSilenced(quickHidden);
    return () => soundEngine.setSilenced(false);
  }, [quickHidden]);

  const getCheckpoint = useCallback(() => sessionRef.current, []);
  const putSession = useCallback((state: SessionCheckpoint) => setSession(state), []);

  // ----- The end of a game. -----
  const finishedAtRef = useRef(0);
  const reportThisGame = (endReason: PlayReportEnd, endedAt = Date.now()) => reportGame(endReason, {
    startedAt: session.startedAt,
    endedAt,
    resolutions: session.cardResolutionEvents,
    gameLength: session.settings.gameLength,
    playStyle: session.settings.playStyle,
    likedCardIds: data.favorites.filter((id) => !favoritesAtStart.has(id)),
  }, publicCardIds);
  // Sent after the render that ends the game, so the last card's result is in.
  useEffect(() => {
    if (gameEndReason === null) return;
    reportThisGame(gameEndReason, finishedAtRef.current || Date.now());
    recordPlayedGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameEndReason]);
  const handleFinishGame = (reason: GameEndReason) => {
    forgetGame();
    finishedAtRef.current = Date.now();
    setGameEndReason(reason);
    setJournalSaved(false);
    // A game that barely started ends without ceremony.
    if (reason !== 'manual' || session.player1.completedCount + session.player2.completedCount >= CLOSING_MIN_CARDS) setShowClosing(true);
    else setShowSummary(true);
  };

  const highlights = useMemo(
    () => (showClosing ? pickHighlights(data.allCards, session.cardResolutionEvents, session.clothingRemovalEvents) : []),
    [showClosing, data.allCards, session.cardResolutionEvents, session.clothingRemovalEvents],
  );

  const handleCloseRitual = (result: ClosingResult | null) => {
    setShowClosing(false);
    setShowSummary(true);
    if (!result || gameEndReason === null) return;
    const finishedAt = finishedAtRef.current || Date.now();
    const saved = addJournalEntry({
      id: `game-${finishedAt}`,
      owner: session.owner,
      finishedAt,
      minutes: getGameMinutes(session.startedAt, finishedAt),
      endReason: gameEndReason,
      players: [
        { name: session.player1.name, avatar: session.player1.avatar },
        { name: session.player2.name, avatar: session.player2.avatar },
      ],
      intimacyPercent: session.intimacyPercent,
      luxuryPercent: session.luxuryIntimacyPercent,
      cardsCompleted: session.player1.completedCount + session.player2.completedCount,
      garmentsRemoved: session.clothingRemovalEvents.filter((event) => event.action === 'removed').length,
      positionsCompleted: session.positionSessionStats.completed,
      moments: result.moments,
      notes: result.notes,
    });
    setJournalSaved(saved);
  };

  const handleReturnHome = () => {
    forgetGame();
    router.replace('/');
  };
  const handleRestartSession = () => {
    // "Bỏ ván, chơi lại" while the game is still running.
    if (gameEndReason === null) reportThisGame('abandoned');
    forgetGame();
    router.replace('/setup');
  };
  /** "Chơi lại như cũ": the same couple and setup, without Setup (they ticked 18+ in the summary). */
  const handleReplaySetup = () => {
    forgetGame();
    setPlayers(
      { ...session.player1, completedCount: 0, skippedCount: 0 },
      { ...session.player2, completedCount: 0, skippedCount: 0 },
    );
    setSettings(session.settings);
    requestGameStart({ kind: 'new' });
    // A new game screen in place of this one, so everything on the table starts afresh.
    router.replace('/game');
  };

  // Android Back: closes what is open, or asks before leaving the game.
  useEffect(() => {
    if (!focused) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (quickHidden) return true;
      if (showRules) setShowRules(false);
      else if (showClosing) setClosingBackId((id) => id + 1);
      else if (showSummary && gameEndReason === null) setShowSummary(false);
      else if (gameEndReason === null) setEndRequestId((id) => id + 1);
      else handleReturnHome();
      return true;
    });
    return () => subscription.remove();
  });

  if (!start) return <AppShell>{null}</AppShell>;

  const availableCards = data.playerCards.filter(
    (card) => getCardDeck(card) === 'position' || session.settings.levels.includes(card.level),
  );

  return (
    <AppShell>
      <Stack.Screen options={{ gestureEnabled: false }} />
      <GameTable
        initialSnapshot={resumeSnapshot}
        onSnapshot={handleTableSnapshot}
        endRequestId={endRequestId}
        player1={session.player1}
        player2={session.player2}
        currentPlayerIndex={session.currentPlayerIndex}
        currentRound={session.currentRound}
        settings={session.settings}
        outfitStates={session.outfitStates}
        availableCards={availableCards}
        favorites={data.favorites}
        onToggleFavorite={toggleFavorite}
        onOpenCollection={() => router.push('/collection')}
        onOpenRules={() => setShowRules(true)}
        onOpenSummary={() => {
          setGameEndReason(null);
          setShowSummary(true);
        }}
        onFinishGame={handleFinishGame}
        isSuspended={!focused || showRules || showSummary || showClosing}
        concealed={quickHidden || appHidden}
        onQuickHide={session.settings.quickHide ? () => setQuickHidden(true) : undefined}
        guideRequestId={guideRequestId}
        playHistory={playHistory}
        onCheckpoint={getCheckpoint}
        onRestoreCheckpoint={putSession}
        onNavigationLockChange={setNavigationLocked}
        onUpdatePlayers={(p1, p2) => setSession((current) => ({ ...current, player1: p1, player2: p2 }))}
        onUpdateOutfits={(outfits) => patch('outfitStates', outfits)}
        onAddClothingRemovalEvent={(event) => patch('clothingRemovalEvents', (events) => [...events, event])}
        unlockedCardIds={data.unlockedCardIds}
        onUnlockCard={unlockCard}
        onNextTurn={() => setSession((current) => ({
          ...current,
          currentPlayerIndex: current.currentPlayerIndex === 0 ? 1 : 0,
          currentRound: current.currentRound + 1,
        }))}
        progressionConfig={data.progressionConfig}
        luxuryProgressionConfig={data.luxuryProgressionConfig}
        intimacyPercent={session.intimacyPercent}
        luxuryIntimacyPercent={session.luxuryIntimacyPercent}
        journeyPhase={session.journeyPhase}
        sessionPositionCardIds={session.sessionPositionCardIds}
        onIntimacyPercentChange={(value) => patch('intimacyPercent', value)}
        onLuxuryIntimacyPercentChange={(value) => patch('luxuryIntimacyPercent', value)}
        onAddIntimacyEvents={(events) => patch('intimacyEvents', (current) => [...current, ...events])}
        onJourneyPhaseChange={(phase) => patch('journeyPhase', phase)}
        onDrawPositionCard={() => patch('positionSessionStats', recordPositionDraw)}
        onOpenPositionCard={() => patch('positionSessionStats', recordPositionOpen)}
        onSessionPositionCardIdsChange={(ids) => patch('sessionPositionCardIds', ids)}
        playerRewards={session.playerRewards}
        pendingDifficultyBoosts={session.pendingDifficultyBoosts}
        onPlayerRewardsChange={(rewards) => patch('playerRewards', rewards)}
        onPendingDifficultyBoostsChange={(boosts) => patch('pendingDifficultyBoosts', boosts)}
        onAddRewardEvent={(event) => patch('rewardEvents', (events) => [...events, event])}
        onAddCardResolutionEvent={(event: CardResolutionEvent) => setSession((current) => ({
          ...current,
          cardResolutionEvents: appendCardResolutionEvent(current.cardResolutionEvents, event),
          positionSessionStats: applyPositionResolution(current.positionSessionStats, event),
        }))}
      />

      {showClosing && (
        <ClosingRitual
          players={[session.player1, session.player2]}
          highlights={highlights}
          backRequestId={closingBackId}
          onFinish={handleCloseRitual}
          reduceMotion={reduceMotion}
        />
      )}

      <SummaryModal
        visible={showSummary}
        player1={session.player1}
        player2={session.player2}
        totalRounds={session.currentRound}
        favoritesCount={data.favorites.length}
        outfitStates={session.outfitStates}
        removalEvents={session.clothingRemovalEvents}
        intimacyPercent={session.intimacyPercent}
        luxuryIntimacyPercent={session.luxuryIntimacyPercent}
        journeyPhase={session.journeyPhase}
        positionSessionStats={session.positionSessionStats}
        playerRewards={session.playerRewards}
        rewardEvents={session.rewardEvents}
        onRestart={handleRestartSession}
        onReplay={handleReplaySetup}
        onClose={() => {
          if (!gameEndReason) setShowSummary(false);
        }}
        onHome={handleReturnHome}
        terminal={gameEndReason !== null}
        endReason={gameEndReason}
        journalSaved={gameEndReason !== null && journalSaved}
        markedCount={showSummary ? countCardFeedbackSince(loadCardFeedback(deviceStorage()), session.startedAt) : 0}
      />

      <RulesModal
        visible={showRules}
        inGame
        onClose={() => setShowRules(false)}
        onShowGuide={() => {
          setShowRules(false);
          setGuideRequestId((id) => id + 1);
        }}
      />

      {quickHidden && <QuickHide onReturn={() => setQuickHidden(false)} />}
    </AppShell>
  );
}
