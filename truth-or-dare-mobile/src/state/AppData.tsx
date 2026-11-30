/**
 * What the whole app shares: the players, the settings, favourites, opened cards, the card pool
 * from the cloud catalog, and the game that is about to start or be continued.
 *
 * This is the player part of the web's App.tsx (truth-or-dare-for-couples/src/App.tsx), kept under
 * the same localStorage keys. The screens are separate routes here, so it lives in a context.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { CardItem, GameSettings, LuxuryProgressionConfig, Player, ProgressionConfig } from '@/shared/types';
import { INITIAL_CARDS } from '@/shared/data/cards';
import { EXPANSION_CARDS } from '@/shared/data/expansionCards';
import { withoutCardFrames } from '@/shared/utils/cardFrames';
import { compareCollectionCards } from '@/shared/utils/cardOrdering';
import { mergeEditedSystemCard } from '@/shared/utils/cardSelection';
import type { CatalogPayload } from '@/shared/utils/cardSchema';
import { fetchCloudCatalog, fetchCloudCatalogIfChanged } from '@/shared/utils/cloudCatalog';
import { DEFAULT_PLAYER_1, DEFAULT_PLAYER_2, loadStoredPlayer } from '@/shared/utils/playerStorage';
import { hydrateGameSettings } from '@/shared/utils/wardrobe';
import { hydrateLuxuryProgressionConfig, hydrateProgressionConfig } from '@/shared/utils/progression';
import type { SavedGameSession } from '@/shared/utils/gameSession';
import { catalogCache } from '@/adapters/catalogCache';

/** The web's keys (App.tsx STORAGE_KEYS), so the data means the same on both. */
export const STORAGE_KEYS = {
  FAVORITES: 'tod_couples_favorites',
  SETTINGS: 'tod_couples_settings',
  PLAYER1: 'tod_couples_player1',
  PLAYER2: 'tod_couples_player2',
  UNLOCKED_CARDS: 'tod_couples_unlocked_cards',
} as const;

/** Built-in cards plus the audit expansion (clothing cards and admin frames). */
const SYSTEM_CARDS: readonly CardItem[] = [...INITIAL_CARDS, ...EXPANSION_CARDS];

const loadStoredStringArray = (key: string): string[] => {
  try {
    const saved = localStorage.getItem(key);
    const parsed: unknown = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed)
      ? Array.from(new Set(parsed.filter((value): value is string => typeof value === 'string' && value.trim().length > 0)))
      : [];
  } catch {
    return [];
  }
};

const save = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* not remembered */ }
};

/** How the next game starts: a new one, or the saved one. */
export type GameStart = { kind: 'new'; id: number } | { kind: 'resume'; id: number; saved: SavedGameSession };

export interface CatalogState {
  mode: 'loading' | 'cloud' | 'offline' | 'local';
  datasetRevision: number;
}

interface AppDataValue {
  player1: Player;
  player2: Player;
  settings: GameSettings;
  favorites: string[];
  unlockedCardIds: string[];
  progressionConfig: ProgressionConfig;
  luxuryProgressionConfig: LuxuryProgressionConfig;
  /** Every card, as the collection shows them (built-in, edited and custom). */
  allCards: CardItem[];
  /** Cards players can meet: frames still waiting for admin content are left out. */
  playerCards: CardItem[];
  catalog: CatalogState;
  setPlayers: (player1: Player, player2: Player) => void;
  setSettings: (settings: GameSettings) => void;
  toggleFavorite: (cardId: string) => void;
  unlockCard: (cardId: string) => void;
  /** Setup or the first screen leaves how the next game starts; the game screen takes it once. */
  requestGameStart: (start: { kind: 'new' } | { kind: 'resume'; saved: SavedGameSession }) => void;
  takeGameStart: () => GameStart | null;
  /** The game screen is open: the catalog is not refreshed under a running game. */
  setGameOpen: (open: boolean) => void;
}

const AppDataContext = createContext<AppDataValue | null>(null);

export const AppDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [player1, setPlayer1] = useState<Player>(() => loadStoredPlayer(STORAGE_KEYS.PLAYER1, DEFAULT_PLAYER_1));
  const [player2, setPlayer2] = useState<Player>(() => loadStoredPlayer(STORAGE_KEYS.PLAYER2, DEFAULT_PLAYER_2));
  const [settings, setSettingsState] = useState<GameSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      return hydrateGameSettings(saved ? JSON.parse(saved) : null);
    } catch {
      return hydrateGameSettings(null);
    }
  });
  const [favorites, setFavorites] = useState<string[]>(() => loadStoredStringArray(STORAGE_KEYS.FAVORITES));
  const [unlockedCardIds, setUnlockedCardIds] = useState<string[]>(() => loadStoredStringArray(STORAGE_KEYS.UNLOCKED_CARDS));
  const [customCards, setCustomCards] = useState<CardItem[]>([]);
  const [editedCards, setEditedCards] = useState<CardItem[]>([]);
  const [deletedSystemCardIds, setDeletedSystemCardIds] = useState<string[]>([]);
  const [progressionConfig, setProgressionConfig] = useState<ProgressionConfig>(() => hydrateProgressionConfig(null));
  const [luxuryProgressionConfig, setLuxuryProgressionConfig] = useState<LuxuryProgressionConfig>(() => hydrateLuxuryProgressionConfig(null));
  const [catalog, setCatalog] = useState<CatalogState>({ mode: 'loading', datasetRevision: 0 });
  const gameStartRef = useRef<GameStart | null>(null);
  const gameOpenRef = useRef(false);
  const revisionRef = useRef(0);

  useEffect(() => { save(STORAGE_KEYS.PLAYER1, player1); }, [player1]);
  useEffect(() => { save(STORAGE_KEYS.PLAYER2, player2); }, [player2]);
  useEffect(() => { save(STORAGE_KEYS.SETTINGS, settings); }, [settings]);
  useEffect(() => { save(STORAGE_KEYS.FAVORITES, favorites); }, [favorites]);
  useEffect(() => { save(STORAGE_KEYS.UNLOCKED_CARDS, unlockedCardIds); }, [unlockedCardIds]);

  const applyCatalog = useCallback((payload: CatalogPayload, mode: CatalogState['mode']) => {
    setCustomCards(payload.customCards);
    setEditedCards(payload.editedCards);
    setDeletedSystemCardIds(payload.deletedSystemCardIds);
    setProgressionConfig(hydrateProgressionConfig(payload.progressionConfig));
    setLuxuryProgressionConfig(hydrateLuxuryProgressionConfig(payload.luxuryProgressionConfig));
    revisionRef.current = payload.datasetRevision;
    setCatalog({ mode, datasetRevision: payload.datasetRevision });
  }, []);

  // The shared catalog: the cloud copy, else the last one kept on the phone, else the built-in cards.
  useEffect(() => {
    let active = true;
    void (async () => {
      let cached: CatalogPayload | null = null;
      try { cached = await catalogCache.get(); } catch { /* a broken cache never blocks the cloud copy */ }
      try {
        const remote = await fetchCloudCatalog();
        if (!active) return;
        applyCatalog(remote, 'cloud');
        void catalogCache.set(remote).catch(() => undefined);
      } catch {
        if (!active) return;
        if (cached) applyCatalog(cached, 'offline');
        else setCatalog({ mode: 'local', datasetRevision: 0 });
      }
    })();
    return () => { active = false; };
  }, [applyCatalog]);

  // Back in the app with no game open: look for a newer catalog.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || gameOpenRef.current) return;
      void fetchCloudCatalogIfChanged(revisionRef.current).then((remote) => {
        if (!remote || remote.datasetRevision <= revisionRef.current || gameOpenRef.current) return;
        applyCatalog(remote, 'cloud');
        void catalogCache.set(remote).catch(() => undefined);
      }).catch(() => undefined);
    });
    return () => subscription.remove();
  }, [applyCatalog]);

  const allCards = useMemo(() => {
    const editedCardMap = new Map<string, CardItem>(editedCards.map((card) => [card.id, card] as const));
    return [
      ...SYSTEM_CARDS
        .filter((card) => !deletedSystemCardIds.includes(card.id))
        .map((card) => mergeEditedSystemCard(card, editedCardMap.get(card.id))),
      ...customCards,
    ].sort(compareCollectionCards);
  }, [customCards, editedCards, deletedSystemCardIds]);
  const playerCards = useMemo(() => withoutCardFrames(allCards).sort(compareCollectionCards), [allCards]);

  const setPlayers = useCallback((p1: Player, p2: Player) => {
    setPlayer1(p1);
    setPlayer2(p2);
  }, []);
  const toggleFavorite = useCallback((cardId: string) => {
    setFavorites((current) => (current.includes(cardId) ? current.filter((id) => id !== cardId) : [...current, cardId]));
  }, []);
  const unlockCard = useCallback((cardId: string) => {
    setUnlockedCardIds((current) => (current.includes(cardId) ? current : [...current, cardId]));
  }, []);
  const requestGameStart = useCallback((start: { kind: 'new' } | { kind: 'resume'; saved: SavedGameSession }) => {
    const next: GameStart = start.kind === 'new' ? { kind: 'new', id: Date.now() } : { kind: 'resume', id: Date.now(), saved: start.saved };
    gameStartRef.current = next;
  }, []);
  const takeGameStart = useCallback(() => {
    const start = gameStartRef.current;
    gameStartRef.current = null;
    return start;
  }, []);
  const setGameOpen = useCallback((open: boolean) => { gameOpenRef.current = open; }, []);

  const value: AppDataValue = {
    player1,
    player2,
    settings,
    favorites,
    unlockedCardIds,
    progressionConfig,
    luxuryProgressionConfig,
    allCards,
    playerCards,
    catalog,
    setPlayers,
    setSettings: setSettingsState,
    toggleFavorite,
    unlockCard,
    requestGameStart,
    takeGameStart,
    setGameOpen,
  };
  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
};

export const useAppData = (): AppDataValue => {
  const value = useContext(AppDataContext);
  if (!value) throw new Error('useAppData must be used inside <AppDataProvider>');
  return value;
};
