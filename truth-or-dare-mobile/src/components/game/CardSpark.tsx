import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { TABLE_TIMING } from '@/shared/utils/motionTokens';

const SPARKS = Array.from({ length: 14 }, (_, index) => {
  const angle = (index / 14) * Math.PI * 2 + (index % 2 ? 0.2 : 0);
  const reach = 0.26 + (index % 3) * 0.06;
  return { dx: Math.cos(angle) * reach, dy: Math.sin(angle) * reach, delay: (index % 4) * 28 };
});

const Spark: React.FC<{ dx: number; dy: number; delay: number; size: number }> = ({ dx, dy, delay, size }) => {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(delay, withTiming(1, { duration: TABLE_TIMING.spark - 120, easing: Easing.out(Easing.cubic) })));
  }, [delay, t]);
  const style = useAnimatedStyle(() => ({
    opacity: t.value < 0.7 ? 1 : 1 - (t.value - 0.7) / 0.3,
    transform: [{ translateX: dx * size * t.value }, { translateY: dy * size * t.value }, { scale: 1 - t.value * 0.6 }],
  }));
  return <Animated.View style={[styles.spark, style]} />;
};

/** The everyday reward for a completed card. Confetti is kept for milestones. */
export const CardSpark: React.FC<{ size: number }> = ({ size }) => (
  <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center]}>
    {SPARKS.map((spark, index) => <Spark key={index} {...spark} size={size} />)}
  </View>
);

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  spark: {
    position: 'absolute',
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#fde68a',
    shadowColor: '#ff6b9d',
    shadowOpacity: 0.8,
    shadowRadius: 6,
  },
});
