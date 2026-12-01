/**
 * The looping pictures of the welcome: the web's components/welcome (WelcomeArt.tsx and
 * welcome.css) redone in Reanimated, with the same moments. A picture is one loop: a frame
 * callback runs `p` from 0 to 1 again and again and every moving part reads its keyframes from it,
 * so the button in the corner stops them all at once (the figures' own sway too), and reduced
 * motion holds the moment that says the most. Built from the pieces of the rules' pictures
 * (rules/RuleArt.tsx); only transform and opacity move, and the words inside are 12 points or
 * more. The pictures are decoration (the words beside them say the same), so screen readers skip
 * them; the button is not.
 */
import React, { useEffect, useId } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import {
  Check,
  Dices,
  EyeOff,
  Heart,
  HeartHandshake,
  Moon,
  Pause,
  PenLine,
  Play,
  Shirt,
  SkipForward,
  Sparkles,
} from 'lucide-react-native';
import { OutfitFigure } from '@/components/OutfitFigure';
import { GUIDE_ICONS } from '@/components/rules/RuleBlocks';
import { ArtGlow, Chip, DRAW_H, DRAW_W, FILL, Face, Meter, MiniBack, easeInOut } from '@/components/rules/RuleArt';
import { DEFAULT_OUTFITS, createOutfitState, removeGarment } from '@/shared/utils/wardrobe';
import type { GuideTone } from '@/shared/data/rulesGuide';
import { WELCOME_SCENE_TEXT, WELCOME_SLIDES, WELCOME_TEXT, type WelcomeScene } from '@/shared/data/welcomeGuide';

/** The size of a picture: the web's on a phone (18 × 10.5rem). */
export const WELCOME_ART_W = 288;
export const WELCOME_ART_H = 168;
const W = WELCOME_ART_W;
const H = WELCOME_ART_H;
/** The cards of the first picture of the rules, so the words on them stay at 12 points. */
const CARD_W = DRAW_W;
const CARD_H = DRAW_H;
/** A figure `width` wide (they are drawn 220 × 420). */
const figureBox = (width: number) => ({ width, height: Math.round((width * 420) / 220) });
const FIG = figureBox(67);
const FIG_SMALL = figureBox(55);

/** Each picture: its loop, the moment shown still with reduced motion, the light at the top. */
const SCENES: Record<WelcomeScene, { loop: number; still: number; glow: readonly [string, number] }> = {
  hello: { loop: 6000, still: 0.3, glow: ['#fb7185', 0.24] },
  heat: { loop: 6400, still: 0.8, glow: ['#f59e0b', 0.26] },
  surprise: { loop: 7000, still: 0.86, glow: ['#a78bfa', 0.26] },
  finale: { loop: 6400, still: 0.72, glow: ['#be2846', 0.3] },
  control: { loop: 6600, still: 0.5, glow: ['#fff0e6', 0.2] },
};

/* ─────────────── The loop and its keyframes ─────────────── */

/**
 * The keyframes of one part, as in welcome.css: `at` lists moments of the loop (0–1, rising) and
 * each property has one value per moment. Between two moments the value eases, or moves evenly
 * when `linear`. Distances are in points, angles in degrees.
 */
interface Track {
  at: readonly number[];
  opacity?: readonly number[];
  x?: readonly number[];
  y?: readonly number[];
  rotate?: readonly number[];
  scale?: readonly number[];
  scaleX?: readonly number[];
  linear?: boolean;
}

const valueAt = (p: number, at: readonly number[], values: readonly number[], linear: boolean) => {
  'worklet';
  if (p <= at[0]) return values[0];
  for (let i = 1; i < at.length; i += 1) {
    if (p <= at[i]) {
      const t = (p - at[i - 1]) / (at[i] - at[i - 1]);
      return values[i - 1] + (values[i] - values[i - 1]) * (linear ? t : easeInOut(t));
    }
  }
  return values[values.length - 1];
};

const useTrack = (p: SharedValue<number>, track: Track) => useAnimatedStyle(() => {
  const now = p.get();
  const linear = Boolean(track.linear);
  const read = (values: readonly number[] | undefined, rest: number) => (values ? valueAt(now, track.at, values, linear) : rest);
  return {
    opacity: read(track.opacity, 1),
    transform: [
      { translateX: read(track.x, 0) },
      { translateY: read(track.y, 0) },
      { rotate: `${read(track.rotate, 0)}deg` },
      { scale: read(track.scale, 1) },
      { scaleX: read(track.scaleX, 1) },
    ],
  };
});

/**
 * The loop of a picture: `p` goes 0 → 1 again and again while `running`, and stays where it is
 * when stopped. `hold` (reduced motion) puts it on one moment.
 */
const useLoop = (loop: number, running: boolean, hold: number | null) => {
  const elapsed = useSharedValue((hold ?? 0) * loop);
  const p = useSharedValue(hold ?? 0);
  const clock = useFrameCallback((frame) => {
    'worklet';
    const next = (elapsed.get() + (frame.timeSincePreviousFrame ?? 0)) % loop;
    elapsed.set(next);
    p.set(next / loop);
  }, false);
  useEffect(() => {
    if (hold === null) return;
    elapsed.set(hold * loop);
    p.set(hold);
  }, [hold, loop, elapsed, p]);
  useEffect(() => {
    clock.setActive(running);
    return () => clock.setActive(false);
  }, [clock, running]);
  return p;
};

/** A part that moves with the loop. `offscreen` fades it as one picture (Android). */
const Moving: React.FC<{
  p: SharedValue<number>; track: Track; style?: StyleProp<ViewStyle>; offscreen?: boolean; children?: React.ReactNode;
}> = ({ p, track, style, offscreen, children }) => {
  const motion = useTrack(p, track);
  return <Animated.View needsOffscreenAlphaCompositing={offscreen} style={[style, motion]}>{children}</Animated.View>;
};

/* ─────────────── The figures ─────────────── */

const DRESSED = [createOutfitState(DEFAULT_OUTFITS[0], 0), createOutfitState(DEFAULT_OUTFITS[1], 1)] as const;
const LESS = [removeGarment(DRESSED[0], 'shirt'), removeGarment(DRESSED[1], 'shirt')] as const;

/**
 * One of the two. With `undress`, the figure without its shirt waits underneath and the dressed
 * one on top fades away at the moments of that track (only an outer garment comes off).
 */
const Figure: React.FC<{
  who: 0 | 1; box: { width: number; height: number }; still: boolean; p?: SharedValue<number>; undress?: Track;
}> = ({ who, box, still, p, undress }) => (
  <View style={box}>
    {p && undress ? (
      <>
        <OutfitFigure outfit={DEFAULT_OUTFITS[who]} state={LESS[who]} mood={0.45} width={box.width} height={box.height} still={still} />
        <Moving p={p} track={undress} style={FILL} offscreen>
          <OutfitFigure outfit={DEFAULT_OUTFITS[who]} state={DRESSED[who]} mood={0.15} width={box.width} height={box.height} still={still} />
        </Moving>
      </>
    ) : (
      <OutfitFigure outfit={DEFAULT_OUTFITS[who]} state={DRESSED[who]} mood={0.3} width={box.width} height={box.height} still={still} />
    )}
  </View>
);

/* ─────────────── ① hello ───────────────
   The two either side of the deck; a card turns over as Sự thật and goes to him, then one as
   Thử thách goes to her; Tim Hồng moves up after each and starts again. */

const DECK = { left: (W - CARD_W) / 2, top: 20 };
const HELLO = {
  hopLeft: { at: [0, 0.42, 0.46, 0.52, 1], y: [0, 0, -7.7, 0, 0] },
  hopRight: { at: [0, 0.86, 0.9, 0.96, 1], y: [0, 0, -7.7, 0, 0] },
  cards: [
    {
      at: [0, 0.03, 0.09, 0.36, 0.44, 1],
      opacity: [0, 1, 1, 1, 0, 0], x: [0, 0, 0, 0, -76, -76], y: [0, 0, -7.7, -7.7, 35, 35], scale: [1, 1, 1.04, 1.04, 0.55, 0.55],
    },
    {
      at: [0, 0.5, 0.53, 0.59, 0.8, 0.88, 1],
      opacity: [0, 0, 1, 1, 1, 0, 0], x: [0, 0, 0, 0, 0, 76, 76], y: [0, 0, 0, -7.7, -7.7, 35, 35], scale: [1, 1, 1, 1.04, 1.04, 0.55, 0.55],
    },
  ],
  /** A turn drawn flat: the back narrows to nothing, then the face opens. */
  backs: [{ at: [0, 0.1, 0.145, 1], scaleX: [1, 1, 0, 0] }, { at: [0, 0.6, 0.645, 1], scaleX: [1, 1, 0, 0] }],
  faces: [{ at: [0, 0.145, 0.19, 1], scaleX: [0, 0, 1, 1] }, { at: [0, 0.645, 0.69, 1], scaleX: [0, 0, 1, 1] }],
  fill: { at: [0, 0.43, 0.5, 0.87, 0.93, 0.96, 1], scaleX: [0.3, 0.3, 0.5, 0.5, 0.7, 0.7, 0.3] },
  hearts: [
    { at: [0, 0.43, 0.47, 0.58, 1], opacity: [0, 0, 1, 0, 0], y: [0, 0, -3, -22, -22], scale: [0.5, 0.5, 1.1, 0.9, 0.9] },
    { at: [0, 0.87, 0.91, 0.99, 1], opacity: [0, 0, 1, 0, 0], y: [0, 0, -3, -22, -22], scale: [0.5, 0.5, 1.1, 0.9, 0.9] },
  ],
} satisfies Record<string, Track | readonly Track[]>;

const HelloPicture: React.FC<{ p: SharedValue<number>; still: boolean }> = ({ p, still }) => {
  const fill = useTrack(p, HELLO.fill);
  return (
    <>
      <Moving p={p} track={HELLO.hopLeft} style={[styles.absolute, { left: 14, bottom: -6 }]}><Figure who={0} box={FIG} still={still} /></Moving>
      <Moving p={p} track={HELLO.hopRight} style={[styles.absolute, { right: 14, bottom: -6 }]}><Figure who={1} box={FIG} still={still} /></Moving>
      <View style={[styles.card, DECK, styles.deckUnder]}><MiniBack width={CARD_W} height={CARD_H} /></View>
      <View style={[styles.card, DECK]}><MiniBack width={CARD_W} height={CARD_H} /></View>
      {(['truth', 'dare'] as const).map((kind, index) => (
        <Moving key={kind} p={p} track={HELLO.cards[index]} style={[styles.card, DECK]}>
          <Moving p={p} track={HELLO.backs[index]} style={FILL}><MiniBack width={CARD_W} height={CARD_H} /></Moving>
          <Moving p={p} track={HELLO.faces[index]} style={FILL}><Face kind={kind} /></Moving>
        </Moving>
      ))}
      <Meter left={86} right={86} top={141} fillStyle={fill} />
      <Moving p={p} track={HELLO.hearts[0]} style={[styles.absolute, { left: 43, top: 50 }]}><Heart size={15} color="#fb7185" fill="#fb7185" /></Moving>
      <Moving p={p} track={HELLO.hearts[1]} style={[styles.absolute, { right: 43, top: 50 }]}><Heart size={15} color="#fb7185" fill="#fb7185" /></Moving>
    </>
  );
};

/* ─────────────── ② heat ───────────────
   🌸 → 🔥 → 💋 light up in turn along a warm strip; his shirt, then hers, comes off (outer
   garments only) and the blush deepens; they dress again for the next round. */

const STRIP = { left: 34.5, width: 184.5 };
const HEAT_DOTS = [0.12, 0.44, 0.76] as const;
/** A dot of the strip, lit (bright, bigger) or dim, swapping at the moments of `at`. */
const dot = (at: readonly number[], startsLit: boolean): Track => {
  const on = startsLit ? [true, true, false, false, true, true] : [false, false, true, true, false, false];
  return { at, opacity: on.map((lit) => (lit ? 1 : 0.45)), scale: on.map((lit) => (lit ? 1.15 : 0.85)) };
};
const HEAT = {
  marker: { at: [0, 0.06, 0.88, 0.93, 0.94, 1], opacity: [1, 1, 1, 0, 0, 1], x: [0, 0, 184.5, 184.5, 0, 0] },
  dots: [
    dot([0, 0.26, 0.32, 0.92, 0.98, 1], true),
    dot([0, 0.3, 0.36, 0.58, 0.64, 1], false),
    dot([0, 0.6, 0.66, 0.9, 0.96, 1], false),
  ],
  tops: [
    { at: [0, 0.3, 0.38, 0.92, 0.98, 1], opacity: [1, 1, 0, 0, 1, 1] },
    { at: [0, 0.6, 0.68, 0.92, 0.98, 1], opacity: [1, 1, 0, 0, 1, 1] },
  ],
  sparks: [
    { at: [0, 0.3, 0.35, 0.44, 1], opacity: [0, 0, 1, 0, 0], scale: [0.3, 0.3, 1.2, 0.6, 0.6], rotate: [0, 0, 20, 45, 45] },
    { at: [0, 0.6, 0.65, 0.74, 1], opacity: [0, 0, 1, 0, 0], scale: [0.3, 0.3, 1.2, 0.6, 0.6], rotate: [0, 0, 20, 45, 45] },
  ],
  heart: { at: [0, 0.7, 0.75, 0.9, 1], opacity: [0, 0, 1, 0, 0], y: [0, 0, -2.4, -24, -24], scale: [0.5, 0.5, 1.15, 0.9, 0.9] },
} satisfies Record<string, Track | readonly Track[]>;

const HeatPicture: React.FC<{ p: SharedValue<number>; still: boolean }> = ({ p, still }) => {
  const gradient = `welcome-heat-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const pairLeft = (W - (2 * FIG.width - 8)) / 2;
  return (
    <>
      <Svg width={STRIP.width} height={5} style={[styles.absolute, styles.strip, { left: STRIP.left }]}>
        <Defs>
          <LinearGradient id={gradient} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#fda4af" />
            <Stop offset="0.5" stopColor="#f59e0b" />
            <Stop offset="1" stopColor="#e11d48" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width={STRIP.width} height={5} rx={2.5} fill={`url(#${gradient})`} />
      </Svg>
      <Moving p={p} track={HEAT.marker} style={styles.heatMarker} />
      {['🌸', '🔥', '💋'].map((emoji, index) => (
        <Moving key={emoji} p={p} track={HEAT.dots[index]} style={[styles.heatDot, { left: W * HEAT_DOTS[index] - 13 }]}>
          <Text style={styles.heatEmoji}>{emoji}</Text>
        </Moving>
      ))}
      <View style={[styles.pair, { left: pairLeft, bottom: -6 }]}>
        <Figure who={0} box={FIG} still={still} p={p} undress={HEAT.tops[0]} />
        <View style={{ marginLeft: -8 }}><Figure who={1} box={FIG} still={still} p={p} undress={HEAT.tops[1]} /></View>
      </View>
      <Moving p={p} track={HEAT.sparks[0]} style={[styles.absolute, { left: W / 2 - FIG.width * 0.7, top: 77 }]}><Sparkles size={16} color="#fcd34d" /></Moving>
      <Moving p={p} track={HEAT.sparks[1]} style={[styles.absolute, { left: W / 2 + FIG.width * 0.45, top: 77 }]}><Sparkles size={16} color="#fcd34d" /></Moving>
      <Moving p={p} track={HEAT.heart} style={[styles.absolute, { left: W / 2 - 8, top: 67 }]}><Heart size={16} color="#fb7185" fill="#fb7185" /></Moving>
    </>
  );
};

/* ─────────────── ③ surprise ───────────────
   Tim Hồng runs past 25 · 50 · 75, an event pops at each mark with its name, then the extras of
   Biến tấu: blindfold, dice, the cards written for each other. */

/** The events, as the card names them. */
const EVENTS = WELCOME_SLIDES.find((slide) => slide.scene === 'surprise')?.chips ?? [];
const NEUTRAL_TONE = { bg: 'rgba(255, 255, 255, 0.16)', text: '#f5f5f5' };
const EVENT_TONES: Partial<Record<GuideTone, { bg: string; text: string }>> = {
  rose: { bg: 'rgba(244, 63, 94, 0.32)', text: '#ffe4e6' },
  neutral: NEUTRAL_TONE,
  amber: { bg: 'rgba(245, 158, 11, 0.32)', text: '#fef3c7' },
};
const REMIX_TONE = { bg: 'rgba(167, 139, 250, 0.32)', text: '#ede9fe' };
/** Tim Hồng's bar, after its heart: the events sit on its marks. */
const METER_SIDE = 20;
const LANE_LEFT = METER_SIDE + 19;
const LANE = W - METER_SIDE - LANE_LEFT;
const POP = 30;
const POP_TOP = 99;

const popIn = (start: number): Track => ({
  at: [0, start, start + 0.04, start + 0.07, 0.88, 0.93, 1],
  opacity: [0, 0, 1, 1, 1, 0, 0],
  y: [6.4, 6.4, 0, 0, 0, 0, 0],
  scale: [0.4, 0.4, 1.15, 1, 1, 0.6, 0.6],
});
const nameIn = (start: number, end: number): Track => ({
  at: [0, start, start + 0.04, end, end + 0.04, 1],
  opacity: [0, 0, 1, 1, 0, 0],
  y: [4.8, 4.8, 0, 0, -3.2, -3.2],
});
const extraIn = (start: number, from: number, to: number): Track => ({
  at: [0, start, start + 0.04, 0.9, 0.95, 1],
  opacity: [0, 0, 1, 1, 0, 0],
  scale: [from, from, 1, 1, to, to],
});
const SURPRISE = {
  fill: { at: [0, 0.8, 0.9, 0.94, 0.95, 1], scaleX: [0, 1, 1, 1, 0, 0], opacity: [1, 1, 1, 0, 0, 1], linear: true },
  pops: [popIn(0.19), popIn(0.39), popIn(0.59)],
  names: [nameIn(0.21, 0.37), nameIn(0.41, 0.57), nameIn(0.61, 0.74)],
  tag: extraIn(0.74, 0.6, 0.9),
  extras: [extraIn(0.77, 0.4, 0.8), extraIn(0.79, 0.4, 0.8), extraIn(0.81, 0.4, 0.8)],
} satisfies Record<string, Track | readonly Track[]>;

const EventName: React.FC<{ p: SharedValue<number>; track: Track; center: number; tone: { bg: string; text: string }; text: string }> = ({
  p, track, center, tone, text,
}) => {
  const motion = useTrack(p, track);
  return (
    <View style={[styles.centerOn, { left: center - 60 }]}>
      <Chip style={motion} tone={tone} text={text} />
    </View>
  );
};

const SurprisePicture: React.FC<{ p: SharedValue<number> }> = ({ p }) => {
  const fill = useTrack(p, SURPRISE.fill);
  const tag = useTrack(p, SURPRISE.tag);
  return (
    <>
      <View style={styles.remixRow}>
        <Chip style={tag} tone={REMIX_TONE} text={WELCOME_SCENE_TEXT.remix} />
        {[EyeOff, Dices, PenLine].map((Icon, index) => (
          <Moving key={index} p={p} track={SURPRISE.extras[index]} style={styles.remixIcon}><Icon size={14} color="#ddd6fe" /></Moving>
        ))}
      </View>
      {EVENTS.map((chip, index) => {
        const Icon = GUIDE_ICONS[chip.icon];
        const tone = EVENT_TONES[chip.tone] ?? NEUTRAL_TONE;
        const center = LANE_LEFT + LANE * (0.25 * (index + 1));
        return (
          <React.Fragment key={chip.label}>
            <Moving p={p} track={SURPRISE.pops[index]} style={[styles.pop, { left: center - POP / 2, backgroundColor: tone.bg }]}>
              <Icon size={16} color={tone.text} />
            </Moving>
            <EventName p={p} track={SURPRISE.names[index]} center={center} tone={tone} text={chip.label} />
          </React.Fragment>
        );
      })}
      <Meter left={METER_SIDE} right={METER_SIDE} top={133} fillStyle={fill} marks={[25, 50, 75]} />
    </>
  );
};

/* ─────────────── ④ finale ───────────────
   Three ticks (Tim Hồng full, nothing left on, both agree), the Position deck lights up, three
   cards fan out face down and the middle one lifts with a glint. */

const FAN = { left: W * 0.6 - CARD_W / 2, top: H / 2 - CARD_H / 2 + 5 };
const GLOW = 120;
const SHINE_W = 16;
const tick = (start: number): Track => ({
  at: [0, start, start + 0.04, 0.9, 0.95, 1], opacity: [0, 0, 1, 1, 0, 0], scale: [0.3, 0.3, 1, 1, 0.6, 0.6],
});
const fanOut = (side: -1 | 1): Track => ({
  at: [0, 0.38, 0.4, 0.5, 0.88, 0.95, 1],
  opacity: [0, 0, 1, 1, 1, 0, 0],
  x: [0, 0, 0, side * 54.3, side * 54.3, 0, 0],
  rotate: [0, 0, 0, side * 10, side * 10, 0, 0],
});
const FINALE = {
  ticks: [tick(0.05), tick(0.13), tick(0.21)],
  glow: { at: [0, 0.26, 0.34, 0.44, 0.88, 0.96, 1], opacity: [0, 0, 1, 0.55, 0.55, 0, 0], scale: [0.6, 0.6, 1.05, 1, 1, 0.6, 0.6] },
  fans: [fanOut(-1), fanOut(1)],
  lift: {
    at: [0, 0.38, 0.4, 0.54, 0.62, 0.88, 0.95, 1],
    opacity: [0, 0, 1, 1, 1, 1, 0, 0],
    y: [0, 0, 0, 0, -10.2, -10.2, 0, 0],
    scale: [1, 1, 1, 1, 1.08, 1.08, 1, 1],
  },
  shine: {
    at: [0, 0.62, 0.64, 0.76, 0.78, 1],
    opacity: [0, 0, 1, 1, 0, 0],
    x: [-19.3, -19.3, -19.3, 51.5, 51.5, 51.5],
    rotate: [18, 18, 18, 18, 18, 18],
  },
  spark: { at: [0, 0.62, 0.68, 0.8, 0.88, 1], opacity: [0, 0, 1, 1, 0, 0], scale: [0.3, 0.3, 1.2, 1, 0.6, 0.6], rotate: [0, 0, 25, 40, 60, 60] },
} satisfies Record<string, Track | readonly Track[]>;

const FinalePicture: React.FC<{ p: SharedValue<number> }> = ({ p }) => {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <>
      <View style={styles.checks}>
        {[Heart, Shirt, HeartHandshake].map((Icon, index) => (
          <View key={index} style={styles.check}>
            <Icon size={14} color="#fda4af" />
            <Moving p={p} track={FINALE.ticks[index]} style={styles.tick}><Check size={10} color="#ffffff" strokeWidth={3.5} /></Moving>
          </View>
        ))}
      </View>
      <Moving p={p} track={FINALE.glow} style={[styles.absolute, { left: FAN.left + CARD_W / 2 - GLOW / 2, top: FAN.top + CARD_H / 2 - GLOW / 2 }]}>
        <Svg width={GLOW} height={GLOW}>
          <Defs>
            <RadialGradient id={`welcome-glow-${id}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#f7e7b0" stopOpacity={0.55} />
              <Stop offset="0.96" stopColor="#e2c275" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={GLOW / 2} cy={GLOW / 2} r={GLOW / 2} fill={`url(#welcome-glow-${id})`} />
        </Svg>
      </Moving>
      <View style={[styles.card, FAN]}><MiniBack kind="position" width={CARD_W} height={CARD_H} /></View>
      <Moving p={p} track={FINALE.fans[0]} style={[styles.card, FAN]}><MiniBack kind="position" width={CARD_W} height={CARD_H} /></Moving>
      <Moving p={p} track={FINALE.fans[1]} style={[styles.card, FAN]}><MiniBack kind="position" width={CARD_W} height={CARD_H} /></Moving>
      <Moving p={p} track={FINALE.lift} style={[styles.card, FAN, styles.clipped]}>
        <MiniBack kind="position" width={CARD_W} height={CARD_H} />
        <Moving p={p} track={FINALE.shine} style={styles.shine}>
          <Svg width={SHINE_W} height={CARD_H * 1.4}>
            <Defs>
              <LinearGradient id={`welcome-shine-${id}`} x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#fff4d6" stopOpacity={0} />
                <Stop offset="0.5" stopColor="#fff4d6" stopOpacity={0.6} />
                <Stop offset="1" stopColor="#fff4d6" stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width={SHINE_W} height={CARD_H * 1.4} fill={`url(#welcome-shine-${id})`} />
          </Svg>
        </Moving>
      </Moving>
      <Moving p={p} track={FINALE.spark} style={[styles.absolute, { left: FAN.left + CARD_W / 2 + CARD_W * 0.35, top: FAN.top - 13 }]}>
        <Sparkles size={18} color="#fde68a" />
      </Moving>
    </>
  );
};

/* ─────────────── ⑤ control ───────────────
   The two of them together. Bỏ qua sends a card away, Tạm dừng shows a pause, Phòng tối dims the
   picture warm; each button stays lit once pressed. */

const PAIR_BOTTOM = 37.6;
const beat = Array.from({ length: 11 }, (_, i) => (i % 2 === 1 ? 1.18 : 1));
const press = (start: number): Track => ({
  at: [0, start, start + 0.04, 0.92, 0.98, 1], opacity: [0, 0, 1, 1, 0, 0], scale: [0.6, 0.6, 1, 1, 0.6, 0.6],
});
const CONTROL = {
  heart: { at: beat.map((_, i) => i / 10), scale: beat },
  card: { at: [0, 0.03, 0.08, 0.16, 0.28, 1], opacity: [0, 0, 1, 1, 0, 0], x: [0, 0, 0, 0, -27.6, -27.6], y: [6.4, 6.4, 0, 0, -6.4, -6.4], rotate: [0, 0, -4, -4, -25, -25] },
  pause: { at: [0, 0.34, 0.39, 0.43, 0.56, 0.62, 1], opacity: [0, 0, 1, 1, 1, 0, 0], scale: [0.4, 0.4, 1.12, 1, 1, 0.7, 0.7] },
  dark: { at: [0, 0.64, 0.72, 0.9, 0.98, 1], opacity: [0, 0, 1, 1, 0, 0] },
  moon: { at: [0, 0.66, 0.74, 0.9, 0.98, 1], opacity: [0, 0, 1, 1, 0, 0], scale: [0.5, 0.5, 1, 1, 0.5, 0.5], rotate: [-20, -20, 0, 0, -20, -20] },
  buttons: [press(0.03), press(0.33), press(0.63)],
} satisfies Record<string, Track | readonly Track[]>;

const ControlPicture: React.FC<{ p: SharedValue<number>; still: boolean }> = ({ p, still }) => {
  const id = `welcome-dark-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <>
      <View style={[styles.pair, { left: (W - (2 * FIG_SMALL.width - 5)) / 2, bottom: PAIR_BOTTOM }]}>
        <Figure who={0} box={FIG_SMALL} still={still} />
        <View style={{ marginLeft: -5 }}><Figure who={1} box={FIG_SMALL} still={still} /></View>
      </View>
      <Moving p={p} track={CONTROL.heart} style={[styles.absolute, { left: W / 2 - 8, bottom: PAIR_BOTTOM + FIG_SMALL.width * 0.95 }]}>
        <Heart size={16} color="#fb7185" fill="#fb7185" />
      </Moving>
      <Moving p={p} track={CONTROL.pause} style={styles.pauseSign}><Pause size={18} color="#e0f2fe" /></Moving>
      <Moving p={p} track={CONTROL.card} style={[styles.card, { left: W * 0.09, top: H * 0.16 }]}><Face kind="dare" /></Moving>
      <Moving p={p} track={CONTROL.dark} style={FILL}>
        <Svg width={W} height={H}>
          <Defs>
            <RadialGradient id={id} cx="50%" cy="100%" rx="60%" ry="90%" fx="50%" fy="100%">
              <Stop offset="0" stopColor="#78350f" stopOpacity={0.25} />
              <Stop offset="0.7" stopColor="#080306" stopOpacity={0.62} />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width={W} height={H} fill={`url(#${id})`} />
        </Svg>
      </Moving>
      <Moving p={p} track={CONTROL.moon} style={[styles.absolute, { left: W * 0.08, top: H * 0.12 }]}>
        <Moon size={21} color="#fde68a" fill="rgba(253, 230, 138, 0.5)" />
      </Moving>
      <View style={styles.buttons}>
        {[SkipForward, Pause, Moon].map((Icon, index) => (
          <View key={index} style={styles.button}>
            <Moving p={p} track={CONTROL.buttons[index]} style={[styles.buttonLit, index === 2 && styles.buttonLitWarm]} />
            <Icon size={14} color="#e5e5e5" />
          </View>
        ))}
      </View>
    </>
  );
};

const ScenePicture: React.FC<{ scene: WelcomeScene; p: SharedValue<number>; still: boolean }> = ({ scene, p, still }) => {
  switch (scene) {
    case 'hello': return <HelloPicture p={p} still={still} />;
    case 'heat': return <HeatPicture p={p} still={still} />;
    case 'surprise': return <SurprisePicture p={p} />;
    case 'finale': return <FinalePicture p={p} />;
    case 'control': return <ControlPicture p={p} still={still} />;
    default: return null;
  }
};

/**
 * The picture of one welcome card, looping. `paused` comes from the tour, so a pause holds from
 * card to card. With reduced motion it stands still on its best moment and has no button.
 */
export const WelcomeArt: React.FC<{ scene: WelcomeScene; paused: boolean; onTogglePause: () => void }> = ({
  scene, paused, onTogglePause,
}) => {
  const still = Boolean(useReducedMotion());
  const { loop, still: best, glow } = SCENES[scene];
  const p = useLoop(loop, !paused && !still, still ? best : null);
  return (
    <View style={styles.art} testID={`welcome-art-${scene}`}>
      <ArtGlow color={glow[0]} strength={glow[1]} width={W} height={H} />
      <View style={[FILL, styles.untouchable]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <ScenePicture scene={scene} p={p} still={still || paused} />
      </View>
      {still ? null : (
        <Pressable
          onPress={onTogglePause}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={paused ? WELCOME_TEXT.play : WELCOME_TEXT.pause}
          style={styles.pauseButton}
          testID="welcome-pause"
        >
          {paused ? <Play size={13} color="rgba(255, 255, 255, 0.85)" /> : <Pause size={13} color="rgba(255, 255, 255, 0.85)" />}
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  untouchable: { pointerEvents: 'none' },
  art: {
    width: W,
    height: H,
    overflow: 'hidden',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: '#1b1016',
  },
  pauseButton: {
    position: 'absolute',
    top: 6,
    right: 6,
    zIndex: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    backgroundColor: 'rgba(15, 8, 11, 0.72)',
  },
  absolute: { position: 'absolute' },
  card: { position: 'absolute', width: CARD_W, height: CARD_H },
  clipped: { overflow: 'hidden', borderRadius: 7 },
  deckUnder: { opacity: 0.75, transform: [{ translateX: 3 }, { translateY: 3 }, { rotate: '5deg' }] },
  pair: { position: 'absolute', flexDirection: 'row', alignItems: 'flex-end' },

  strip: { top: 17, opacity: 0.8 },
  heatMarker: {
    position: 'absolute',
    left: STRIP.left - 5.5,
    top: 14,
    width: 11,
    height: 11,
    borderRadius: 5.5,
    borderWidth: 2,
    borderColor: '#ffffff',
    backgroundColor: '#1b1016',
  },
  heatDot: {
    position: 'absolute',
    top: 6,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    backgroundColor: '#2a1820',
  },
  heatEmoji: { fontSize: 15, lineHeight: 20 },

  remixRow: { position: 'absolute', left: 0, right: 0, top: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  remixIcon: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(167, 139, 250, 0.22)' },
  pop: { position: 'absolute', top: POP_TOP, width: POP, height: POP, borderRadius: POP / 2, alignItems: 'center', justifyContent: 'center' },
  centerOn: { position: 'absolute', top: 73, width: 120, alignItems: 'center' },

  checks: { position: 'absolute', left: W * 0.07, top: (H - (3 * 27 + 2 * 5)) / 2, gap: 5 },
  check: { width: 27, height: 27, borderRadius: 13.5, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 255, 255, 0.08)' },
  tick: {
    position: 'absolute',
    right: -5,
    bottom: -2,
    width: 14,
    height: 14,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10b981',
  },
  shine: { position: 'absolute', left: 0, top: -CARD_H * 0.2 },

  pauseSign: {
    position: 'absolute',
    left: W * 0.88 - 35,
    top: H * 0.22,
    width: 35,
    height: 35,
    borderRadius: 17.5,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.4)',
    backgroundColor: 'rgba(56, 189, 248, 0.25)',
  },
  buttons: { position: 'absolute', left: 0, right: 0, bottom: 6, flexDirection: 'row', justifyContent: 'center', gap: 12 },
  button: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 255, 255, 0.08)' },
  buttonLit: {
    ...FILL,
    borderRadius: 14,
    backgroundColor: 'rgba(56, 189, 248, 0.35)',
    boxShadow: '0 0 11px rgba(56, 189, 248, 0.55)',
  },
  buttonLitWarm: { backgroundColor: 'rgba(245, 158, 11, 0.35)', boxShadow: '0 0 11px rgba(245, 158, 11, 0.5)' },
});
