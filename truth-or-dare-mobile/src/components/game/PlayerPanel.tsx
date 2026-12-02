import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { Shirt, Star } from 'lucide-react-native';
import type { OutfitState, Player, PlayerRewardState } from '@/shared/types';
import { getOutfitStage, getPresentGarmentSlots } from '@/shared/utils/wardrobe';
import { KEEP_UNDERWEAR_TITLE } from '@/shared/data/gameOptions';
import { OutfitFigure } from '@/components/OutfitFigure';
import { useSmallPrint } from './tableStyles';
import { FONTS } from '@/theme';

interface PlayerPanelProps {
  player: Player;
  outfitState: OutfitState;
  rewardState: PlayerRewardState;
  hasPendingDifficultyBoost: boolean;
  active: boolean;
  /** The web's phone layout; the app always shows the side panel. */
  mobile?: boolean;
  /** 0–1 warmth of the moment: the figure blushes, smiles and, on its turn, sends up hearts. */
  mood?: number;
  /** A garment of this player is coming off right now. */
  spotlit?: boolean;
  /** Room for the panel, from the table layout. */
  width: number;
  height: number;
}

const OUTFIT_STAGE_COPY = {
  dressed: 'Đang mặc đồ',
  underwear_only: 'Chỉ còn đồ lót',
  empty: 'Hết đồ đã chọn',
} as const;

/**
 * What fits under the name in a narrow panel; the full sentence is in the accessibility label.
 * Underwear the couple chose to keep on stays on: "Giữ đồ lót", not "Hết đồ".
 */
const outfitChip = (stage: keyof typeof OUTFIT_STAGE_COPY, count: number, keptOn: boolean): string =>
  keptOn ? KEEP_UNDERWEAR_TITLE : stage === 'empty' ? 'Hết đồ' : stage === 'underwear_only' ? 'Còn đồ lót' : `${count} món`;

/**
 * The wallet pops and shows "+2★" when stars arrive, "−8★" when they are spent. The label stays on
 * the wallet line (rising, it covered the words above it) and takes the place of what follows the
 * wallet for a moment: beside it, the label covered "4 lá" in the narrow side panels.
 */
const StarBalance: React.FC<{ value: number; children: React.ReactNode }> = ({ value, children }) => {
  const previous = useRef(value);
  const [gain, setGain] = useState<{ id: number; amount: number } | null>(null);
  const pop = useSharedValue(1);
  useEffect(() => {
    const amount = value - previous.current;
    previous.current = value;
    if (amount === 0) return undefined;
    const id = Date.now();
    setGain({ id, amount });
    if (amount > 0) pop.set(withSequence(withTiming(1.28, { duration: 1 }), withTiming(1, { duration: 400 })));
    const timeout = setTimeout(() => setGain((current) => (current?.id === id ? null : current)), 1500);
    return () => clearTimeout(timeout);
  }, [value, pop]);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  return (
    <View style={styles.stats}>
      <Animated.View style={[styles.balanceValue, popStyle]}>
        <Star size={13} color="#fde68a" fill="rgba(252,211,77,0.25)" />
        <Text style={styles.balanceText}>{value}</Text>
      </Animated.View>
      <View>
        <View style={gain ? styles.hidden : undefined}>{children}</View>
        {gain && (
          <Animated.Text
            key={gain.id}
            entering={FadeIn.duration(300)}
            exiting={FadeOut.duration(200)}
            style={[styles.gain, gain.amount < 0 && styles.spent]}
          >
            {gain.amount > 0 ? `+${gain.amount}` : `−${-gain.amount}`}★
          </Animated.Text>
        )}
      </View>
    </View>
  );
};

/** One player's figure, name and wallet beside the card. */
export const PlayerPanel: React.FC<PlayerPanelProps> = React.memo(({
  player,
  outfitState,
  rewardState,
  hasPendingDifficultyBoost,
  active,
  mood = 0,
  spotlit = false,
  width,
  height,
}) => {
  const stage = getOutfitStage(outfitState);
  const small = useSmallPrint();
  const count = getPresentGarmentSlots(outfitState).length;
  const keptOn = stage === 'empty' && Boolean(outfitState.keptGarments?.length);
  const stageCopy = keptOn ? KEEP_UNDERWEAR_TITLE : OUTFIT_STAGE_COPY[stage];
  const stageColor = keptOn || stage === 'underwear_only' ? '#fde68a' : stage === 'empty' ? '#d4d4d4' : '#fecdd3';
  const figureHeight = Math.max(90, height - 96);
  const figureWidth = Math.min(width - 12, figureHeight * 0.56);

  return (
    <View
      style={[styles.panel, { width, height }, active && styles.active, spotlit && styles.spotlit]}
      accessibilityLabel={`${player.name}: ${stageCopy}, còn ${count} món, ví ${rewardState.starBalance} sao, hoàn thành ${player.completedCount} lá${active ? ', đang tới lượt' : ''}${hasPendingDifficultyBoost ? ', đang bị tăng khó' : ''}`}
    >
      {hasPendingDifficultyBoost && <Text style={[styles.boost, small(12)]}>Tăng khó</Text>}
      <OutfitFigure
        outfit={outfitState.initial}
        state={outfitState}
        active={active}
        mood={mood}
        compact
        width={figureWidth}
        height={figureHeight}
      />
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>{player.avatar} {player.name}</Text>
        <View style={styles.stageRow}>
          {stage !== 'empty' && <Shirt size={12} color={stageColor} strokeWidth={2.2} />}
          <Text style={[styles.stage, { color: stageColor }, small(12)]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
            {outfitChip(stage, count, keptOn)}
          </Text>
        </View>
        {/* The web writes "Ví sao" before the stars; this side panel has no room, the label above says it. */}
        <StarBalance value={rewardState.starBalance}>
          <Text style={[styles.done, small(12)]}>{player.completedCount} lá</Text>
        </StarBalance>
      </View>
    </View>
  );
});
PlayerPanel.displayName = 'PlayerPanel';

const styles = StyleSheet.create({
  panel: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: 'rgba(20,13,17,0.55)',
  },
  active: { borderColor: 'rgba(255,107,157,0.45)', backgroundColor: 'rgba(255,107,157,0.07)' },
  spotlit: { borderColor: 'rgba(253,230,138,0.85)', backgroundColor: 'rgba(253,230,138,0.12)' },
  boost: {
    position: 'absolute',
    top: 6,
    zIndex: 2,
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
    color: '#fed7aa',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
    backgroundColor: 'rgba(249,115,22,0.2)',
  },
  info: { alignItems: 'center', alignSelf: 'stretch', gap: 2, marginTop: 4 },
  name: { fontFamily: FONTS.serifBold, fontSize: 15, color: '#fff', maxWidth: '100%' },
  stageRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, maxWidth: '100%' },
  stage: { flexShrink: 1, fontFamily: FONTS.bodyMedium, fontSize: 12 },
  stats: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  balanceValue: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  balanceText: { fontFamily: FONTS.bodyBold, fontSize: 13, color: '#fde68a' },
  hidden: { opacity: 0 },
  gain: { position: 'absolute', left: 0, top: 0, bottom: 0, fontFamily: FONTS.bodyBold, fontSize: 12, lineHeight: 18, color: '#fde68a' },
  spent: { color: '#fda4af' },
  done: { fontFamily: FONTS.bodyRegular, fontSize: 12, color: '#d4d4d4' },
});
