// Synced from truth-or-dare-for-couples/src/utils/wardrobe.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
import {
  ExcludablePositionFamily,
  GameLimits,
  GameSettings,
  EquippedGarment,
  GarmentConfig,
  GarmentSlot,
  OutfitConfig,
  OutfitStage,
  OutfitState,
  PlayerPresentation,
  RemixOptions,
} from '../types';

export interface GarmentStyleOption {
  id: string;
  label: string;
}

export interface GarmentColorOption {
  id: string;
  label: string;
  value: string;
}

type GarmentCatalog = Record<
  PlayerPresentation,
  Partial<Record<GarmentSlot, readonly GarmentStyleOption[]>>
>;

export const GARMENT_LABELS: Record<GarmentSlot, string> = {
  shirt: 'Áo',
  pants: 'Quần',
  bra: 'Áo lót',
  underwear: 'Quần lót',
};
export const GARMENT_SLOT_ORDER: Record<PlayerPresentation, readonly GarmentSlot[]> = {
  male: ['shirt', 'pants', 'underwear'],
  female: ['shirt', 'pants', 'bra', 'underwear'],
};
export const GARMENT_LAYER_ORDER: readonly GarmentSlot[] = ['underwear', 'bra', 'pants', 'shirt'];
export const GARMENT_DISPLAY_ORDER: readonly GarmentSlot[] = ['shirt', 'pants', 'bra', 'underwear'];

export const GARMENT_CATALOG: GarmentCatalog = {
  male: {
    shirt: [
      { id: 't_shirt', label: 'Áo thun' },
      { id: 'button_shirt', label: 'Áo sơ mi' },
      { id: 'hoodie', label: 'Áo hoodie' },
    ],
    pants: [
      { id: 'jeans', label: 'Quần jean' },
      { id: 'trousers', label: 'Quần tây' },
      { id: 'shorts', label: 'Quần short' },
    ],
    bra: [
      { id: 'classic', label: 'Áo ngực cổ điển' },
      { id: 'bralette', label: 'Áo ngực ren mỏng' },
      { id: 'sports_bra', label: 'Áo ngực thể thao' },
    ],
    underwear: [
      { id: 'briefs', label: 'Quần lót tam giác' },
      { id: 'boxer_briefs', label: 'Quần lót boxer ôm' },
      { id: 'boxers', label: 'Quần đùi boxer' },
    ],
  },
  female: {
    shirt: [
      { id: 't_shirt', label: 'Áo thun' },
      { id: 'blouse', label: 'Áo kiểu' },
      { id: 'camisole', label: 'Áo hai dây' },
    ],
    pants: [
      { id: 'jeans', label: 'Quần jean' },
      { id: 'trousers', label: 'Quần tây' },
      { id: 'shorts', label: 'Quần short' },
    ],
    bra: [
      { id: 'classic', label: 'Áo ngực cổ điển' },
      { id: 'bralette', label: 'Áo ngực ren mỏng' },
      { id: 'sports_bra', label: 'Áo ngực thể thao' },
    ],
    underwear: [
      { id: 'bikini', label: 'Quần lót tam giác' },
      { id: 'high_waist', label: 'Quần lót cạp cao' },
      { id: 'boyshort', label: 'Quần lót dáng short' },
    ],
  },
};

export const GARMENT_COLORS: readonly GarmentColorOption[] = [
  { id: 'pink', label: 'Hồng', value: '#FF6B9D' },
  { id: 'cream', label: 'Trắng kem', value: '#FFF5EC' },
  { id: 'wine', label: 'Đỏ rượu', value: '#7A1F2B' },
  { id: 'black', label: 'Đen', value: '#19151A' },
  { id: 'navy', label: 'Navy', value: '#263A67' },
  { id: 'teal', label: 'Xanh ngọc', value: '#2A9D8F' },
  { id: 'purple', label: 'Tím', value: '#7950A8' },
  { id: 'gold', label: 'Vàng', value: '#D4AF37' },
];

const MALE_DEFAULT: OutfitConfig = {
  presentation: 'male',
  garments: {
    // Teal, not the pink of hers: the two figures tell apart at a glance.
    shirt: { styleId: 't_shirt', color: '#2A9D8F' },
    pants: { styleId: 'jeans', color: '#263A67' },
    underwear: { styleId: 'boxer_briefs', color: '#FFF5EC' },
  },
};

const FEMALE_DEFAULT: OutfitConfig = {
  presentation: 'female',
  garments: {
    shirt: { styleId: 'blouse', color: '#FF6B9D' },
    pants: { styleId: 'jeans', color: '#263A67' },
    bra: { styleId: 'bralette', color: '#FFF5EC' },
    underwear: { styleId: 'bikini', color: '#FF6B9D' },
  },
};

const cloneOutfit = (outfit: OutfitConfig): OutfitConfig => ({
  presentation: outfit.presentation,
  garments: Object.fromEntries(
    Object.entries(outfit.garments).map(([slot, garment]) => [slot, { ...garment }]),
  ) as Partial<Record<GarmentSlot, GarmentConfig>>,
});

export const DEFAULT_OUTFITS: [OutfitConfig, OutfitConfig] = [
  cloneOutfit(MALE_DEFAULT),
  cloneOutfit(FEMALE_DEFAULT),
];

/** Both extras of Biến tấu are on until the couple turns one off. */
export const DEFAULT_REMIX_OPTIONS: RemixOptions = { newEvents: true, partnerCards: true };

export const hydrateRemixOptions = (value: unknown): RemixOptions => {
  const saved = isRecord(value) ? value : {};
  return {
    newEvents: saved.newEvents !== false,
    partnerCards: saved.partnerCards !== false,
  };
};

/** The game plays Biến tấu with this extra on. */
export const usesRemix = (settings: Pick<GameSettings, 'playStyle' | 'remix'>, extra: keyof RemixOptions): boolean =>
  settings.playStyle === 'remix' && (settings.remix ?? DEFAULT_REMIX_OPTIONS)[extra];

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  levels: ['gentle', 'intimate', 'passionate'],
  roundsMode: 'unlimited',
  targetRounds: 16,
  privacyDefault: true,
  drawMode: 'random',
  outfits: [cloneOutfit(MALE_DEFAULT), cloneOutfit(FEMALE_DEFAULT)],
  penaltyClothingEnabled: true,
  quickHide: false,
  playStyle: 'classic',
  remix: { ...DEFAULT_REMIX_OPTIONS },
  surprises: true,
};

/** Quà & bất ngờ (utils/surprises.ts): on unless the couple turned it off. */
export const usesSurprises = (settings: Pick<GameSettings, 'surprises'>): boolean => settings.surprises !== false;

/** Underwear the couple may keep on (GameLimits.keepUnderwear). */
export const UNDERWEAR_SLOTS: readonly GarmentSlot[] = ['bra', 'underwear'];

/** Position families the couple can rule out, in the order Setup lists them. */
export const EXCLUDABLE_POSITION_FAMILIES: readonly ExcludablePositionFamily[] = ['oral', 'blowjob', 'handjob', 'other'];

/** Nothing ruled out: the game as it always was. */
export const NO_LIMITS: Readonly<GameLimits> = { excludedPositionFamilies: [], keepUnderwear: false };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isHexColor = (value: unknown): value is string =>
  typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

const hasStyle = (
  presentation: PlayerPresentation,
  slot: GarmentSlot,
  styleId: unknown,
): styleId is string =>
  typeof styleId === 'string' &&
  Boolean(GARMENT_CATALOG[presentation][slot]?.some((style) => style.id === styleId));

export const getGarmentStyles = (
  presentation: PlayerPresentation,
  slot: GarmentSlot,
): readonly GarmentStyleOption[] => GARMENT_CATALOG[presentation][slot] ?? [];

/** Hydrates one saved outfit. An explicit empty garments object stays empty. */
export const hydrateOutfitConfig = (
  value: unknown,
  presentation: PlayerPresentation,
): OutfitConfig => {
  const fallback = presentation === 'male' ? MALE_DEFAULT : FEMALE_DEFAULT;
  if (!isRecord(value) || !isRecord(value.garments)) return cloneOutfit(fallback);

  const garments: Partial<Record<GarmentSlot, GarmentConfig>> = {};
  for (const slot of GARMENT_SLOT_ORDER[presentation]) {
    const candidate = value.garments[slot];
    if (
      isRecord(candidate) &&
      hasStyle(presentation, slot, candidate.styleId) &&
      isHexColor(candidate.color)
    ) {
      garments[slot] = {
        styleId: candidate.styleId,
        color: candidate.color.toUpperCase(),
      };
    }
  }

  return { presentation, garments };
};

const positiveInteger = (value: unknown, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0
    ? Math.round(value)
    : fallback;

/** The couple's limits from saved settings; anything unknown is dropped. */
export const hydrateGameLimits = (value: unknown): GameLimits => {
  if (!isRecord(value)) return { excludedPositionFamilies: [], keepUnderwear: false };
  const saved = Array.isArray(value.excludedPositionFamilies) ? value.excludedPositionFamilies : [];
  return {
    excludedPositionFamilies: EXCLUDABLE_POSITION_FAMILIES.filter((family) => saved.includes(family)),
    keepUnderwear: value.keepUnderwear === true,
  };
};

/** Migrates older localStorage values and discards malformed setting fields. */
export const hydrateGameSettings = (value: unknown): GameSettings => {
  if (!isRecord(value)) {
    return {
      ...DEFAULT_GAME_SETTINGS,
      levels: [...DEFAULT_GAME_SETTINGS.levels],
      outfits: [cloneOutfit(MALE_DEFAULT), cloneOutfit(FEMALE_DEFAULT)],
    };
  }

  const allowedLevels = new Set(DEFAULT_GAME_SETTINGS.levels);
  const levels = Array.isArray(value.levels)
    ? [...new Set(value.levels.filter((level): level is GameSettings['levels'][number] =>
        typeof level === 'string' && allowedLevels.has(level as GameSettings['levels'][number]),
      ))]
    : [];
  const savedOutfits = Array.isArray(value.outfits) ? value.outfits : [];
  return {
    levels: levels.length > 0 ? levels : [...DEFAULT_GAME_SETTINGS.levels],
    roundsMode: value.roundsMode === 'target' ? 'target' : 'unlimited',
    targetRounds: positiveInteger(value.targetRounds, DEFAULT_GAME_SETTINGS.targetRounds),
    privacyDefault:
      typeof value.privacyDefault === 'boolean'
        ? value.privacyDefault
        : DEFAULT_GAME_SETTINGS.privacyDefault,
    drawMode: value.drawMode === 'choose' ? 'choose' : 'random',
    outfits: [
      hydrateOutfitConfig(savedOutfits[0], 'male'),
      hydrateOutfitConfig(savedOutfits[1], 'female'),
    ],
    penaltyClothingEnabled:
      typeof value.penaltyClothingEnabled === 'boolean'
        ? value.penaltyClothingEnabled
        : DEFAULT_GAME_SETTINGS.penaltyClothingEnabled,
    gameLength: value.gameLength === 'short' ? 'short' : 'standard',
    limits: hydrateGameLimits(value.limits),
    // Off unless turned on: settings saved before the switch existed get it off.
    quickHide: value.quickHide === true,
    // Settings saved before Biến tấu existed play Cổ điển.
    playStyle: value.playStyle === 'remix' ? 'remix' : 'classic',
    remix: hydrateRemixOptions(value.remix),
    // On unless turned off: settings saved before the switch existed get it on.
    surprises: value.surprises !== false,
  };
};

const syncOutfitState = (state: Omit<OutfitState, 'remainingSlots'>): OutfitState => ({
  ...state,
  remainingSlots: GARMENT_DISPLAY_ORDER.filter((slot) =>
    state.equippedGarments.some((garment) => garment.slot === slot),
  ),
});

export const createOutfitState = (
  config: OutfitConfig,
  ownerIndex?: 0 | 1,
  options: { keepUnderwear?: boolean } = {},
): OutfitState => {
  const initial = hydrateOutfitConfig(config, config.presentation);
  const worn = GARMENT_SLOT_ORDER[initial.presentation].flatMap((slot) => {
    const garment = initial.garments[slot];
    return garment ? [{
      ...garment,
      id: `initial-${ownerIndex ?? initial.presentation}-${slot}`,
      slot,
      originPresentation: initial.presentation,
      originalOwnerIndex: ownerIndex,
    } satisfies EquippedGarment] : [];
  });
  if (!options.keepUnderwear) return syncOutfitState({ initial, equippedGarments: worn });
  // Kept underwear leaves the game: out of `initial` and the worn list, only drawn on the figure.
  const keptGarments = worn.filter((garment) => UNDERWEAR_SLOTS.includes(garment.slot));
  const garments = { ...initial.garments };
  for (const garment of keptGarments) delete garments[garment.slot];
  return syncOutfitState({
    initial: { ...initial, garments },
    equippedGarments: worn.filter((garment) => !UNDERWEAR_SLOTS.includes(garment.slot)),
    ...(keptGarments.length ? { keptGarments } : {}),
  });
};

/** Both players' outfits at the start of a game, with the couple's limits applied. */
export const createGameOutfits = (settings: Pick<GameSettings, 'outfits' | 'limits'>): [OutfitState, OutfitState] => {
  const keepUnderwear = settings.limits?.keepUnderwear === true;
  return [
    createOutfitState(settings.outfits[0], 0, { keepUnderwear }),
    createOutfitState(settings.outfits[1], 1, { keepUnderwear }),
  ];
};

/** Rebuilds a saved in-game outfit; anything malformed falls back to the full starting outfit. */
export const hydrateOutfitState = (
  value: unknown,
  fallback: OutfitConfig,
  ownerIndex: 0 | 1,
  /** The couple's limits, for the starting outfit a damaged save falls back to. */
  options: { keepUnderwear?: boolean } = {},
): OutfitState => {
  if (!isRecord(value) || !Array.isArray(value.equippedGarments)) {
    return createOutfitState(fallback, ownerIndex, options);
  }
  const worn = new Set<GarmentSlot>();
  const readGarments = (list: unknown, slots: Set<GarmentSlot>) => (Array.isArray(list) ? list : []).flatMap((item): EquippedGarment[] => {
    if (!isRecord(item)) return [];
    const slot = item.slot as GarmentSlot;
    const origin = item.originPresentation;
    if (!GARMENT_DISPLAY_ORDER.includes(slot) || slots.has(slot)) return [];
    if (origin !== 'male' && origin !== 'female') return [];
    if (typeof item.id !== 'string' || !hasStyle(origin, slot, item.styleId) || !isHexColor(item.color)) return [];
    slots.add(slot);
    return [{
      id: item.id,
      slot,
      styleId: item.styleId,
      color: item.color,
      originPresentation: origin,
      ...(item.originalOwnerIndex === 0 || item.originalOwnerIndex === 1
        ? { originalOwnerIndex: item.originalOwnerIndex }
        : {}),
    }];
  });
  const equippedGarments = readGarments(value.equippedGarments, worn);
  // Kept underwear never shares a slot with something still in the game.
  const keptGarments = readGarments(value.keptGarments, new Set(worn))
    .filter((garment) => UNDERWEAR_SLOTS.includes(garment.slot));
  return syncOutfitState({
    initial: hydrateOutfitConfig(value.initial, fallback.presentation),
    equippedGarments,
    ...(keptGarments.length ? { keptGarments } : {}),
  });
};

export const getPresentGarmentSlots = (state: OutfitState): GarmentSlot[] => {
  const present = new Set(state.equippedGarments.map((garment) => garment.slot));
  return GARMENT_DISPLAY_ORDER.filter((slot) => present.has(slot));
};

export const getEquippedGarment = (
  state: OutfitState,
  slot: GarmentSlot,
): EquippedGarment | undefined => state.equippedGarments.find((garment) => garment.slot === slot);

export const getEquippedGarmentMap = (
  state: OutfitState,
): Partial<Record<GarmentSlot, EquippedGarment>> => Object.fromEntries(
  state.equippedGarments.map((garment) => [garment.slot, garment]),
) as Partial<Record<GarmentSlot, EquippedGarment>>;

/** What the figure wears: the garments still in the game and any underwear kept on (GameLimits). */
export const getWornGarmentMap = (
  state: OutfitState,
): Partial<Record<GarmentSlot, EquippedGarment>> => ({
  ...Object.fromEntries((state.keptGarments ?? []).map((garment) => [garment.slot, garment])),
  ...getEquippedGarmentMap(state),
});

export const getDisplayGarment = (
  garment: EquippedGarment,
  presentation: PlayerPresentation,
): GarmentConfig => {
  const targetStyles = GARMENT_CATALOG[presentation][garment.slot] ?? [];
  if (targetStyles.some((style) => style.id === garment.styleId)) return garment;
  const sourceStyles = GARMENT_CATALOG[garment.originPresentation][garment.slot] ?? [];
  const sourceIndex = Math.max(0, sourceStyles.findIndex((style) => style.id === garment.styleId));
  return {
    styleId: targetStyles[sourceIndex]?.id ?? targetStyles[0]?.id ?? garment.styleId,
    color: garment.color,
  };
};

export const getOutfitStage = (state: OutfitState): OutfitStage => {
  const present = getPresentGarmentSlots(state);
  if (present.length === 0) return 'empty';
  return present.includes('shirt') || present.includes('pants')
    ? 'dressed'
    : 'underwear_only';
};

export const getRemovableGarmentSlots = (state: OutfitState): GarmentSlot[] => {
  const present = getPresentGarmentSlots(state);
  const presentSet = new Set(present);
  return present.filter((slot) => {
    if (slot === 'bra') return !presentSet.has('shirt');
    if (slot === 'underwear') return !presentSet.has('pants');
    return true;
  });
};

export const getRemovableGarments = getRemovableGarmentSlots;

export const isGarmentRemovable = (state: OutfitState, slot: GarmentSlot): boolean =>
  getRemovableGarmentSlots(state).includes(slot);

/** Returns the same state when the slot is missing or covered by an outer layer. */
export const removeGarment = (state: OutfitState, slot: GarmentSlot): OutfitState => {
  if (!isGarmentRemovable(state, slot)) return state;
  return syncOutfitState({
    ...state,
    equippedGarments: state.equippedGarments.filter((garment) => garment.slot !== slot),
  });
};

export interface DualGarmentRemovalResult {
  outfits: [OutfitState, OutfitState];
  removed: [EquippedGarment, EquippedGarment];
}

/** Validates both choices before changing either outfit. */
export const removeGarmentsFromBoth = (
  outfits: readonly [OutfitState, OutfitState],
  firstSlot: GarmentSlot,
  secondSlot: GarmentSlot,
): DualGarmentRemovalResult | null => {
  if (!isGarmentRemovable(outfits[0], firstSlot) || !isGarmentRemovable(outfits[1], secondSlot)) {
    return null;
  }
  const first = getEquippedGarment(outfits[0], firstSlot);
  const second = getEquippedGarment(outfits[1], secondSlot);
  if (!first || !second) return null;
  return {
    outfits: [removeGarment(outfits[0], firstSlot), removeGarment(outfits[1], secondSlot)],
    removed: [first, second],
  };
};

export interface GarmentSwapResult {
  outfits: [OutfitState, OutfitState];
  transferred: [EquippedGarment, EquippedGarment];
  replaced: [EquippedGarment | null, EquippedGarment | null];
}

/** Atomically exchanges one removable garment from each player. */
export const swapGarments = (
  outfits: readonly [OutfitState, OutfitState],
  firstSlot: GarmentSlot,
  secondSlot: GarmentSlot,
): GarmentSwapResult | null => {
  if (!isGarmentRemovable(outfits[0], firstSlot) || !isGarmentRemovable(outfits[1], secondSlot)) {
    return null;
  }
  const first = getEquippedGarment(outfits[0], firstSlot);
  const second = getEquippedGarment(outfits[1], secondSlot);
  if (!first || !second) return null;

  const firstRemaining = outfits[0].equippedGarments.filter((garment) => garment.id !== first.id);
  const secondRemaining = outfits[1].equippedGarments.filter((garment) => garment.id !== second.id);
  const replacedFirst = firstRemaining.find((garment) => garment.slot === second.slot) ?? null;
  const replacedSecond = secondRemaining.find((garment) => garment.slot === first.slot) ?? null;
  const nextFirst = firstRemaining.filter((garment) => garment.slot !== second.slot);
  const nextSecond = secondRemaining.filter((garment) => garment.slot !== first.slot);

  return {
    outfits: [
      syncOutfitState({ ...outfits[0], equippedGarments: [...nextFirst, second] }),
      syncOutfitState({ ...outfits[1], equippedGarments: [...nextSecond, first] }),
    ],
    transferred: [first, second],
    replaced: [replacedFirst, replacedSecond],
  };
};
