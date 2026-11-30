/**
 * Collection route — the cards players can meet, opened ones face up.
 */
import React from 'react';
import { useRouter } from 'expo-router';
import { AppShell } from '@/components/AppShell';
import { CardCollectionScreen } from '@/screens/CardCollectionScreen';
import { useAppData } from '@/state/AppData';

export default function CollectionRoute() {
  const router = useRouter();
  const { playerCards, favorites, toggleFavorite } = useAppData();

  return (
    <AppShell>
      <CardCollectionScreen
        cards={playerCards}
        favorites={favorites}
        mode="developer" // every card shows until the collection follows the web (Bước 4)
        onToggleFavorite={toggleFavorite}
        onBack={() => router.back()}
      />
    </AppShell>
  );
}
