import React, { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { AppShell } from '@/components/AppShell';
import { IntroScreen } from '@/screens/IntroScreen';
import { RulesModal } from '@/components/RulesModal';
import { JournalModal } from '@/components/JournalModal';
import { WelcomeTour } from '@/components/WelcomeTour';
import { ConfettiHost } from '@/components/game/ConfettiHost';
import { hasSeenWelcome } from '@/shared/data/welcomeGuide';
import { useAppData } from '@/state/AppData';
import { belongsToCurrentPlayer, clearGameSession, loadGameSession, type SavedGameSession } from '@/shared/utils/gameSession';
import { deleteJournalEntry, loadJournal, type JournalEntry } from '@/shared/utils/gameJournal';

/** Guests own what is kept on the device; accounts come later. */
const OWNER: string | null = null;

export default function HomeScreen() {
  const router = useRouter();
  const { requestGameStart } = useAppData();
  const [showRules, setShowRules] = useState(false);
  const [showJournal, setShowJournal] = useState(false);
  const [savedGame, setSavedGame] = useState<SavedGameSession | null>(null);
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  // The welcome cards, the first time on this device (the web's flag, so one welcome is enough).
  const [welcomeWanted, setWelcomeWanted] = useState(() => !hasSeenWelcome());

  // Read again each time this screen shows: a game may have been saved or finished meanwhile.
  useFocusEffect(useCallback(() => {
    const saved = loadGameSession();
    setSavedGame(saved && belongsToCurrentPlayer(saved, OWNER) ? saved : null);
    setJournal(loadJournal(OWNER));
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
          clearGameSession();
          setSavedGame(null);
        }}
        journalCount={journal.length}
        onOpenJournal={() => setShowJournal(true)}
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
