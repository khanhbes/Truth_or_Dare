import React, { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { FONTS } from '@/theme';
import { useSmallPrint } from './tableStyles';

/** The colour of a tool, the same on every table (GAMEPLAY_VA_LOGIC.md, "Thẻ phép"). */
export type SpellTone = 'green' | 'violet' | 'orange' | 'lilac' | 'gold';

const TONES: Record<SpellTone, string> = {
  green: '110,231,183',
  violet: '196,181,253',
  orange: '253,186,116',
  lilac: '240,171,252',
  gold: '247,231,176',
};

const tint = (tone: SpellTone, alpha: number) => `rgba(${TONES[tone]},${alpha})`;

export interface SpellTile {
  /** testID of the tile, read by scripts (the web's data-action). */
  action: string;
  icon: LucideIcon;
  /** Twelve characters or so; a longer one (a long name) is cut. */
  name: string;
  /** Stars it costs; 0 is free and shows no price. */
  cost: number;
  /** Stars in the wallet that pays: a tile the couple cannot afford says how many are missing. */
  balance?: number;
  /** The second line while it can be used: the wallet ("Ví 5★", "Ví chung 12★") or the rule of a free one. */
  wallet: string;
  tone: SpellTone;
  /** ready: it can be used now · short: not enough stars · done: used this turn. */
  status: 'ready' | 'short' | 'done';
  /** Said instead of the wallet once done ("Đã đổi lượt này"). */
  doneText?: string;
  /** Read by screen readers: what it does and what it costs. */
  label: string;
  onUse: () => void;
}

/** Under the name: the wallet, how many stars are missing, or what was done. */
const secondLine = (tile: SpellTile): string => {
  if (tile.status === 'done') return tile.doneText ?? 'Đã dùng';
  if (tile.status === 'short') return tile.balance === undefined ? `Cần ${tile.cost}★` : `Thiếu ${tile.cost - tile.balance}★`;
  return tile.wallet;
};

/** A band of light across a tile the couple can afford, every 5.2 s (as on the web). */
const Shine: React.FC = () => {
  const width = useSharedValue(0);
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withDelay(1200, withRepeat(
      withSequence(
        withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.ease) }),
        withDelay(3800, withTiming(0, { duration: 0 })),
      ),
      -1,
      false,
    )));
    return () => cancelAnimation(progress);
  }, [progress]);
  const style = useAnimatedStyle(() => {
    const band = width.value * 0.35;
    return {
      width: band,
      opacity: progress.value > 0 && progress.value < 1 ? 1 : 0,
      transform: [{ translateX: -band + progress.value * (width.value + band * 2) }, { rotate: '14deg' }],
    };
  });
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={(event: LayoutChangeEvent) => width.set(event.nativeEvent.layout.width)}
    >
      <Animated.View style={[styles.shine, style]} />
    </View>
  );
};

const Tile: React.FC<{ tile: SpellTile; still: boolean }> = ({ tile, still }) => {
  const small = useSmallPrint();
  const ready = tile.status === 'ready';
  const second = secondLine(tile);
  const Icon = tile.icon;
  // Stars spent: a ring of light from the icon (1 = at rest).
  const cast = useSharedValue(1);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);
  const ringStyle = useAnimatedStyle(() => ({
    opacity: cast.value >= 1 ? 0 : (1 - cast.value) * 0.8,
    transform: [{ scale: 1 + cast.value * 0.9 }],
  }));
  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: cast.value >= 1 ? 1 : 1 + 0.12 * Math.sin(Math.PI * cast.value) }],
  }));
  return (
    <Pressable
      testID={tile.action}
      accessibilityRole="button"
      accessibilityLabel={ready ? tile.label : `${tile.label}. ${second}${tile.status === 'short' ? `, ${tile.wallet}` : ''}`}
      accessibilityState={{ disabled: !ready }}
      disabled={!ready}
      onPress={() => {
        if (!still) cast.set(withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: 600, easing: Easing.out(Easing.quad) })));
        tile.onUse();
      }}
      style={({ pressed }) => [
        styles.tile,
        { borderColor: tint(tile.tone, 0.42) },
        pressed && ready && styles.pressed,
        !ready && styles.dim,
      ]}
    >
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: tint(tile.tone, 0.1) }]} />
      {ready && !still && <Shine />}
      <Animated.View style={[styles.icon, { backgroundColor: tint(tile.tone, 0.2), borderColor: tint(tile.tone, 0.5) }, iconStyle]}>
        <Icon size={16} color={tint(tile.tone, 1)} />
        <Animated.View pointerEvents="none" style={[styles.ring, { borderColor: tint(tile.tone, 0.75) }, ringStyle]} />
      </Animated.View>
      <View style={styles.text}>
        <View style={styles.nameRow}>
          <Text numberOfLines={1} style={[styles.title, small(13)]}>{tile.name}</Text>
          {tile.cost > 0 && (
            <Text style={[styles.cost, { color: tint(tile.tone, 1), backgroundColor: tint(tile.tone, 0.2) }, small(12)]}>{tile.cost}★</Text>
          )}
        </View>
        <Text numberOfLines={1} style={[styles.wallet, small(12)]}>{second}</Text>
      </View>
    </Pressable>
  );
};

/**
 * The star tools beside the card as tiles: an icon in its colour, the name, the price and the wallet
 * it comes from. A tile the couple can afford catches the light now and then; one they cannot afford
 * is dimmed and says how many stars are missing. The same tiles as the web (SpellTiles.tsx there).
 */
export const SpellTiles: React.FC<{
  tiles: readonly SpellTile[];
  /** A short line under (column) or beside (row) the tiles. */
  note?: string;
  /** column: stacked in the action column · row: side by side (the last-card shop). */
  direction?: 'column' | 'row';
}> = ({ tiles, note, direction = 'column' }) => {
  const still = Boolean(useReducedMotion());
  const small = useSmallPrint();
  if (!tiles.length && !note) return null;
  return (
    <View style={direction === 'row' ? styles.row : styles.column}>
      {tiles.map((tile) => (
        <View key={tile.action} style={direction === 'row' ? styles.rowItem : null}>
          <Tile tile={tile} still={still} />
        </View>
      ))}
      {note ? <Text style={[styles.note, small(12)]}>{note}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  column: { gap: 6, alignSelf: 'stretch' },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 8 },
  rowItem: { minWidth: 150, maxWidth: 230, flexGrow: 1, flexBasis: 0 },
  tile: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderRadius: 16,
    backgroundColor: '#181014',
    paddingLeft: 7,
    paddingRight: 10,
    paddingVertical: 5,
  },
  pressed: { transform: [{ scale: 0.97 }] },
  dim: { opacity: 0.62 },
  shine: {
    position: 'absolute',
    top: '-50%',
    bottom: '-50%',
    left: 0,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  icon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
  },
  text: { flex: 1, minWidth: 0, gap: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  title: { flexShrink: 1, fontFamily: FONTS.bodyBold, fontSize: 13, lineHeight: 17, color: '#ffffff' },
  cost: {
    overflow: 'hidden',
    borderRadius: 999,
    paddingHorizontal: 6,
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
    lineHeight: 16,
  },
  wallet: { fontFamily: FONTS.bodyRegular, fontSize: 12, lineHeight: 16, color: 'rgba(229,229,229,0.88)' },
  note: { fontFamily: FONTS.bodyRegular, fontSize: 12, lineHeight: 16, color: '#d4d4d4', textAlign: 'center' },
});
