/**
 * The five steps of Setup as a bar (the web's components/setup/SetupSteps.tsx): an icon and a
 * short name each, a tick on the ones already gone through, a gold line that follows the current
 * one. Any step opens from here; SetupScreen still asks for the names before leaving the first.
 */
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Check, Flame, Heart, HeartHandshake, Sparkles, Users, type LucideIcon } from 'lucide-react-native';
import { SETUP_STEPS, SETUP_TEXT, type SetupStepId } from '@/shared/data/setupGuide';
import { FONTS } from '@/theme';

const STEP_ICONS: Record<SetupStepId, LucideIcon> = {
  players: Users,
  levels: Flame,
  limits: HeartHandshake,
  style: Sparkles,
  ready: Heart,
};

export const SetupSteps: React.FC<{
  current: number;
  furthest: number;
  onOpen: (index: number) => void;
  style?: StyleProp<ViewStyle>;
}> = ({ current, furthest, onOpen, style }) => {
  const still = Boolean(useReducedMotion());
  const progress = useSharedValue(current / (SETUP_STEPS.length - 1));
  useEffect(() => {
    const to = current / (SETUP_STEPS.length - 1);
    progress.set(still ? to : withTiming(to, { duration: 400, easing: Easing.out(Easing.cubic) }));
  }, [current, still, progress]);
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: progress.get() }] }));

  return (
    <View style={[styles.bar, style]} accessibilityLabel={SETUP_TEXT.steps}>
      {/* The line runs between the first and the last icon, behind them. */}
      <View style={styles.track}>
        <Animated.View style={[styles.fill, fill]} />
      </View>
      {SETUP_STEPS.map((step, index) => {
        const Icon = STEP_ICONS[step.id];
        const isCurrent = index === current;
        const done = !isCurrent && index < furthest;
        return (
          <Pressable
            key={step.id}
            onPress={() => onOpen(index)}
            testID={`setup-step-${step.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${SETUP_TEXT.position(index, SETUP_STEPS.length)}: ${step.label}`}
            accessibilityState={{ selected: isCurrent }}
            aria-selected={isCurrent}
            style={styles.step}
          >
            <View style={[styles.dot, isCurrent ? styles.dotCurrent : done ? styles.dotDone : null]}>
              <Icon size={15} color={isCurrent ? '#171717' : done ? '#ffe4e6' : '#d4d4d4'} />
              {done && (
                <View style={styles.tick}>
                  <Check size={9} color="#171717" strokeWidth={3.5} />
                </View>
              )}
            </View>
            <Text numberOfLines={1} style={[styles.label, isCurrent && styles.labelCurrent]}>{step.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
};

const DOT = 30;

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'flex-start' },
  track: {
    position: 'absolute',
    top: DOT / 2 - 1,
    left: '10%',
    right: '10%',
    height: 2,
    overflow: 'hidden',
    borderRadius: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  fill: { flex: 1, backgroundColor: '#e3c05a', transformOrigin: 'left' },
  step: { flex: 1, minHeight: 44, alignItems: 'center', gap: 3 },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    backgroundColor: '#1b1016',
  },
  dotCurrent: { borderColor: '#fde68a', backgroundColor: '#d6b04a' },
  dotDone: { borderColor: 'rgba(253, 164, 175, 0.6)', backgroundColor: '#2a1520' },
  tick: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 15,
    height: 15,
    borderRadius: 7.5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#34d399',
  },
  label: { maxWidth: '100%', fontFamily: FONTS.bodyRegular, fontSize: 12, lineHeight: 15, color: '#d4d4d4' },
  labelCurrent: { fontFamily: FONTS.bodySemiBold, color: '#fef3c7' },
});
