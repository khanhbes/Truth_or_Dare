import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View, useWindowDimensions } from 'react-native';
import ConfettiCannon from 'react-native-confetti-cannon';
import { onConfetti, type ConfettiKind } from '@/utils/confetti';

/** The colours of the web's three bursts. */
const BURSTS: Record<ConfettiKind, { count: number; colors: string[] }> = {
  milestone: { count: 70, colors: ['#FF6B9D', '#D4AF37', '#FF1493', '#FFFFFF'] },
  heart: { count: 70, colors: ['#fb7185', '#f9a8d4', '#fda4af', '#e2c275'] },
  final: { count: 90, colors: ['#f7e7b0', '#e2c275', '#d7b1ff', '#fff4d6'] },
};

/**
 * Draws the bursts the table fires (utils/confetti), never in the way of a tap. The table renders it
 * first, under its header, panels and card, so the words stay readable.
 */
export const ConfettiHost = () => {
  const { width, height } = useWindowDimensions();
  const [burst, setBurst] = useState<{ id: number; kind: ConfettiKind } | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    const stop = onConfetti((kind) => setBurst({ id: Date.now(), kind }));
    return () => {
      subscription.remove();
      stop();
    };
  }, []);

  if (!burst || reduceMotion) return null;
  const { count, colors } = BURSTS[burst.kind];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <ConfettiCannon
        key={burst.id}
        count={count}
        colors={colors}
        origin={{ x: width / 2, y: height * 0.6 }}
        explosionSpeed={320}
        fallSpeed={2600}
        fadeOut
        onAnimationEnd={() => setBurst((current) => (current?.id === burst.id ? null : current))}
      />
    </View>
  );
};
