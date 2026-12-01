/**
 * The small moving pictures of "Cách chơi & luật phạt": the web's components/rules
 * (ruleIllustrations.tsx and rules.css) redone in Reanimated, with the same timing.
 *
 * Built from the table's own pieces: card backs, the two figures, Tim Hồng, the stars. A picture
 * loops while it is in view (RulesModal says when: `inView`): it plays, rests on its last frame
 * (which shows the whole step), fades out and plays again from the start. With reduced motion
 * only the last frame is shown. Only transform and opacity move. The pictures are decoration:
 * the sentence next to each one says the same, so screen readers skip them.
 *
 * The welcome's looping pictures (components/welcome/WelcomeArt.tsx) use the same pieces and
 * worklets, so they are exported.
 */
import React, { useEffect, useId, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import {
  Check,
  Flame,
  Heart,
  HeartHandshake,
  MessageCircle,
  Repeat2,
  Shirt,
  Sparkles,
  Star,
  Wallet,
  Zap,
} from 'lucide-react-native';
import { OutfitFigure } from '@/components/OutfitFigure';
import { DEFAULT_OUTFITS, createOutfitState, removeGarment } from '@/shared/utils/wardrobe';
import { RULES_SCENE_TEXT, type GuideScene } from '@/shared/data/rulesGuide';
import { FONTS } from '@/theme';

export const ART_W = 128;
export const ART_H = 92;
const CARD_W = 34;
const CARD_H = 48;
/** The two cards of the first picture are bigger, so their words stay at 12 points. */
export const DRAW_W = 46;
export const DRAW_H = 64;

/** How long each picture plays, as on the web. */
const SCENE_MS: Record<GuideScene, number> = {
  draw: 3400,
  fill: 3200,
  heat: 3000,
  undress: 3000,
  events: 3600,
  unlock: 3200,
  finale: 3000,
  skip: 3400,
  stars: 3000,
};

/* Worklets: how far a part is between two moments of the play (0–1), and the eases. */

export const seg = (p: number, from: number, to: number) => {
  'worklet';
  return Math.min(1, Math.max(0, (p - from) / (to - from)));
};
export const easeOut = (t: number) => {
  'worklet';
  return 1 - (1 - t) ** 3;
};
export const easeIn = (t: number) => {
  'worklet';
  return t * t * t;
};
export const easeInOut = (t: number) => {
  'worklet';
  return t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2;
};
/** Grows a little past its size and settles. */
export const backOut = (t: number) => {
  'worklet';
  const c = 1.70158;
  return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
};
/** Up and back down again: 0 → 1 → 0. */
export const bump = (t: number) => {
  'worklet';
  return Math.sin(Math.PI * t);
};

/** Appears between `from` and `to`: fades in, rises and grows with a little overshoot. */
export const usePop = (p: SharedValue<number>, from: number, to: number, rise = 6) => useAnimatedStyle(() => {
  const t = seg(p.get(), from, to);
  return {
    opacity: seg(p.get(), from, from + (to - from) * 0.4),
    transform: [{ translateY: rise * (1 - easeOut(t)) }, { scale: 0.4 + 0.6 * backOut(t) }],
  };
});

/** A count that changes from one number to the next at `at`. */
const useSwap = (p: SharedValue<number>, at: number) => ({
  before: useAnimatedStyle(() => ({ opacity: 1 - seg(p.get(), at, at + 0.04) })),
  after: useAnimatedStyle(() => ({ opacity: seg(p.get(), at, at + 0.04) })),
});

/* ─────────────── Pieces ─────────────── */

/** A style an Animated.View takes: plain, animated, or a list of both. */
export type MovingStyle = React.ComponentProps<typeof Animated.View>['style'];

export const MiniBack: React.FC<{ kind?: 'standard' | 'position'; width?: number; height?: number }> = ({
  kind = 'standard', width = CARD_W, height = CARD_H,
}) => {
  const standard = kind === 'standard';
  const seal = Math.round(width * 0.58);
  return (
    <View style={[styles.back, { width, height }, standard ? styles.backStandard : styles.backPosition]}>
      <View style={[styles.backFrame, !standard && styles.backFramePosition]}>
        <View style={[styles.backSeal, { width: seal, height: seal, borderRadius: seal / 2 }, !standard && styles.backSealPosition]}>
          {standard
            ? <Flame size={Math.round(seal * 0.55)} color="#d9b84a" />
            : <Text style={[styles.backStar, { fontSize: Math.max(12, Math.round(seal * 0.5)) }]}>✦</Text>}
        </View>
      </View>
    </View>
  );
};

export const Face: React.FC<{ kind: 'truth' | 'dare' }> = ({ kind }) => {
  const truth = kind === 'truth';
  const color = truth ? '#bfdbfe' : '#fecdd3';
  return (
    <View style={[styles.face, truth ? styles.faceTruth : styles.faceDare]}>
      {truth ? <MessageCircle size={15} color={color} /> : <Zap size={15} color={color} />}
      <Text style={[styles.faceText, { color }]}>{truth ? RULES_SCENE_TEXT.truth : RULES_SCENE_TEXT.dare}</Text>
    </View>
  );
};

const DoneCard: React.FC<{ left: number; top: number }> = ({ left, top }) => (
  <View style={[styles.done, { left, top }]}>
    <Check size={13} color="#6ee7b7" />
    <Text style={styles.doneText}>3★</Text>
  </View>
);

/** Tim Hồng: the heart and its bar. `fillStyle` moves the fill; otherwise it stays at `fill`. */
export const Meter: React.FC<{
  left: number; right: number; top: number;
  fill?: number; fillStyle?: MovingStyle; marks?: readonly number[];
}> = ({ left, right, top, fill = 0.3, fillStyle, marks = [] }) => (
  <View style={[styles.meter, { left, right, top }]}>
    <Heart size={15} color="#fda4af" fill="rgba(251, 113, 133, 0.85)" />
    <View style={styles.track}>
      <Animated.View style={[styles.fill, fillStyle ?? { transform: [{ scaleX: fill }] }]} />
      {marks.map((mark) => <View key={mark} style={[styles.mark, { left: `${mark}%` }]} />)}
    </View>
  </View>
);

/** The wallet: the count changes from `before` to `after` stars at `at`. */
const WalletCount: React.FC<{ p: SharedValue<number>; at: number; style: MovingStyle; before: number; after: number }> = ({
  p, at, style, before, after,
}) => {
  const swap = useSwap(p, at);
  const grow = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.18 * bump(seg(p.get(), at, at + 0.18)) }] }));
  return (
    <Animated.View style={[styles.wallet, style, grow]}>
      <Wallet size={13} color="#fcd34d" />
      <View>
        <Animated.Text style={[styles.walletText, swap.before]}>{before}★</Animated.Text>
        <Animated.Text style={[styles.walletText, styles.walletAfter, swap.after]}>{after}★</Animated.Text>
      </View>
    </Animated.View>
  );
};

/** A small rounded label that pops in. */
export const Chip: React.FC<{ style: MovingStyle; tone: { bg: string; text: string }; icon?: React.ReactNode; text: string }> = ({ style, tone, icon, text }) => (
  <Animated.View style={[styles.chip, { backgroundColor: tone.bg }, style]}>
    {icon}
    <Text style={[styles.chipText, { color: tone.text }]}>{text}</Text>
  </Animated.View>
);

/* ─────────────── The pictures ─────────────── */

const FLIP_LEFT = (ART_W - DRAW_W) / 2;
const FLIP_TOP = (ART_H - DRAW_H) / 2;
const FAN = Math.round(DRAW_W * 0.8);

/** One card of the first picture: it appears on the deck, slides to its side and turns over. */
const FlipCard: React.FC<{ p: SharedValue<number>; kind: 'truth' | 'dare' }> = ({ p, kind }) => {
  const side = kind === 'truth' ? -1 : 1;
  const [appear, from, to] = kind === 'truth' ? [0, 0.08, 0.42] : [0.48, 0.56, 0.9];
  const move = useAnimatedStyle(() => {
    const t = easeOut(seg(p.get(), from, to));
    return {
      opacity: seg(p.get(), appear, from),
      transform: [{ translateX: side * FAN * t }, { translateY: 2 * t }, { rotate: `${side * 6 * t}deg` }],
    };
  });
  // Each face turns on its own, so the flip works wherever the outer card fades.
  const backFace = useAnimatedStyle(() => ({
    transform: [{ perspective: 300 }, { rotateY: `${180 * easeOut(seg(p.get(), from, to))}deg` }],
  }));
  const frontFace = useAnimatedStyle(() => ({
    transform: [{ perspective: 300 }, { rotateY: `${180 + 180 * easeOut(seg(p.get(), from, to))}deg` }],
  }));
  return (
    <Animated.View style={[styles.flip, move]}>
      <Animated.View style={[styles.side, backFace]}><MiniBack width={DRAW_W} height={DRAW_H} /></Animated.View>
      <Animated.View style={[styles.side, frontFace]}><Face kind={kind} /></Animated.View>
    </Animated.View>
  );
};

const DrawPicture: React.FC<{ p: SharedValue<number> }> = ({ p }) => (
  <>
    <View style={[styles.flip, { transform: [{ translateX: -2 }, { translateY: 2 }, { rotate: '-5deg' }] }]}><MiniBack width={DRAW_W} height={DRAW_H} /></View>
    <View style={styles.flip}><MiniBack width={DRAW_W} height={DRAW_H} /></View>
    <FlipCard p={p} kind="truth" />
    <FlipCard p={p} kind="dare" />
  </>
);

const FillPicture: React.FC<{ p: SharedValue<number> }> = ({ p }) => {
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: 0.3 + 0.28 * easeOut(seg(p.get(), 0.18, 0.52)) }] }));
  const plus = usePop(p, 0.24, 0.4);
  return (
    <>
      <DoneCard left={8} top={(ART_H - CARD_H) / 2} />
      <Meter left={CARD_W + 20} right={8} top={38} fillStyle={fill} />
      <Chip style={[{ position: 'absolute', right: 28, top: 9 }, plus]} tone={{ bg: 'rgba(244, 63, 94, 0.35)', text: '#ffe4e6' }} text="+5%" />
      <WalletCount p={p} at={0.62} style={{ right: 8, bottom: 9 }} before={2} after={5} />
    </>
  );
};

const LANE_LEFT = 12;
const LANE = ART_W - 2 * LANE_LEFT;

const HeatDot: React.FC<{ p: SharedValue<number>; emoji: string; at: number; place: number; peak: number; end: number }> = ({
  p, emoji, at, place, peak, end,
}) => {
  const style = useAnimatedStyle(() => {
    const lit = seg(p.get(), at, at + 0.08);
    const settle = seg(p.get(), at + 0.08, at + 0.16);
    return {
      opacity: 0.3 + 0.7 * lit,
      transform: [{ scale: 0.8 + (peak - 0.8) * easeOut(lit) - (peak - end) * easeOut(settle) }],
    };
  });
  return (
    <Animated.View style={[styles.heatDot, { left: LANE_LEFT + LANE * place - 15 }, style]}>
      <Text style={styles.heatEmoji}>{emoji}</Text>
    </Animated.View>
  );
};

const HeatPicture: React.FC<{ p: SharedValue<number> }> = ({ p }) => {
  const gradient = `rule-heat-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const marker = useAnimatedStyle(() => ({ transform: [{ translateX: LANE * seg(p.get(), 0.06, 0.88) }] }));
  return (
    <>
      <HeatDot p={p} emoji="🌸" at={0.08} place={0.1} peak={1.15} end={0.92} />
      <HeatDot p={p} emoji="🔥" at={0.42} place={0.5} peak={1.3} end={1.08} />
      <HeatDot p={p} emoji="💋" at={0.76} place={0.9} peak={1.45} end={1.25} />
      <Svg width={LANE} height={5} style={{ position: 'absolute', left: LANE_LEFT, bottom: 20 }}>
        <Defs>
          <LinearGradient id={gradient} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#f9a8d4" />
            <Stop offset="0.5" stopColor="#f59e0b" />
            <Stop offset="1" stopColor="#be123c" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width={LANE} height={5} rx={2.5} fill={`url(#${gradient})`} />
      </Svg>
      <Animated.View style={[styles.heatMarker, marker]} />
    </>
  );
};

const FIGURES_DRESSED = [createOutfitState(DEFAULT_OUTFITS[0], 0), createOutfitState(DEFAULT_OUTFITS[1], 1)] as const;
const FIGURES_LESS = [removeGarment(FIGURES_DRESSED[0], 'shirt'), removeGarment(FIGURES_DRESSED[1], 'shirt')] as const;
const UNDRESS_MOOD = [0.15, 0.4, 0.65] as const;
const FIGURE_W = 48;

/** Stage 0: both dressed; 1: his shirt is off; 2: hers too. The figures play the game's own animation. */
const UndressPicture: React.FC<{ p: SharedValue<number>; playing: boolean; still: boolean }> = ({ p, playing, still }) => {
  const [stage, setStage] = useState<0 | 1 | 2>(0);
  useEffect(() => {
    if (!playing || still) return undefined;
    const timers = [setTimeout(() => setStage(1), 650), setTimeout(() => setStage(2), 1650)];
    return () => timers.forEach(clearTimeout);
  }, [playing, still]);
  const shown = still ? 2 : stage;
  const heart = usePop(p, 0.6, 0.72, 8);
  const lateHeart = usePop(p, 0.7, 0.82, 8);
  return (
    <>
      <View style={styles.pair}>
        <OutfitFigure outfit={DEFAULT_OUTFITS[0]} state={shown >= 1 ? FIGURES_LESS[0] : FIGURES_DRESSED[0]} mood={UNDRESS_MOOD[shown]} width={FIGURE_W} height={ART_H} />
        <View style={{ marginLeft: -5 }}>
          <OutfitFigure outfit={DEFAULT_OUTFITS[1]} state={shown >= 2 ? FIGURES_LESS[1] : FIGURES_DRESSED[1]} mood={UNDRESS_MOOD[shown]} width={FIGURE_W} height={ART_H} />
        </View>
      </View>
      <Animated.View style={[styles.floatHeart, { left: ART_W / 2 - 6, top: 12 }, heart]}><Heart size={12} color="#fb7185" fill="#fb7185" /></Animated.View>
      <Animated.View style={[styles.floatHeart, { left: ART_W / 2 + 3, top: 22 }, lateHeart]}><Heart size={10} color="#fb7185" fill="#fb7185" /></Animated.View>
    </>
  );
};

const EVENT_TRACK_LEFT = 8 + 19;
const EVENT_TRACK = ART_W - 8 - EVENT_TRACK_LEFT;

const EventPop: React.FC<{ p: SharedValue<number>; at: number; place: number; bg: string; children: React.ReactNode }> = ({ p, at, place, bg, children }) => {
  const style = usePop(p, at, at + 0.07);
  return (
    <Animated.View style={[styles.eventPop, { left: EVENT_TRACK_LEFT + EVENT_TRACK * place - 12, backgroundColor: bg }, style]}>
      {children}
    </Animated.View>
  );
};

const EventsPicture: React.FC<{ p: SharedValue<number> }> = ({ p }) => {
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: 0.04 + 0.88 * seg(p.get(), 0, 0.82) }] }));
  // The fill reaches 25, 50 and 75 % at about 20, 43 and 66 % of the play.
  return (
    <>
      <EventPop p={p} at={0.19} place={0.25} bg="rgba(244, 63, 94, 0.3)"><HeartHandshake size={13} color="#fecdd3" /></EventPop>
      <EventPop p={p} at={0.42} place={0.5} bg="rgba(255, 255, 255, 0.16)"><Repeat2 size={13} color="#ffffff" /></EventPop>
      <EventPop p={p} at={0.65} place={0.75} bg="rgba(245, 158, 11, 0.3)"><Sparkles size={13} color="#fde68a" /></EventPop>
      <Meter left={8} right={8} top={ART_H - 24 - 15} fillStyle={fill} marks={[25, 50, 75]} />
    </>
  );
};

const UnlockCheck: React.FC<{ p: SharedValue<number>; at: number; children: React.ReactNode }> = ({ p, at, children }) => {
  const tick = usePop(p, at, at + 0.07, 0);
  return (
    <View style={styles.unlockCheck}>
      {children}
      <Animated.View style={[styles.unlockTick, tick]}><Check size={9} color="#ffffff" strokeWidth={3.5} /></Animated.View>
    </View>
  );
};

const UNLOCK_CARD_LEFT = (36 + ART_W - CARD_W) / 2;
const GLOW = 86;

const UnlockPicture: React.FC<{ p: SharedValue<number> }> = ({ p }) => {
  const gradient = `rule-glow-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const glow = useAnimatedStyle(() => ({ opacity: easeInOut(seg(p.get(), 0.48, 0.7)) }));
  const card = useAnimatedStyle(() => {
    const t = easeInOut(seg(p.get(), 0.48, 0.66));
    return { transform: [{ translateY: -3 * t }, { scale: 1 + 0.1 * t }] };
  });
  return (
    <>
      <View style={styles.unlockChecks}>
        <UnlockCheck p={p} at={0.08}><Heart size={12} color="#fecdd3" /></UnlockCheck>
        <UnlockCheck p={p} at={0.22}><Shirt size={12} color="#fecdd3" /></UnlockCheck>
        <UnlockCheck p={p} at={0.36}><HeartHandshake size={12} color="#fecdd3" /></UnlockCheck>
      </View>
      <Animated.View style={[{ position: 'absolute', left: UNLOCK_CARD_LEFT + CARD_W / 2 - GLOW / 2, top: ART_H / 2 - GLOW / 2 }, glow]}>
        <Svg width={GLOW} height={GLOW}>
          <Defs>
            <RadialGradient id={gradient} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#f7e7b0" stopOpacity={0.55} />
              <Stop offset="1" stopColor="#f7e7b0" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={GLOW / 2} cy={GLOW / 2} r={GLOW / 2} fill={`url(#${gradient})`} />
        </Svg>
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', left: UNLOCK_CARD_LEFT, top: (ART_H - CARD_H) / 2 }, card]}>
        <MiniBack kind="position" />
      </Animated.View>
    </>
  );
};

const FINALE_LEFT = (ART_W - CARD_W) / 2;
const FINALE_TOP = (ART_H - CARD_H) / 2;

const FinalePicture: React.FC<{ p: SharedValue<number> }> = ({ p }) => {
  const lift = useAnimatedStyle(() => {
    const t = easeInOut(seg(p.get(), 0.14, 0.4));
    return { transform: [{ translateY: -5 * t }, { scale: 1 + 0.12 * t }] };
  });
  const shine = useAnimatedStyle(() => ({
    opacity: seg(p.get(), 0.44, 0.5) * (1 - seg(p.get(), 0.76, 0.8)),
    transform: [{ translateX: -24 + 70 * easeInOut(seg(p.get(), 0.44, 0.76)) }, { rotate: '18deg' }],
  }));
  const spark = useAnimatedStyle(() => {
    const t = seg(p.get(), 0.66, 0.78);
    return { opacity: seg(p.get(), 0.66, 0.7), transform: [{ scale: 0.3 + 0.7 * backOut(t) }, { rotate: `${-30 * (1 - t)}deg` }] };
  });
  return (
    <>
      <View style={[styles.finaleCard, { transform: [{ translateX: -CARD_W * 0.9 }, { rotate: '-10deg' }] }]}><MiniBack kind="position" /></View>
      <View style={[styles.finaleCard, { transform: [{ translateX: CARD_W * 0.9 }, { rotate: '10deg' }] }]}><MiniBack kind="position" /></View>
      <Animated.View style={[styles.finaleCard, styles.finaleTop, lift]}>
        <MiniBack kind="position" />
        <Animated.View style={[styles.shine, styles.untouchable, shine]} />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', left: ART_W / 2 + 6, top: 3 }, spark]}><Sparkles size={15} color="#f7e7b0" /></Animated.View>
    </>
  );
};

const SkipPicture: React.FC<{ p: SharedValue<number> }> = ({ p }) => {
  const card = useAnimatedStyle(() => {
    const t = easeIn(seg(p.get(), 0.12, 0.36));
    return { opacity: 1 - t, transform: [{ translateX: 42 * t }, { rotate: `${14 * t}deg` }] };
  });
  const free = usePop(p, 0.38, 0.48, 0);
  const off = usePop(p, 0.5, 0.6, 0);
  return (
    <>
      <Meter left={8} right={28} top={9} fill={0.32} marks={[20]} />
      <Animated.View style={[styles.skipCard, card]}><Face kind="dare" /></Animated.View>
      <View style={[styles.centerRow, { top: 33 }]}>
        <Chip style={free} tone={{ bg: 'rgba(16, 185, 129, 0.3)', text: '#d1fae5' }} icon={<Check size={12} color="#d1fae5" />} text={RULES_SCENE_TEXT.noPenalty} />
      </View>
      <View style={[styles.centerRow, { top: 59 }]}>
        <Chip style={off} tone={{ bg: 'rgba(244, 63, 94, 0.32)', text: '#ffe4e6' }} icon={<Shirt size={12} color="#ffe4e6" />} text={RULES_SCENE_TEXT.takeOff} />
      </View>
    </>
  );
};

const STAR_X = 9 + CARD_W / 2 - 7;
const STAR_Y = ART_H / 2 - 7;
const FLY_X = 76 - STAR_X;

const FlyingStar: React.FC<{ p: SharedValue<number>; at: number; arc: number }> = ({ p, at, arc }) => {
  const style = useAnimatedStyle(() => {
    const t = easeInOut(seg(p.get(), at, at + 0.24));
    return {
      opacity: seg(p.get(), at, at + 0.03) * (1 - seg(p.get(), at + 0.24, at + 0.3)),
      transform: [{ translateX: FLY_X * t }, { translateY: -arc * bump(t) }, { scale: 0.7 + 0.45 * bump(t) }],
    };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: STAR_X, top: STAR_Y }, style]}>
      <Star size={14} color="#fcd34d" fill="#fcd34d" />
    </Animated.View>
  );
};

const StarsPicture: React.FC<{ p: SharedValue<number> }> = ({ p }) => {
  const plus = usePop(p, 0.52, 0.68, -6);
  return (
    <>
      <DoneCard left={9} top={(ART_H - CARD_H) / 2} />
      <FlyingStar p={p} at={0.12} arc={16} />
      <FlyingStar p={p} at={0.18} arc={19} />
      <FlyingStar p={p} at={0.24} arc={13} />
      <WalletCount p={p} at={0.54} style={{ right: 8, top: ART_H / 2 - 11 }} before={2} after={5} />
      <Chip style={[{ position: 'absolute', right: 8, top: ART_H / 2 + 15 }, plus]} tone={{ bg: 'rgba(245, 158, 11, 0.28)', text: '#fef3c7' }} text="+3★" />
    </>
  );
};

const ScenePicture: React.FC<{ scene: GuideScene; p: SharedValue<number>; playing: boolean; still: boolean }> = ({ scene, p, playing, still }) => {
  switch (scene) {
    case 'draw': return <DrawPicture p={p} />;
    case 'fill': return <FillPicture p={p} />;
    case 'heat': return <HeatPicture p={p} />;
    case 'undress': return <UndressPicture p={p} playing={playing} still={still} />;
    case 'events': return <EventsPicture p={p} />;
    case 'unlock': return <UnlockPicture p={p} />;
    case 'finale': return <FinalePicture p={p} />;
    case 'skip': return <SkipPicture p={p} />;
    case 'stars': return <StarsPicture p={p} />;
    default: return null;
  }
};

/** The soft light at the top of each picture: colour and strength, as on the web. */
const GLOWS: Record<GuideScene, readonly [string, number]> = {
  draw: ['#60a5fa', 0.16],
  fill: ['#fb7185', 0.24],
  heat: ['#f59e0b', 0.22],
  undress: ['#fb7185', 0.26],
  events: ['#a78bfa', 0.22],
  unlock: ['#e2c275', 0.22],
  finale: ['#8b5cf6', 0.24],
  skip: ['#38bdf8', 0.18],
  stars: ['#facc15', 0.2],
};

/** The soft light from the top of a picture, in its colour and strength. */
export const ArtGlow: React.FC<{ color: string; strength: number; width?: number; height?: number }> = ({
  color, strength, width = ART_W, height = ART_H,
}) => {
  const id = `rule-art-glow-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="0%" rx="60%" ry="95%" fx="50%" fy="0%">
          <Stop offset="0" stopColor={color} stopOpacity={strength} />
          <Stop offset="0.72" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width={width} height={height} fill={`url(#${id})`} />
    </Svg>
  );
};

/** How long a picture rests on its last frame before it fades out, and the fade (as on the web). */
const REST_MS = 1800;
const FADE_MS = 300;

/**
 * One picture, looping while `inView`: it plays, rests on its last frame, fades out and plays
 * again from the start. Out of view it waits on its first frame; back in view it starts from the
 * beginning. With reduced motion it shows its last frame, still.
 */
export const RuleArt: React.FC<{ scene: GuideScene; inView: boolean }> = ({ scene, inView }) => {
  const still = Boolean(useReducedMotion());
  const playing = inView && !still;
  /** Each time it comes into view (`visit`) and each play since (`run`) starts it again (a new key). */
  const [play, setPlay] = useState({ visit: 0, run: 0 });
  const [wasInView, setWasInView] = useState(inView);
  if (inView !== wasInView) {
    setWasInView(inView);
    if (inView) setPlay((current) => ({ visit: current.visit + 1, run: 0 }));
  }
  const progress = useSharedValue(still ? 1 : 0);
  const fade = useSharedValue(1);
  const fadeStyle = useAnimatedStyle(() => ({ opacity: fade.get() }));

  useEffect(() => {
    if (still) {
      progress.set(1);
      fade.set(1);
      return undefined;
    }
    progress.set(0);
    fade.set(1);
    if (!playing) return undefined;
    if (play.run > 0) {
      fade.set(0);
      fade.set(withTiming(1, { duration: FADE_MS, easing: Easing.out(Easing.cubic) }));
    }
    progress.set(withTiming(1, { duration: SCENE_MS[scene], easing: Easing.linear }));
    const toFade = setTimeout(() => {
      fade.set(withTiming(0, { duration: FADE_MS, easing: Easing.in(Easing.cubic) }));
    }, SCENE_MS[scene] + REST_MS);
    const toNext = setTimeout(() => {
      setPlay((current) => ({ ...current, run: current.run + 1 }));
    }, SCENE_MS[scene] + REST_MS + FADE_MS);
    return () => {
      clearTimeout(toFade);
      clearTimeout(toNext);
    };
  }, [still, playing, play, scene, progress, fade]);

  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[styles.art, { backgroundColor: '#1b1016' }]}
      testID={`rules-art-${scene}`}
    >
      <ArtGlow color={GLOWS[scene][0]} strength={GLOWS[scene][1]} />
      {/* A new key starts the figures again too (the progress above restarts the rest). */}
      <Animated.View key={`${play.visit}-${play.run}`} style={[StyleSheet.absoluteFill, styles.untouchable, fadeStyle]}>
        <ScenePicture scene={scene} p={progress} playing={playing} still={still} />
      </Animated.View>
    </View>
  );
};

/** Fills its parent (StyleSheet.absoluteFillObject is gone from React Native). */
export const FILL = { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 } as const;

const styles = StyleSheet.create({
  untouchable: { pointerEvents: 'none' },
  art: {
    width: ART_W,
    height: ART_H,
    overflow: 'hidden',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  back: { borderRadius: 7, borderWidth: 1.5, overflow: 'hidden' },
  backStandard: { borderColor: '#d4af37', backgroundColor: '#1a080d' },
  backPosition: { borderColor: 'rgba(226, 194, 117, 0.72)', backgroundColor: '#0c1530' },
  backFrame: {
    flex: 1,
    margin: 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 5,
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.5)',
  },
  backFramePosition: { borderColor: 'rgba(247, 231, 176, 0.38)' },
  backSeal: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.45)',
    backgroundColor: 'rgba(212, 175, 55, 0.08)',
  },
  backSealPosition: { borderColor: 'rgba(247, 231, 176, 0.4)', backgroundColor: 'rgba(226, 194, 117, 0.08)' },
  backStar: { color: '#f7e7b0' },

  face: {
    ...FILL,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    padding: 2,
    borderRadius: 7,
    borderWidth: 1.5,
  },
  faceTruth: { borderColor: 'rgba(96, 165, 250, 0.75)', backgroundColor: '#172a4a' },
  faceDare: { borderColor: 'rgba(251, 113, 133, 0.75)', backgroundColor: '#3a1222' },
  faceText: { fontFamily: FONTS.bodyBold, fontSize: 12, lineHeight: 14, textAlign: 'center' },

  flip: { position: 'absolute', left: FLIP_LEFT, top: FLIP_TOP, width: DRAW_W, height: DRAW_H },
  side: { ...FILL, backfaceVisibility: 'hidden' },

  done: {
    position: 'absolute',
    width: CARD_W,
    height: CARD_H,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: 'rgba(52, 211, 153, 0.6)',
    backgroundColor: '#13281f',
  },
  doneText: { fontFamily: FONTS.bodyBold, fontSize: 14, lineHeight: 17, color: '#fde68a' },

  meter: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 4, height: 15 },
  track: {
    flex: 1,
    height: 8,
    overflow: 'hidden',
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(253, 164, 175, 0.3)',
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  fill: { ...FILL, borderRadius: 4, backgroundColor: '#fb7185', transformOrigin: 'left' },
  mark: { position: 'absolute', top: 0, bottom: 0, width: 2, marginLeft: -1, backgroundColor: 'rgba(255, 255, 255, 0.85)' },

  wallet: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.4)',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  walletText: { fontFamily: FONTS.bodyBold, fontSize: 12, lineHeight: 15, color: '#fef3c7' },
  walletAfter: { position: 'absolute', left: 0, top: 0 },

  chip: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  chipText: { fontFamily: FONTS.bodyBold, fontSize: 12, lineHeight: 15 },
  centerRow: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },

  heatDot: {
    position: 'absolute',
    top: 20,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
  },
  heatEmoji: { fontSize: 16, lineHeight: 20 },
  heatMarker: {
    position: 'absolute',
    left: LANE_LEFT - 6.5,
    bottom: 16,
    width: 13,
    height: 13,
    borderRadius: 6.5,
    borderWidth: 2,
    borderColor: '#ffffff',
    backgroundColor: '#1b1016',
  },

  pair: { position: 'absolute', bottom: -2, left: (ART_W - (2 * FIGURE_W - 5)) / 2, flexDirection: 'row', alignItems: 'flex-end' },
  floatHeart: { position: 'absolute' },

  eventPop: {
    position: 'absolute',
    top: ART_H - 24 - 15 - 4 - 24,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  unlockChecks: { position: 'absolute', left: 8, top: (ART_H - 74) / 2, gap: 4 },
  unlockCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  unlockTick: {
    position: 'absolute',
    right: -5,
    bottom: -3,
    width: 13,
    height: 13,
    borderRadius: 6.5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10b981',
  },

  finaleCard: { position: 'absolute', left: FINALE_LEFT, top: FINALE_TOP, width: CARD_W, height: CARD_H },
  finaleTop: { overflow: 'hidden', borderRadius: 7 },
  shine: { position: 'absolute', top: -10, width: 14, height: CARD_H + 20, backgroundColor: 'rgba(255, 244, 214, 0.5)' },

  skipCard: { position: 'absolute', left: (ART_W - CARD_W) / 2, top: 32, width: CARD_W, height: CARD_H },

});
