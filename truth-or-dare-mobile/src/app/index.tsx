import React, { useCallback, useMemo, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { AppShell } from '@/components/AppShell';
import { IntroScreen } from '@/screens/IntroScreen';
import { RulesModal } from '@/components/RulesModal';
import { JournalModal } from '@/components/JournalModal';
import { WelcomeTour } from '@/components/WelcomeTour';
import { ConfettiHost } from '@/components/game/ConfettiHost';
import { hasSeenWelcome } from '@/shared/data/welcomeGuide';
import { hasLastSetup } from '@/shared/data/gameOptions';
import { useAppData } from '@/state/AppData';
import { belongsToCurrentPlayer, clearGameSession, loadGameSession, type SavedGameSession } from '@/shared/utils/gameSession';
import { deleteJournalEntry, loadJournal, type JournalEntry } from '@/shared/utils/gameJournal';
import { reportDiscardedGame } from '@/utils/playReports';

/** Guests own what is kept on the device; accounts come later. */
const OWNER: string | null = null;

export default function HomeScreen() {
  const router = useRouter();
  const { requestGameStart, allCards, player1, player2, settings, setPlayers } = useAppData();
  const publicCardIds = useMemo(() => new Set(allCards.map((card) => card.id)), [allCards]);
  const [showRules, setShowRules] = useState(false);
  const [showJournal, setShowJournal] = useState(false);
  const [savedGame, setSavedGame] = useState<SavedGameSession | null>(null);
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  // Once a game was started, the first screen offers the same setup again ("Chơi như lần trước").
  const [lastSetupSaved, setLastSetupSaved] = useState(() => hasLastSetup());
  // The welcome cards, the first time on this device (the web's flag, so one welcome is enough).
  const [welcomeWanted, setWelcomeWanted] = useState(() => !hasSeenWelcome());

  // Read again each time this screen shows: a game may have been saved, started or finished meanwhile.
  useFocusEffect(useCallback(() => {
    const saved = loadGameSession();
    setSavedGame(saved && belongsToCurrentPlayer(saved, OWNER) ? saved : null);
    setJournal(loadJournal(OWNER));
    setLastSetupSaved(hasLastSetup());
  }, []));

  return (
    <AppShell>
      <IntroScreen
        onStart={() => router.push('/setup')}
        onOpenCollection={() => router.push('/collection')}
        onOpenRules={() => setShowRules(true)}
        savedGame={savedGame}
        onResume={() => {
          if (!savedGame) return;
          requestGameStart({ kind: 'resume', saved: savedGame });
          router.push('/game');
        }}
        onDiscardSavedGame={() => {
          reportDiscardedGame(savedGame, publicCardIds);
          clearGameSession();
          setSavedGame(null);
        }}
        journalCount={journal.length}
        onOpenJournal={() => setShowJournal(true)}
        lastSetup={lastSetupSaved ? { player1, player2, settings } : null}
        onQuickStart={() => {
          // The same couple and setup, without Setup (they ticked 18+ on the card).
          setPlayers({ ...player1, completedCount: 0, skippedCount: 0 }, { ...player2, completedCount: 0, skippedCount: 0 });
          requestGameStart({ kind: 'new' });
          router.push('/game');
        }}
      />
      <RulesModal
        visible={showRules}
        onClose={() => setShowRules(false)}
        onShowWelcome={() => {
          setShowRules(false);
          setWelcomeWanted(true);
        }}
      />
      <WelcomeTour
        visible={welcomeWanted && !savedGame && !showRules && !showJournal}
        onClose={() => setWelcomeWanted(false)}
      />
      <ConfettiHost />
      <JournalModal
        visible={showJournal}
        entries={journal}
        onDelete={(id) => {
          deleteJournalEntry(id);
          setJournal(loadJournal(OWNER));
        }}
        onClose={() => setShowJournal(false)}
      />
    </AppShell>
  );
}
