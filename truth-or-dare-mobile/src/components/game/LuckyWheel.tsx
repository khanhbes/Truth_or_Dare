/**
 * Vòng quay may mắn: once a game, a gift or a small playful thing for one of the two.
 * Same slices, timing and words as the web (truth-or-dare-for-couples/src/components/game/LuckyWheel.tsx).
 */
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';
import { CircleDot } from 'lucide-react-native';
import { SURPRISE_TEXT } from '@/shared/data/surpriseCopy';
import { soundEngine } from '@/utils/audio';
import { FONTS } from '@/theme';
import { EventPanel, eventStyles } from './EventTurn';
import { TableButton } from './TableButton';
import { tableText } from './tableStyles';

interface LuckyWheelProps {
  /** The names on the slices, clockwise from the top. */
  slices: readonly string[];
  reduceMotion: boolean;
  /** Spins: decides and gives the result (utils/surprises.ts), returns the slice and its words. */
  onSpin: () => { index: number; text: string };
  onDone: () => void;
  onSkip: () => void;
}

const SPIN_MS = 2200;
const COLORS = ['#7a1f3d', '#3b1a52', '#6b4a12', '#24304f'];

/** One slice of the wheel as an SVG path, from the centre of a 200×200 box. */
const slicePath = (index: number, count: number): string => {
  const start = ((index / count) * 360 - 90) * (Math.PI / 180);
  const end = (((index + 1) / count) * 360 - 90) * (Math.PI / 180);
  const point = (angle: number) => `${100 + 96 * Math.cos(angle)} ${100 + 96 * Math.sin(angle)}`;
  return `M100 100 L${point(start)} A96 96 0 0 1 ${point(end)} Z`;
};

export const LuckyWheel: React.FC<LuckyWheelProps> = ({ slices, reduceMotion, onSpin, onDone, onSkip }) => {
  const [result, setResult] = useState<string | null>(null);
  const [spinning, setSpinning] = useState(false);
  const angle = useSharedValue(0);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { height } = useWindowDimensions();
  // A low landscape phone keeps room for the title and the buttons.
  const size = Math.round(Math.max(112, Math.min(200, height * 0.34)));

  useEffect(() => {
    soundEngine.play('event');
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const discStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.get()}deg` }] }));

  const spin = () => {
    if (spinning || result !== null) return;
    const { index, text } = onSpin();
    const step = 360 / slices.length;
    // The chosen slice ends under the pointer at the top, after a few turns.
    const target = 360 * 5 - (index * step + step / 2);
    if (reduceMotion) {
      angle.set(target);
      setResult(text);
      return;
    }
    setSpinning(true);
    angle.set(withTiming(target, { duration: SPIN_MS, easing: Easing.bezier(0.17, 0.67, 0.21, 1) }));
    timeoutRef.current = setTimeout(() => {
      setSpinning(false);
      setResult(text);
    }, SPIN_MS);
  };

  return (
    <EventPanel
      reduceMotion={reduceMotion}
      footer={result !== null ? (
        <TableButton testID="wheel-done" variant="primary" label={SURPRISE_TEXT.wheelDone} onPress={onDone} style={styles.wide} />
      ) : (
        <View style={styles.row}>
          <TableButton testID="wheel-skip" label={SURPRISE_TEXT.wheelSkip} disabled={spinning} onPress={onSkip} style={styles.flex} />
          <TableButton
            testID="wheel-spin"
            variant="primary"
            icon={<CircleDot size={18} color="#171717" />}
            label={SURPRISE_TEXT.wheelSpin}
            disabled={spinning}
            onPress={spin}
            style={styles.flex}
          />
        </View>
      )}
    >
      <Text style={[eventStyles.title, { fontSize: 24 }]} accessibilityRole="header">{SURPRISE_TEXT.wheelTitle}</Text>
      <Text style={tableText.body}>{SURPRISE_TEXT.wheelLead}</Text>
      <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Animated.View style={[StyleSheet.absoluteFill, discStyle]}>
          <Svg width={size} height={size} viewBox="0 0 200 200">
            {slices.map((label, index) => {
              const middle = ((index + 0.5) / slices.length) * 360;
              return (
                <G key={index}>
                  <Path d={slicePath(index, slices.length)} fill={COLORS[index % COLORS.length]} stroke="rgba(255,226,176,0.55)" strokeWidth={1.2} />
                  <SvgText
                    x={100}
                    y={34}
                    transform={`rotate(${middle} 100 100)`}
                    textAnchor="middle"
                    fill="#fff4dc"
                    fontSize={12}
                    fontWeight="700"
                    fontFamily={FONTS.bodyBold}
                  >
                    {label}
                  </SvgText>
                </G>
              );
            })}
            <Circle cx={100} cy={100} r={14} fill="#160a10" stroke="rgba(255,226,176,0.7)" strokeWidth={2} />
          </Svg>
        </Animated.View>
        {/* The pointer at the top. */}
        <View style={styles.pointer} />
      </View>
      {result !== null && (
        <Text testID="wheel-text" style={styles.result} accessibilityLiveRegion="polite">{result}</Text>
      )}
    </EventPanel>
  );
};

const styles = StyleSheet.create({
  pointer: {
    position: 'absolute',
    top: -6,
    left: '50%',
    marginLeft: -9,
    width: 0,
    height: 0,
    borderLeftWidth: 9,
    borderRightWidth: 9,
    borderTopWidth: 16,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#fde68a',
  },
  result: { fontFamily: FONTS.bodySemiBold, fontSize: 16, lineHeight: 22, color: '#fef3c7', textAlign: 'center' },
  row: { flexDirection: 'row', gap: 8, alignSelf: 'stretch', maxWidth: 440, width: '100%' },
  flex: { flex: 1 },
  wide: { alignSelf: 'stretch', maxWidth: 440, width: '100%' },
});
