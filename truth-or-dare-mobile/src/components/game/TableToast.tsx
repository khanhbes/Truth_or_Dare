import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInUp, FadeOut, cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Heart, History, LockOpen, SkipForward, Star, TriangleAlert, Undo2 } from 'lucide-react-native';
import { TABLE_TIMING } from '@/shared/utils/motionTokens';
import { FONTS } from '@/theme';
import { useSmallPrint } from './tableStyles';

export interface TableNotice {
  /** 'spend': stars just spent, with the undo of a turn. */
  tone: 'warning' | 'gain' | 'calm' | 'restored' | 'spend';
  text: string;
  /** The card is new in the collection. */
  unlocked?: boolean;
}

interface TableToastProps {
  notice: TableNotice;
  /** The turn behind this message can still be taken back. */
  undo: { id: number; held: boolean; onUndo: () => void; onHold: (held: boolean) => void } | null;
  reduceMotion: boolean;
}

const TONES: Record<TableNotice['tone'], { border: string; bg: string; text: string }> = {
  warning: { border: 'rgba(252,211,77,0.45)', bg: '#2a1a08', text: '#fef3c7' },
  gain: { border: 'rgba(253,164,175,0.4)', bg: '#2b101b', text: '#fff1f2' },
  calm: { border: 'rgba(255,255,255,0.25)', bg: '#1b1418', text: '#f5f5f5' },
  restored: { border: 'rgba(110,231,183,0.4)', bg: '#06231a', text: '#d1fae5' },
  spend: { border: 'rgba(252,211,77,0.4)', bg: '#241a08', text: '#fffbeb' },
};

const ICONS: Record<TableNotice['tone'], React.ReactNode> = {
  warning: <TriangleAlert size={16} color="#fcd34d" />,
  gain: <Heart size={16} color="#fda4af" fill="rgba(251,113,133,0.7)" />,
  calm: <SkipForward size={16} color="#d4d4d4" />,
  restored: <History size={16} color="#6ee7b7" />,
  spend: <Star size={16} color="#fcd34d" fill="#fcd34d" />,
};

/** The line under "Hoàn tác" that runs out with the undo window; it stops while held. */
const UndoBar: React.FC<{ id: number; held: boolean }> = ({ id, held }) => {
  const left = useSharedValue(1);
  useEffect(() => {
    left.set(1);
  }, [id, left]);
  useEffect(() => {
    if (held) {
      cancelAnimation(left);
      return;
    }
    left.set(withTiming(0, { duration: TABLE_TIMING.undo * left.get(), easing: Easing.linear }));
  }, [held, id, left]);
  const style = useAnimatedStyle(() => ({ width: `${left.value * 100}%` }));
  return <Animated.View style={[styles.bar, style]} />;
};

/** A short message above the table, with "Hoàn tác" while the turn can be taken back. */
export const TableToast: React.FC<TableToastProps> = ({ notice, undo, reduceMotion }) => {
  const tone = TONES[notice.tone];
  const small = useSmallPrint();
  return (
    <Animated.View
      entering={reduceMotion ? FadeIn.duration(80) : FadeInUp.duration(180)}
      exiting={FadeOut.duration(150)}
      style={[styles.pill, { borderColor: tone.border, backgroundColor: tone.bg }]}
    >
      {ICONS[notice.tone]}
      <Text accessibilityLiveRegion="polite" style={[styles.text, { color: tone.text }]}>{notice.text}</Text>
      {notice.unlocked && (
        <View style={styles.unlocked}>
          <LockOpen size={14} color="#a7f3d0" />
          <Text style={[styles.unlockedText, small(12)]}>Lá mới</Text>
        </View>
      )}
      {undo && (
        <Pressable
          testID="undo"
          accessibilityRole="button"
          accessibilityLabel={notice.tone === 'spend' ? 'Hoàn tác, trả lại sao' : 'Hoàn tác lượt vừa rồi'}
          onPress={undo.onUndo}
          onPressIn={() => undo.onHold(true)}
          onPressOut={() => undo.onHold(false)}
          style={({ pressed }) => [styles.undo, pressed && { opacity: 0.8 }]}
        >
          <Undo2 size={15} color="#fde68a" />
          <Text style={styles.undoText}>Hoàn tác</Text>
          <UndoBar id={undo.id} held={undo.held} />
        </Pressable>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 12,
    paddingRight: 6,
    paddingVertical: 5,
    minHeight: 40,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: '100%',
  },
  text: { fontFamily: FONTS.bodyMedium, fontSize: 13, lineHeight: 17, flexShrink: 1 },
  unlocked: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  unlockedText: { fontFamily: FONTS.bodySemiBold, fontSize: 12, color: '#a7f3d0' },
  undo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(253,230,138,0.45)',
    backgroundColor: 'rgba(253,230,138,0.08)',
    overflow: 'hidden',
  },
  undoText: { fontFamily: FONTS.bodySemiBold, fontSize: 13, color: '#fde68a' },
  bar: { position: 'absolute', left: 0, bottom: 0, height: 2, backgroundColor: '#fde68a' },
});
