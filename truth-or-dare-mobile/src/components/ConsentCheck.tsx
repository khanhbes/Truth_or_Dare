/**
 * The 18+ and consent tick, on the last page of Setup and for playing again without Setup (the
 * web's ConsentCheck.tsx): asked before every game, never remembered. Pressing start without it
 * lights the box up, says what is missing and shakes it.
 */
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { Check, ShieldCheck } from 'lucide-react-native';
import { CONSENT_TEXT, CONSENT_TITLE, REPLAY_TEXT } from '@/shared/data/gameOptions';
import { soundEngine } from '@/utils/audio';
import { COLORS, FONTS } from '@/theme';

interface ConsentCheckProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Start was pressed without the tick: the box lights up and says what is missing. */
  attention?: boolean;
  /** Counts those presses; each one shakes the box (not with reduced motion) and buzzes. */
  nudge?: number;
  compact?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  /** A line under the text, inside the box and read with it (Setup adds the stop word). */
  note?: string;
  noteTestID?: string;
}

export const ConsentCheck: React.FC<ConsentCheckProps> = ({
  checked,
  onChange,
  attention = false,
  nudge = 0,
  compact = false,
  testID = 'replay-consent',
  style,
  note,
  noteTestID,
}) => {
  const reduceMotion = Boolean(useReducedMotion());
  const shake = useSharedValue(0);
  useEffect(() => {
    if (!nudge) return;
    soundEngine.haptic(30);
    if (reduceMotion) return;
    shake.set(withSequence(
      withTiming(-7, { duration: 50 }),
      withTiming(7, { duration: 70 }),
      withTiming(-4, { duration: 60 }),
      withTiming(0, { duration: 60 }),
    ));
  }, [nudge, reduceMotion, shake]);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }] }));
  const warn = attention && !checked;

  return (
    <Animated.View style={[shakeStyle, style]}>
      <Pressable
        testID={testID}
        accessibilityRole="checkbox"
        aria-checked={checked}
        accessibilityLabel={`${CONSENT_TITLE}. ${CONSENT_TEXT}${note ? ` ${note}` : ''}`}
        onPress={() => onChange(!checked)}
        style={({ pressed }) => [
          styles.box,
          compact && styles.compact,
          checked ? styles.boxOn : warn ? styles.boxWarn : null,
          pressed && { opacity: 0.85 },
        ]}
      >
        <View style={[styles.tick, checked ? styles.tickOn : warn ? styles.tickWarn : null]}>
          {checked && <Check size={13} color="#fff" strokeWidth={3} />}
        </View>
        <View style={styles.copy}>
          <View style={styles.titleRow}>
            <ShieldCheck size={15} color="#6ee7b7" />
            <Text style={styles.title} numberOfLines={1}>{CONSENT_TITLE}</Text>
          </View>
          <Text style={[styles.text, warn && styles.textWarn]} accessibilityLiveRegion="polite">
            {warn ? <Text style={styles.missing}>{REPLAY_TEXT.missing} </Text> : null}
            {CONSENT_TEXT}
          </Text>
          {note ? <Text testID={noteTestID} style={styles.note}>{note}</Text> : null}
        </View>
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderColor: 'rgba(244,63,94,0.3)',
    backgroundColor: 'rgba(244,63,94,0.045)',
  },
  compact: { paddingVertical: 7, gap: 9 },
  boxOn: { borderColor: 'rgba(52,211,153,0.45)', backgroundColor: 'rgba(16,185,129,0.07)' },
  boxWarn: { borderColor: 'rgba(251,113,133,0.85)', backgroundColor: 'rgba(244,63,94,0.12)' },
  tick: {
    width: 22,
    height: 22,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: COLORS.neutral400,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickOn: { borderColor: '#34d399', backgroundColor: '#34d399' },
  tickWarn: { borderColor: '#fb7185' },
  copy: { flex: 1, minWidth: 0 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { flexShrink: 1, fontFamily: FONTS.bodySemiBold, fontSize: 13, color: '#fff' },
  text: { fontFamily: FONTS.bodyRegular, fontSize: 12, lineHeight: 16, color: COLORS.neutral300, marginTop: 2 },
  textWarn: { color: '#fecdd3' },
  missing: { fontFamily: FONTS.bodySemiBold, color: '#fda4af' },
  note: { fontFamily: FONTS.bodyRegular, fontSize: 12, lineHeight: 16, color: COLORS.neutral400, marginTop: 4 },
});
