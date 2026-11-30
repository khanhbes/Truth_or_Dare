import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { TABLE_TIMING } from '@/shared/utils/motionTokens';
import { CardBack, type DeckKind } from './CardBack';

interface TableDeckProps {
  kind: DeckKind;
  /** idle: ready to draw · shuffling · behind: a card lies on top · gone: nothing left to draw. */
  phase: 'idle' | 'shuffling' | 'behind' | 'gone';
  onDraw?: () => void;
  width: number;
  height: number;
}

/** Where each card of the stack rests, bottom to top, and how far the shuffle throws it. */
const LAYERS = [
  { rotate: -5, y: 1.4, opacity: 0.55 },
  { rotate: 3.2, y: -0.8, opacity: 0.75 },
  { rotate: -1.6, y: 0.5, opacity: 0.9 },
  { rotate: 0, y: 0, opacity: 1 },
].map((layer, index) => {
  const side = index % 2 === 0 ? -1 : 1;
  return { ...layer, outX: side * (30 + index * 5), outY: -3 - index * 1.5, outR: side * (7 + index * 1.4), delay: index * 18 };
});

interface LayerProps {
  index: number;
  kind: DeckKind;
  shuffling: boolean;
  width: number;
  height: number;
}

const Layer: React.FC<LayerProps> = ({ index, kind, shuffling, width, height }) => {
  const layer = LAYERS[index];
  const out = useSharedValue(0);
  useEffect(() => {
    if (!shuffling) return;
    const half = (TABLE_TIMING.shuffle - 60) / 2;
    out.set(withDelay(layer.delay, withSequence(withTiming(1, { duration: half }), withTiming(0, { duration: half }))));
  }, [shuffling, layer.delay, out]);
  const moving = useAnimatedStyle(() => ({
    transform: [
      { translateX: (out.value * layer.outX * width) / 100 },
      { translateY: ((layer.y + out.value * (layer.outY - layer.y)) * height) / 100 },
      { rotate: `${layer.rotate + out.value * (layer.outR - layer.rotate)}deg` },
    ],
  }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: layer.opacity }, moving]}>
      <CardBack kind={kind} height={height} />
    </Animated.View>
  );
};

/** The one deck on the table: it never disappears, cards are drawn from it and fly off it. */
export const TableDeck: React.FC<TableDeckProps> = ({ kind, phase, onDraw, width, height }) => {
  const idle = phase === 'idle' && Boolean(onDraw);
  if (phase === 'gone') return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={idle ? 'auto' : 'none'}>
      <Pressable
        testID="table-deck"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        onPress={idle ? onDraw : undefined}
        style={[StyleSheet.absoluteFill, phase === 'behind' && { opacity: 0.4 }]}
      >
        {LAYERS.map((_, index) => (
          <Layer key={index} index={index} kind={kind} shuffling={phase === 'shuffling'} width={width} height={height} />
        ))}
      </Pressable>
    </View>
  );
};
