import React, { useCallback, useMemo, useState } from 'react';
import { useFocusEffect, useIsFocused, useRouter } from 'expo-router';
import { AppShell } from '@/components/AppShell';
import { IntroScreen } from '@/screens/IntroScreen';
import { RulesModal } from '@/components/RulesModal';
import { JournalModal } from '@/components/JournalModal';
import { WelcomeTour } from '@/components/WelcomeTour';
import { ConfettiHost } from '@/components/game/ConfettiHost';
import { hasLastSetup } from '@/shared/data/gameOptions';
import { useAppData } from '@/state/AppData';
import { belongsToCurrentPlayer, clearGameSession, loadGameSession, type SavedGameSession } from '@/shared/utils/gameSession';
import { deleteJournalEntry, loadJournal, type JournalEntry } from '@/shared/utils/gameJournal';
import { reportDiscardedGame } from '@/utils/playReports';

/** Guests own what is kept on the device; accounts come later. */
const OWNER: string | null = null;

/** The game kept on this device to continue, if it is this player's. */
const readSavedGame = () => {
  const saved = loadGameSession();
  return saved && belongsToCurrentPlayer(saved, OWNER) ? saved : null;
};

/**
 * The welcome cards come once each time the app starts (the web: each page load), on this
 * screen. Closing them or finding a game to resume ends them until the next start, so they never
 * pop up when the couple comes back here. (They cover the screen, so nothing leaves it first.)
 */
let welcomeDone = false;

export default function HomeScreen() {
  const router = useRouter();
  const { requestGameStart, allCards, player1, player2, settings, setPlayers } = useAppData();
  const publicCardIds = useMemo(() => new Set(allCards.map((card) => card.id)), [allCards]);
  const [showRules, setShowRules] = useState(false);
  const [showJournal, setShowJournal] = useState(false);
  // Read at once, so the welcome does not flash up over a game to resume.
  const [savedGame, setSavedGame] = useState<SavedGameSession | null>(readSavedGame);
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  // Once a game was started, the first screen offers the same setup again ("Chơi như lần trước").
  const [lastSetupSaved, setLastSetupSaved] = useState(() => hasLastSetup());
  const [welcomeWanted, setWelcomeWanted] = useState(() => !welcomeDone && !savedGame);
  const endWelcome = useCallback(() => {
    welcomeDone = true;
    setWelcomeWanted(false);
  }, []);

  // Read again each time this screen shows: a game may have been saved, started or finished meanwhile.
  useFocusEffect(useCallback(() => {
    const saved = readSavedGame();
    setSavedGame(saved);
    setJournal(loadJournal(OWNER));
    setLastSetupSaved(hasLastSetup());
    if (saved) endWelcome();
  }, [endWelcome]));

  const welcomeVisible = welcomeWanted && !savedGame && !showRules && !showJournal;
  // The stage moves only while this screen is in front and nothing covers it.
  const focused = useIsFocused();
  const stageActive = focused && !welcomeVisible && !showRules && !showJournal;

  return (
    <AppShell>
      <IntroScreen
        outfits={settings.outfits}
        active={stageActive}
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
      <RulesModal visible={showRules} onClose={() => setShowRules(false)} />
      <WelcomeTour visible={welcomeVisible} onClose={endWelcome} />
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
