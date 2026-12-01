/**
 * The chibi figure beside the card and in the garment dialogs: the app version of the web's
 * components/OutfitFigure.tsx, drawn the same way. The garments come from
 * src/shared/components/outfitGarments.tsx, converted from the web by scripts/sync-shared.mjs.
 *
 * The web's CSS motion is redone with Reanimated on whole layers (moving a View runs the same on
 * iOS, Android and the web build; animating SVG attributes does not):
 *  - the figure sways and breathes, and the halo glows behind the player whose turn it is;
 *  - hearts rise above that player when the moment is warm (`mood`);
 *  - a garment that comes off flies up or slides down and fades, with a burst of sparkles, and
 *    the figure gives a small bounce.
 * Reduced motion on the phone stops all of it. Undressed areas never get anatomical detail.
 */
import React, { useEffect, useId, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { GarmentConfig, GarmentSlot, OutfitConfig, OutfitState, PlayerPresentation } from '@/shared/types';
import { getDisplayGarment, getWornGarmentMap } from '@/shared/utils/wardrobe';
import { drawGarment } from '@/shared/components/outfitGarments';
import { FONTS } from '@/theme';

const LAYER_ORDER: GarmentSlot[] = ['underwear', 'bra', 'pants', 'shirt'];
const VIEW_WIDTH = 220;
const VIEW_HEIGHT = 420;

/** Where the sparkle burst starts when a garment comes off. */
const GARMENT_CENTER: Record<GarmentSlot, readonly [number, number]> = {
  shirt: [110, 168],
  bra: [110, 152],
  pants: [110, 286],
  underwear: [110, 226],
};

/** Garments lifted over the head fly up; the others slide down. */
const LEAVES_UP: Record<GarmentSlot, boolean> = { shirt: true, bra: true, pants: false, underwear: false };

const BURST_RAYS: readonly (readonly [number, number])[] = [
  [-30, -18], [30, -20], [-36, 10], [36, 8], [-12, -34], [14, 30],
];

const LEAVE_MS = 900;
const STAR = 'M0-5 1.3-1.3 5 0 1.3 1.3 0 5-1.3 1.3-5 0-1.3-1.3Z';

export interface OutfitFigureProps {
  outfit: OutfitConfig;
  state?: OutfitState;
  remainingSlots?: GarmentSlot[];
  interactiveSlots?: GarmentSlot[];
  selectedSlot?: GarmentSlot | null;
  previewRemovedSlot?: GarmentSlot | null;
  editingSlot?: GarmentSlot | null;
  onSelectSlot?: (slot: GarmentSlot) => void;
  active?: boolean;
  compact?: boolean;
  name?: string;
  ariaLabel?: string;
  /** 0–1: how warm the moment is. Deepens the blush, opens the smile, adds hearts. */
  mood?: number;
  /** Room for the figure (the web sizes it with CSS). */
  width?: number;
  height?: number;
  /** Stands still, as with reduced motion: a picture its viewer paused (the welcome). */
  still?: boolean;
}

type GarmentMap = Partial<Record<GarmentSlot, GarmentConfig>>;

interface PaintIds {
  skin: string;
  skinShade: string;
  hair: string;
  hairShine: string;
}

const MALE_TORSO = 'M82 113c7-9 17-13 28-13 12 0 22 4 29 13 8 12 9 34 4 57-2 15-1 40 2 60-17 12-53 12-70 0 3-20 4-45 2-60-5-23-3-45 5-57Z';
const FEMALE_TORSO = 'M84 113c7-9 16-13 26-13 11 0 20 4 27 13 8 12 8 33 3 55-3 13-1 24 2 37 2 8 3 17 3 25-17 13-53 13-70 0 0-8 1-17 3-25 3-13 5-24 2-37-5-22-4-43 4-55Z';

const Face = ({ presentation, mood }: { presentation: PlayerPresentation; mood: number }) => {
  const female = presentation === 'female';
  const eyeRx = female ? 4.4 : 4.1;
  const eyeRy = female ? 5.7 : 5.2;
  const blush = Math.round((0.2 + mood * 0.55) * 20) / 20;
  return (
    <G>
      {/* soft light on the cheek gives the face some roundness */}
      <Ellipse cx="101" cy="52" rx="21" ry="17" fill="#fff6f0" opacity={0.13} />
      <G fill="none" stroke={female ? '#5a3142' : '#35212b'} strokeLinecap="round" strokeWidth={female ? 1.7 : 2.4}>
        <Path d={female ? 'M90.5 55.5c3-2.2 7.5-2.6 10.5-1.2' : 'M90 55c3.2-2.4 8.2-2.8 11.4-1.2'} />
        <Path d={female ? 'M119 54.3c3 -1.4 7.5-1 10.5 1.2' : 'M118.6 53.8c3.2-1.6 8.2-1.2 11.4 1.2'} />
      </G>
      <Ellipse cx="96.5" cy="64" rx={eyeRx} ry={eyeRy} fill="#2b1720" />
      <Ellipse cx="123.5" cy="64" rx={eyeRx} ry={eyeRy} fill="#2b1720" />
      <Ellipse cx="96.5" cy="65.8" rx={eyeRx * 0.62} ry={eyeRy * 0.42} fill={female ? '#7a3b55' : '#5a3a2e'} opacity={0.85} />
      <Ellipse cx="123.5" cy="65.8" rx={eyeRx * 0.62} ry={eyeRy * 0.42} fill={female ? '#7a3b55' : '#5a3a2e'} opacity={0.85} />
      <Circle cx="98" cy="61.8" r="1.7" fill="#fff" />
      <Circle cx="125" cy="61.8" r="1.7" fill="#fff" />
      <Circle cx="95.4" cy="66.6" r="0.8" fill="#fff" opacity={0.8} />
      <Circle cx="122.4" cy="66.6" r="0.8" fill="#fff" opacity={0.8} />
      {female && (
        <Path d="M91.6 60.4 88.6 58.6M92.8 58.7 90.6 56.4M128.4 60.4l3-1.8M127.2 58.7l2.2-2.3" fill="none" stroke="#2b1720" strokeLinecap="round" strokeWidth="1.3" />
      )}
      <Path d="M110.4 69.6c1.2 1.5 1.3 2.8.1 3.8" fill="none" stroke="#b0646a" strokeLinecap="round" strokeWidth="1.4" opacity={0.55} />
      <Ellipse cx="88" cy="72.5" rx="7.2" ry="3.7" fill="#f2808f" opacity={blush} />
      <Ellipse cx="132" cy="72.5" rx="7.2" ry="3.7" fill="#f2808f" opacity={blush} />
      {mood >= 0.5 ? (
        <Path d="M103.8 76.6c4 5.4 8.8 5.4 12.6 0-4.2 1.4-8.4 1.4-12.6 0Z" fill={female ? '#a83d57' : '#8a3a48'} />
      ) : (
        <Path d="M104.5 77.4c3.4 2.7 7.8 2.7 11 0" fill="none" stroke={female ? '#b04a60' : '#8c4750'} strokeLinecap="round" strokeWidth="2" />
      )}
    </G>
  );
};

const MaleHead = ({ paint, mood }: { paint: PaintIds; mood: number }) => (
  <G transform="rotate(-4 110 59)">
    <Circle cx="77" cy="63" r="7.2" fill="#d98b84" />
    <Circle cx="143" cy="63" r="7.2" fill="#c97d79" />
    <Path d="M76 61c1.6-1.4 3.6-1.2 4.4.6M144 61c-1.6-1.4-3.6-1.2-4.4.6" fill="none" stroke="#a85d5f" strokeLinecap="round" strokeWidth="1.2" opacity={0.6} />
    <Ellipse cx="110" cy="59" rx="34" ry="38" fill={`url(#${paint.skin})`} />
    <Face presentation="male" mood={mood} />
    <Path
      d="M76 66C71 37 88 13 111 13s40 22 35 53q-2-14-5-23q-2 5-5 8q-4-6-8-10q-3 5-6 9q-4-6-8-10q-3 6-6 9q-4-5-8-8q-3 5-7 8q-3-4-6-6q-3 6-5 11q-2 4-2 15Z"
      fill={`url(#${paint.hair})`}
    />
    <Path d="M86 30c8-9 22-12 35-8" fill="none" stroke={`url(#${paint.hairShine})`} strokeLinecap="round" strokeWidth="3.4" />
    <Path d="M104 22c-4 4-6 9-6 14M121 22c2 5 2 10 0 15" fill="none" stroke="#1f1218" strokeLinecap="round" strokeWidth="1.2" opacity={0.35} />
  </G>
);

const FemaleHead = ({ paint, mood }: { paint: PaintIds; mood: number }) => (
  <G transform="rotate(4 110 59)">
    <Circle cx="78" cy="63" r="6.6" fill="#d98b84" />
    <Circle cx="142" cy="63" r="6.6" fill="#c97d79" />
    <Ellipse cx="110" cy="59" rx="33" ry="38" fill={`url(#${paint.skin})`} />
    <Face presentation="female" mood={mood} />
    <Path
      d="M76 66C71 35 89 13 111 13c23 0 40 20 35 53-3-12-6-19-10-25-11 8-31 12-50 12-4 3-7 7-10 13Z"
      fill={`url(#${paint.hair})`}
    />
    <Path d="M136 41c-11 8-30 12-48 12" fill="none" stroke="#2a1520" strokeLinecap="round" strokeWidth="1.3" opacity={0.4} />
    <Path d="M78 60c-5 15-4 31 1 45" fill="none" stroke={`url(#${paint.hair})`} strokeLinecap="round" strokeWidth="7" />
    <Path d="M142 58c5 15 4 31-1 45" fill="none" stroke={`url(#${paint.hair})`} strokeLinecap="round" strokeWidth="7" />
    <Path d="M88 27c9-8 23-10 36-5" fill="none" stroke={`url(#${paint.hairShine})`} strokeLinecap="round" strokeWidth="3.6" />
    {/* small golden heart clip */}
    <Path d="M131 33.5c-1.6-2.6-5.4-1.4-4.9 1.5.4 2 2.8 3.4 4.9 5 2.1-1.6 4.5-3 4.9-5 .5-2.9-3.3-4.1-4.9-1.5Z" fill="#e8c46a" stroke="#fff3c4" strokeWidth="0.7" />
  </G>
);

interface BaseProps {
  paint: PaintIds;
  garments: GarmentMap;
  clipPrefix: string;
  mood: number;
}

const MaleBase = ({ paint, garments, clipPrefix, mood }: BaseProps) => {
  const armClip = garments.shirt ? `url(#${clipPrefix}-a)` : undefined;
  // Underwear leaves the thighs visible below its leg openings, so only trousers hide the legs.
  const legClip = garments.pants ? `url(#${clipPrefix}-${garments.pants.styleId === 'shorts' ? 'ls' : 'll'})` : undefined;
  return (
    <G>
      <G clipPath={armClip}>
        <Path d="M80 124c-12 15-16 37-13 59 2 17 8 32 16 45" fill="none" stroke={`url(#${paint.skin})`} strokeLinecap="round" strokeWidth="20" />
        <Path d="M140 124c12 16 16 36 13 57-2 16-8 30-15 43" fill="none" stroke={`url(#${paint.skin})`} strokeLinecap="round" strokeWidth="20" />
        <Circle cx="83" cy="230" r="10.5" fill={`url(#${paint.skin})`} />
        <Circle cx="138" cy="226" r="10.5" fill={`url(#${paint.skin})`} />
        <Path d="M79 234c2 2 5 3 8 2M134 230c2 2 5 3 8 2" fill="none" stroke="#a85d5f" strokeLinecap="round" strokeWidth="1.2" opacity={0.45} />
      </G>
      <G clipPath={legClip}>
        <Path d="M94 231c-1 43-7 96-9 144" fill="none" stroke={`url(#${paint.skin})`} strokeLinecap="round" strokeWidth="25" />
        <Path d="M126 231c4 44 8 95 5 144" fill="none" stroke={`url(#${paint.skin})`} strokeLinecap="round" strokeWidth="25" />
        <Path d="M86 300c3 2 7 2 10 0M122 300c3 2 7 2 10 0" fill="none" stroke="#a85d5f" strokeLinecap="round" strokeWidth="1.3" opacity={0.4} />
      </G>
      <Path d={MALE_TORSO} fill={`url(#${paint.skin})`} />
      <Path d={MALE_TORSO} fill={`url(#${paint.skinShade})`} />
      <Path d="M95 113c5 3 10 3 14 1M112 114c4 2 9 2 14-1" fill="none" stroke="#b46a6e" strokeLinecap="round" strokeWidth="1.3" opacity={0.45} />
      <Path d="M98 82h25l3 27c-7 8-25 8-32 0Z" fill={`url(#${paint.skin})`} />
      <Ellipse cx="110" cy="95" rx="13" ry="4.5" fill="#9e5b60" opacity={0.32} />
      <MaleHead paint={paint} mood={mood} />
      <Path d="M74 221c5 3 11 2 15-2M135 218c5 4 11 4 15 0" fill="none" stroke="#9e5b60" strokeLinecap="round" strokeWidth="2" opacity={0.35} />
      <Path d="M72 382c9-4 19-3 27 2l4 9c-11 6-33 6-43 0 1-5 5-9 12-11Zm52 2c9-5 20-4 27 1 6 4 8 8 8 11-11 5-31 4-41-2Z" fill="#7d4a52" />
      <Path d="M66 388c8-3 20-3 30 0M126 388c8-3 20-3 30 0" fill="none" stroke="#fff" strokeLinecap="round" strokeOpacity={0.22} strokeWidth="1.6" />
    </G>
  );
};

const FemaleBase = ({ paint, garments, clipPrefix, mood }: BaseProps) => {
  const armClip = garments.shirt && garments.shirt.styleId !== 'camisole' ? `url(#${clipPrefix}-a)` : undefined;
  const legClip = garments.pants ? `url(#${clipPrefix}-${garments.pants.styleId === 'shorts' ? 'ls' : 'll'})` : undefined;
  return (
    <G>
      {/* long hair falls behind the shoulders */}
      <Path
        d="M72 60C68 30 88 11 111 11c24 0 43 19 39 49-1 22 6 44 2 66-4 14-16 18-24 10 6-18 4-36 2-50H90c-2 14-4 32 2 50-8 8-20 4-24-10-4-22 3-44 4-66Z"
        fill={`url(#${paint.hair})`}
      />
      <G clipPath={armClip}>
        <Path d="M81 124c-12 16-15 38-11 59 3 17 8 32 15 45" fill="none" stroke={`url(#${paint.skin})`} strokeLinecap="round" strokeWidth="19" />
        <Path d="M139 124c12 15 15 34 11 53-3 15-9 28-16 40" fill="none" stroke={`url(#${paint.skin})`} strokeLinecap="round" strokeWidth="19" />
        <Circle cx="85" cy="230" r="9.6" fill={`url(#${paint.skin})`} />
        <Circle cx="134" cy="219" r="9.6" fill={`url(#${paint.skin})`} />
        <Path d="M81 234c2 2 5 3 8 2M130 223c2 2 5 3 8 2" fill="none" stroke="#a85d5f" strokeLinecap="round" strokeWidth="1.2" opacity={0.45} />
      </G>
      <G clipPath={legClip}>
        <Path d="M95 232c-3 43-8 95-6 143" fill="none" stroke={`url(#${paint.skin})`} strokeLinecap="round" strokeWidth="24" />
        <Path d="M125 232c7 43 11 94 5 143" fill="none" stroke={`url(#${paint.skin})`} strokeLinecap="round" strokeWidth="24" />
        <Path d="M87 300c3 2 7 2 10 0M122 300c3 2 7 2 10 0" fill="none" stroke="#a85d5f" strokeLinecap="round" strokeWidth="1.3" opacity={0.4} />
      </G>
      <Path d={FEMALE_TORSO} fill={`url(#${paint.skin})`} />
      <Path d={FEMALE_TORSO} fill={`url(#${paint.skinShade})`} />
      <Path d="M96 113c4 3 9 3 13 1M112 114c4 2 8 2 12-1" fill="none" stroke="#b46a6e" strokeLinecap="round" strokeWidth="1.2" opacity={0.42} />
      <Path d="M98 82h24l4 27c-7 8-25 8-32 0Z" fill={`url(#${paint.skin})`} />
      <Ellipse cx="110" cy="95" rx="12" ry="4.3" fill="#9e5b60" opacity={0.3} />
      <FemaleHead paint={paint} mood={mood} />
      <Path d="M76 222c5 4 11 3 15-1M132 213c5 4 11 4 15 0" fill="none" stroke="#9e5b60" strokeLinecap="round" strokeWidth="2" opacity={0.35} />
      <Path d="M77 382c8-5 19-4 27 1l2 9c-12 6-32 6-42 0 1-4 6-8 13-10Zm46 2c9-5 20-4 27 1 5 3 8 7 8 10-11 5-30 4-41-2Z" fill="#a0546a" />
      <Path d="M70 388c8-3 19-3 28 0M124 388c8-3 19-3 28 0" fill="none" stroke="#fff" strokeLinecap="round" strokeOpacity={0.25} strokeWidth="1.6" />
    </G>
  );
};

/**
 * Soft light over areas no garment covers any more. The figure never shows
 * anatomical detail; the glow keeps an undressed character tasteful.
 */
const ModestyGlow = ({ presentation, garments, veilId }: { presentation: PlayerPresentation; garments: GarmentMap; veilId: string }) => {
  const chestOpen = presentation === 'female' && !garments.shirt && !garments.bra;
  const hipsOpen = !garments.pants && !garments.underwear;
  if (!chestOpen && !hipsOpen) return null;
  const twinkles = [
    ...(chestOpen ? [[92, 144], [129, 156]] : []),
    ...(hipsOpen ? [[96, 222], [126, 232]] : []),
  ];
  return (
    <G>
      {chestOpen && <Ellipse cx="110" cy="150" rx="31" ry="17" fill={`url(#${veilId})`} />}
      {hipsOpen && <Ellipse cx="110" cy="226" rx="36" ry="22" fill={`url(#${veilId})`} />}
      {twinkles.map(([x, y]) => (
        <Path key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(0.8)`} d={STAR} fill="#fff6d8" opacity={0.4} />
      ))}
    </G>
  );
};

/** One garment: the selection rim when picked, the fabric, its details and its shading. */
const GarmentLayer = ({
  presentation,
  slot,
  garment,
  clip,
  shadeH,
  shadeV,
  selected,
  previewRemoved,
  dimmed,
  outlineWidth,
  onPress,
}: {
  presentation: PlayerPresentation;
  slot: GarmentSlot;
  garment: GarmentConfig;
  clip: string;
  shadeH: string;
  shadeV: string;
  selected: boolean;
  previewRemoved: boolean;
  dimmed: boolean;
  outlineWidth: number;
  onPress?: () => void;
}) => {
  const drawing = drawGarment(presentation, slot, garment);
  return (
    <G
      opacity={previewRemoved ? 0.16 : dimmed ? 0.25 : 1}
      transform={previewRemoved ? 'translate(0 11) rotate(2.5 110 210)' : undefined}
      onPress={onPress}
    >
      {/* Drawn first: the garment covers the inner half of the stroke, leaving a rim around it. */}
      {selected && (
        <>
          <G stroke="#fb7185" strokeOpacity={0.55} strokeWidth={outlineWidth * 2.4} strokeLinejoin="round">{drawing.shape}</G>
          <G stroke="#ffffff" strokeOpacity={0.85} strokeWidth={outlineWidth} strokeLinejoin="round">{drawing.shape}</G>
        </>
      )}
      {drawing.shape}
      {drawing.detail && <G clipPath={`url(#${clip})`}>{drawing.detail}</G>}
      {/* Fabric volume: side shadows and a soft highlight, clipped to the garment. */}
      <G clipPath={`url(#${clip})`}>
        <Rect x="40" y="90" width="140" height="310" fill={`url(#${shadeH})`} />
        <Rect x="40" y="90" width="140" height="310" fill={`url(#${shadeV})`} />
      </G>
    </G>
  );
};

/**
 * A clock in seconds for one figure, running while it moves; sway, breath, halo and hearts all
 * read it, so a figure costs one animation however much of it moves.
 */
const useClock = (running: boolean): SharedValue<number> => {
  const clock = useSharedValue(0);
  useEffect(() => {
    if (!running) {
      cancelAnimation(clock);
      clock.set(0);
      return undefined;
    }
    clock.set(0);
    clock.set(withRepeat(withTiming(3600, { duration: 3600 * 1000, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(clock);
  }, [running, clock]);
  return clock;
};

/** 0 → 1 → 0 once per period, smoothly. */
const wave = (seconds: number, period: number) => {
  'worklet';
  return (1 - Math.cos((seconds / period) * 2 * Math.PI)) / 2;
};

const Halo = ({ size, active, clock, gradientId }: { size: number; active: boolean; clock: SharedValue<number>; gradientId: string }) => {
  const style = useAnimatedStyle(() => {
    const lift = { translateY: -size * 0.04 };
    if (!active) return { opacity: 0.45, transform: [lift, { scale: 1 }] };
    const glow = wave(clock.get(), 2.8);
    return { opacity: 0.42 + glow * 0.44, transform: [lift, { scale: 0.92 + glow * 0.16 }] };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.halo, { width: size, height: size }, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={gradientId}>
            <Stop offset="0" stopColor="#fb7185" stopOpacity={0.22} />
            <Stop offset="0.96" stopColor="#fb7185" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${gradientId})`} />
      </Svg>
    </Animated.View>
  );
};

const HEARTS = [
  { left: '12%', size: 11, delay: 0 },
  { left: '48%', size: 14, delay: 1.1 },
  { left: '80%', size: 10, delay: 2.2 },
] as const;

const Heart = ({ clock, left, size, delay }: { clock: SharedValue<number>; left: `${number}%`; size: number; delay: number }) => {
  const style = useAnimatedStyle(() => {
    const seconds = clock.get() - delay;
    if (seconds < 0) return { opacity: 0 };
    const progress = (seconds % 3.4) / 3.4;
    const eased = 1 - (1 - progress) * (1 - progress);
    return {
      opacity: progress < 0.18 ? (progress / 0.18) * 0.9 : 0.9 * (1 - (progress - 0.18) / 0.82),
      transform: [{ translateY: -42 * eased }, { scale: 0.6 + 0.5 * eased }, { rotate: `${10 * eased}deg` }],
    };
  });
  return <Animated.Text style={[styles.heart, { left, fontSize: size }, style]}>♥</Animated.Text>;
};

/** One spark of the burst: flies out from the garment, spins, grows and fades. */
const Spark = ({ index, dx, dy, x, y, scale }: { index: number; dx: number; dy: number; x: number; y: number; scale: number }) => {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withDelay(index * 35, withTiming(1, { duration: 780, easing: Easing.bezier(0.2, 0.8, 0.3, 1) })));
  }, [index, progress]);
  const size = Math.max(8, 10 * scale);
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: p === 0 ? 0 : p < 0.25 ? p / 0.25 : 1 - (p - 0.25) / 0.75,
      transform: [
        { translateX: dx * scale * p },
        { translateY: dy * scale * p },
        { scale: 0.2 + 0.95 * p },
        { rotate: `${90 * p}deg` },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.spark, { left: x - size / 2, top: y - size / 2, width: size, height: size }, style]}>
      <Svg width={size} height={size} viewBox="-5 -5 10 10">
        <Path d={STAR} fill={index % 2 ? '#ffd27a' : '#ffc2d4'} />
      </Svg>
    </Animated.View>
  );
};

/** A garment that just came off: drawn on its own layer, which flies away and fades. */
const LeavingGarment = ({
  presentation,
  slot,
  garment,
  width,
  height,
}: {
  presentation: PlayerPresentation;
  slot: GarmentSlot;
  garment: GarmentConfig;
  width: number;
  height: number;
}) => {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withTiming(1, { duration: 820, easing: Easing.bezier(0.45, 0, 0.2, 1) }));
  }, [progress]);
  const scale = Math.min(width / VIEW_WIDTH, height / VIEW_HEIGHT);
  const offsetX = (width - VIEW_WIDTH * scale) / 2;
  const offsetY = (height - VIEW_HEIGHT * scale) / 2;
  const [centerX, centerY] = GARMENT_CENTER[slot];
  const x = offsetX + centerX * scale;
  const y = offsetY + centerY * scale;
  const up = LEAVES_UP[slot];
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    const at = (values: readonly [number, number, number]) => interpolate(p, [0, 0.35, 1], [...values]);
    return {
      opacity: at([1, 0.95, 0]),
      transform: [
        { translateY: at(up ? [0, -14, -46] : [0, 12, 44]) * scale },
        { rotate: `${at(up ? [0, -3, -9] : [0, 2, 7])}deg` },
        { scale: at(up ? [1, 1.02, 0.88] : [1, 1, 0.9]) },
      ],
    };
  });
  const drawing = drawGarment(presentation, slot, garment);
  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { transformOrigin: `${(x / width) * 100}% ${(y / height) * 100}%` }, style]}
      >
        <Svg viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`} width={width} height={height}>
          {drawing.shape}
          {drawing.detail}
        </Svg>
      </Animated.View>
      {BURST_RAYS.map(([dx, dy], index) => (
        <Spark key={index} index={index} dx={dx} dy={dy} x={x} y={y} scale={scale} />
      ))}
    </>
  );
};

const garmentSignature = (garments: GarmentMap) =>
  LAYER_ORDER.map((slot) => (garments[slot] ? `${slot}:${garments[slot].styleId}:${garments[slot].color}` : '')).join('|');

interface Leaving {
  key: string;
  /** Which removal it came off in (several garments can come off at once). */
  round: number;
  slot: GarmentSlot;
  garment: GarmentConfig;
}

export const OutfitFigure: React.FC<OutfitFigureProps> = ({
  outfit,
  state,
  remainingSlots,
  interactiveSlots = [],
  selectedSlot = null,
  previewRemovedSlot = null,
  editingSlot = null,
  onSelectSlot,
  active = false,
  name,
  ariaLabel,
  mood = 0,
  width = 110,
  height = 210,
  still = false,
}) => {
  const generatedId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const reduceMotion = Boolean(useReducedMotion());
  const paint: PaintIds = {
    skin: `outfit-skin-${generatedId}`,
    skinShade: `outfit-skin-shade-${generatedId}`,
    hair: `outfit-hair-${generatedId}`,
    hairShine: `outfit-hair-shine-${generatedId}`,
  };
  const shadeH = `outfit-fabric-h-${generatedId}`;
  const shadeV = `outfit-fabric-v-${generatedId}`;
  const veilId = `outfit-veil-${generatedId}`;
  const clipId = `oc-${generatedId}`;
  const presentation = outfit.presentation;
  const clampedMood = Math.max(0, Math.min(1, mood));

  const runtimeGarments = state ? getWornGarmentMap(state) : null;
  const visibleSlots = new Set(
    remainingSlots ?? (runtimeGarments ? Object.keys(runtimeGarments) : Object.keys(outfit.garments)) as GarmentSlot[],
  );
  const interactive = new Set(interactiveSlots);
  const visibleGarments: GarmentMap = {};
  for (const slot of LAYER_ORDER) {
    const equipped = runtimeGarments?.[slot];
    const garment = equipped ? getDisplayGarment(equipped, presentation) : outfit.garments[slot];
    if (visibleSlots.has(slot) && garment) visibleGarments[slot] = garment;
  }
  const isDimmed = (slot: GarmentSlot) =>
    (editingSlot === 'bra' && slot === 'shirt') || (editingSlot === 'underwear' && slot === 'pants');
  // What really covers the body: a garment shown as "about to come off" or faded
  // for editing hides nothing, so the arms and legs underneath must be drawn.
  const wornGarments: GarmentMap = {};
  for (const slot of LAYER_ORDER) {
    if (visibleGarments[slot] && slot !== previewRemovedSlot && !isDimmed(slot)) wornGarments[slot] = visibleGarments[slot];
  }

  // Garments that just came off keep being drawn for a moment, on a layer that flies away.
  const signature = garmentSignature(visibleGarments);
  const [shown, setShown] = useState({ signature, garments: visibleGarments });
  const [leaving, setLeaving] = useState<Leaving[]>([]);
  const [removals, setRemovals] = useState(0);
  if (shown.signature !== signature) {
    const removed = LAYER_ORDER.filter((slot) => shown.garments[slot] && !visibleGarments[slot]);
    setShown({ signature, garments: visibleGarments });
    if (removed.length > 0 && !reduceMotion) {
      const round = removals + 1;
      setRemovals(round);
      setLeaving((current) => [
        ...current.filter((item) => !removed.includes(item.slot)),
        ...removed.map((slot) => ({ key: `${slot}-${round}`, round, slot, garment: shown.garments[slot]! })),
      ]);
    }
  }
  // Put back on (an undo) before it is gone: it is simply worn again.
  const leavingNow = leaving.filter((item) => !visibleGarments[item.slot]);

  const moving = !reduceMotion && !still;
  const clock = useClock(moving);
  // The figure bounces as the garment leaves; the layers are dropped once they have faded.
  const bounce = useSharedValue(0);
  useEffect(() => {
    if (removals === 0 || reduceMotion) return undefined;
    bounce.set(0);
    bounce.set(withTiming(1, { duration: 740, easing: Easing.out(Easing.quad) }));
    const timer = setTimeout(() => setLeaving((current) => current.filter((item) => item.round > removals)), LEAVE_MS);
    return () => clearTimeout(timer);
  }, [removals, reduceMotion, bounce]);

  const scale = Math.min(width / VIEW_WIDTH, height / VIEW_HEIGHT);
  const swayPeriod = active ? 5.8 : 7.2;
  const swayStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${0.5 * Math.sin((clock.get() / swayPeriod) * 2 * Math.PI)}deg` }],
  }));
  const breathStyle = useAnimatedStyle(() => {
    const breath = wave(clock.get(), 4.6);
    return { transform: [{ scaleX: 1 + 0.004 * breath }, { scaleY: 1 + 0.006 * breath }] };
  });
  const bounceStyle = useAnimatedStyle(() => {
    const p = bounce.get();
    const at = (values: readonly [number, number, number, number]) => interpolate(p, [0, 0.3, 0.6, 1], [...values]);
    return {
      transform: [
        { translateY: at([0, -5, 1, 0]) * scale },
        { scaleX: at([1, 1.02, 0.99, 1]) },
        { scaleY: at([1, 0.985, 1.01, 1]) },
      ],
    };
  });

  const outlineWidth = 3.5 / Math.max(scale, 0.1);
  const showHearts = moving && active && clampedMood >= 0.6;

  return (
    <View
      style={[styles.container, { width, height }]}
      accessible={Boolean(ariaLabel)}
      accessibilityRole={ariaLabel ? 'image' : undefined}
      accessibilityLabel={ariaLabel}
    >
      <Halo size={width * 0.82} active={active && moving} clock={clock} gradientId={`outfit-halo-${generatedId}`} />
      {showHearts && (
        <View pointerEvents="none" style={styles.hearts}>
          {HEARTS.map((heart) => <Heart key={heart.left} clock={clock} {...heart} />)}
        </View>
      )}
      <Animated.View style={[styles.layer, { width, height }, swayStyle]}>
        <Animated.View style={[styles.layer, { width, height }, breathStyle]}>
          <Animated.View style={[styles.layer, styles.character, { width, height }, bounceStyle]}>
            <Svg viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`} width={width} height={height}>
              <Defs>
                <LinearGradient id={paint.skin} x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0" stopColor="#f6c2b4" />
                  <Stop offset="0.5" stopColor="#e39c91" />
                  <Stop offset="1" stopColor="#c27476" />
                </LinearGradient>
                <LinearGradient id={paint.skinShade} gradientUnits="userSpaceOnUse" x1="70" y1="0" x2="150" y2="0">
                  <Stop offset="0" stopColor="#7d3d48" stopOpacity={0.34} />
                  <Stop offset="0.3" stopColor="#7d3d48" stopOpacity={0} />
                  <Stop offset="0.46" stopColor="#fff4ea" stopOpacity={0.16} />
                  <Stop offset="0.62" stopColor="#fff4ea" stopOpacity={0} />
                  <Stop offset="1" stopColor="#7d3d48" stopOpacity={0.38} />
                </LinearGradient>
                <LinearGradient id={paint.hair} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={presentation === 'male' ? '#4a2f3c' : '#6e3a55'} />
                  <Stop offset="1" stopColor={presentation === 'male' ? '#24151c' : '#371b2b'} />
                </LinearGradient>
                <LinearGradient id={paint.hairShine} x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor="#fff" stopOpacity={0} />
                  <Stop offset="0.5" stopColor="#ffe9f2" stopOpacity={0.55} />
                  <Stop offset="1" stopColor="#fff" stopOpacity={0} />
                </LinearGradient>
                <LinearGradient id={shadeH} gradientUnits="userSpaceOnUse" x1="58" y1="0" x2="162" y2="0">
                  <Stop offset="0" stopColor="#14060c" stopOpacity={0.36} />
                  <Stop offset="0.28" stopColor="#14060c" stopOpacity={0} />
                  <Stop offset="0.46" stopColor="#ffffff" stopOpacity={0.08} />
                  <Stop offset="0.62" stopColor="#ffffff" stopOpacity={0} />
                  <Stop offset="1" stopColor="#14060c" stopOpacity={0.4} />
                </LinearGradient>
                <LinearGradient id={shadeV} gradientUnits="userSpaceOnUse" x1="0" y1="100" x2="0" y2="390">
                  <Stop offset="0" stopColor="#ffffff" stopOpacity={0.12} />
                  <Stop offset="0.18" stopColor="#ffffff" stopOpacity={0} />
                  <Stop offset="0.85" stopColor="#14060c" stopOpacity={0} />
                  <Stop offset="1" stopColor="#14060c" stopOpacity={0.22} />
                </LinearGradient>
                <RadialGradient id={veilId}>
                  <Stop offset="0" stopColor="#fff1f4" stopOpacity={0.62} />
                  <Stop offset="0.55" stopColor="#ffd3de" stopOpacity={0.3} />
                  <Stop offset="1" stopColor="#ffd3de" stopOpacity={0} />
                </RadialGradient>
                <ClipPath id={`${clipId}-a`}><Rect x="0" y="144" width="220" height="290" /></ClipPath>
                <ClipPath id={`${clipId}-ll`}><Rect x="0" y="376" width="220" height="50" /></ClipPath>
                <ClipPath id={`${clipId}-ls`}><Rect x="0" y="268" width="220" height="160" /></ClipPath>
                {LAYER_ORDER.filter((slot) => visibleGarments[slot]).map((slot) => (
                  <ClipPath key={slot} id={`${clipId}-g-${slot}`}>
                    {drawGarment(presentation, slot, visibleGarments[slot]!).shape}
                  </ClipPath>
                ))}
              </Defs>
              <Ellipse cx="110" cy="398" rx="58" ry="9" fill="rgba(20,9,14,0.32)" />
              {presentation === 'male'
                ? <MaleBase paint={paint} garments={wornGarments} clipPrefix={clipId} mood={clampedMood} />
                : <FemaleBase paint={paint} garments={wornGarments} clipPrefix={clipId} mood={clampedMood} />}
              <ModestyGlow presentation={presentation} garments={wornGarments} veilId={veilId} />
              {LAYER_ORDER.map((slot) => {
                const garment = visibleGarments[slot];
                if (!garment) return null;
                // Pants fully cover the underwear; drawing it underneath only lets a sliver peek out at the hip.
                const coveredByPants = slot === 'underwear' && visibleGarments.pants
                  && editingSlot !== 'underwear' && previewRemovedSlot !== 'pants' && !interactive.has('underwear');
                if (coveredByPants) return null;
                const canInteract = interactive.has(slot) && Boolean(onSelectSlot);
                // The list beside the figure is the accessible way to pick the same garment, and the
                // only one in the web build: react-native-svg there cannot take touches on a group.
                const tappable = canInteract && Platform.OS !== 'web';
                return (
                  <GarmentLayer
                    key={slot}
                    presentation={presentation}
                    slot={slot}
                    garment={garment}
                    clip={`${clipId}-g-${slot}`}
                    shadeH={shadeH}
                    shadeV={shadeV}
                    selected={canInteract && selectedSlot === slot}
                    previewRemoved={previewRemovedSlot === slot}
                    dimmed={isDimmed(slot)}
                    outlineWidth={outlineWidth}
                    onPress={tappable ? () => onSelectSlot?.(slot) : undefined}
                  />
                );
              })}
            </Svg>
            {leavingNow.map((item) => (
              <LeavingGarment
                key={item.key}
                presentation={presentation}
                slot={item.slot}
                garment={item.garment}
                width={width}
                height={height}
              />
            ))}
          </Animated.View>
        </Animated.View>
      </Animated.View>
      {name && (
        <Text style={styles.nameLabel} numberOfLines={1}>
          {name}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  layer: {
    transformOrigin: '50% 95%',
  },
  character: {
    transformOrigin: '50% 96%',
  },
  halo: {
    position: 'absolute',
    alignSelf: 'center',
  },
  hearts: {
    position: 'absolute',
    zIndex: 2,
    top: '2%',
    left: '27%',
    width: '46%',
    height: '26%',
  },
  heart: {
    position: 'absolute',
    bottom: 0,
    color: '#fb7185',
    textShadowColor: 'rgba(251,113,133,0.7)',
    textShadowRadius: 8,
  },
  spark: {
    position: 'absolute',
  },
  nameLabel: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 11,
    color: '#fff',
    marginTop: 4,
    textAlign: 'center',
  },
});
