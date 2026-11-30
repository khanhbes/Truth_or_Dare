import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { AppShell } from '@/components/AppShell';
import { SetupScreen } from '@/screens/SetupScreen';
import { RulesModal } from '@/components/RulesModal';
import { useAppData } from '@/state/AppData';
import type { GameSettings, Player } from '@/shared/types';

export default function SetupRoute() {
  const router = useRouter();
  const { player1, player2, settings, setPlayers, setSettings, requestGameStart } = useAppData();
  const [showRules, setShowRules] = useState(false);

  return (
    <AppShell>
      <SetupScreen
        initialPlayer1={player1}
        initialPlayer2={player2}
        initialSettings={settings}
        onBack={() => router.back()}
        onOpenRules={() => setShowRules(true)}
        onStartGame={(p1: Player, p2: Player, next: GameSettings) => {
          setPlayers(p1, p2);
          setSettings(next);
          requestGameStart({ kind: 'new' });
          // The game takes the place of Setup: Back from the game never lands here.
          router.replace('/game');
        }}
      />
      <RulesModal visible={showRules} onClose={() => setShowRules(false)} />
    </AppShell>
  );
}
