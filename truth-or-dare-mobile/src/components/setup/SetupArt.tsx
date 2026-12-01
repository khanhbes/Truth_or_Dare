/**
 * The pictures of the five pages of Setup: the web's components/setup (SetupArt.tsx and setup.css)
 * redone in Reanimated, with the same places and moments. A picture plays once when its page opens
 * (the screen mounts it again for each page); then the part a choice changes moves once towards
 * the new state, and everything rests. Nothing loops, so there is no pause button. With reduced
 * motion the new state shows at once. Built from the pieces of the rules' pictures
 * (rules/RuleArt.tsx); only transform and opacity move, and the words inside are 12 points or
 * more. The pictures are decoration (the words beside them say the same), so screen readers skip
 * them; on the first page a tap on a figure opens its clothes, as the buttons beside it do.
 */
import React, { useEffect, useId } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
  type EasingFunction,
} from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Check, Dices, EyeOff, Heart, Hourglass, Lock, PenLine, Shirt, Shuffle, Sparkles, X } from 'lucide-react-native';
import type { CardLevel, GameLength, GameLimits, GameSettings, OutfitConfig, PlayStyle, RemixOptions } from '@/shared/types';
import { OutfitFigure } from '@/components/OutfitFigure';
import { ArtGlow, DRAW_H, DRAW_W, FILL, Face, Meter, MiniBack } from '@/components/rules/RuleArt';
import { LEVEL_INFO } from '@/shared/data/cards';
import { getGameLengthOption } from '@/shared/data/gameOptions';
import { SETUP_TEXT, type SetupStepId } from '@/shared/data/setupGuide';
import { EXCLUDABLE_POSITION_FAMILIES } from '@/shared/utils/wardrobe';
import { FONTS } from '@/theme';

/** The size of a picture: the web's on a phone (18 × 10.5rem), as the welcome's. */
export const SETUP_ART_W = 288;
export const SETUP_ART_H = 168;
const W = SETUP_ART_W;
const H = SETUP_ART_H;
/** The cards of the first picture of the rules, so the words on them stay at 12 points. */
const CARD_W = DRAW_W;
const CARD_H = DRAW_H;
/** The figures are drawn 220 × 420. */
const FIG = { width: 70, height: Math.round((70 * 420) / 220) };

const EASE: EasingFunction = Easing.out(Easing.cubic);
/** Grows a little past its place and settles, as the web's cubic-bezier(.34, 1.56, .64, 1). */
const POP: EasingFunction = Easing.out(Easing.back(1.6));
const SPRING: EasingFunction = Easing.out(Easing.back(1.2));

const GLOWS: Record<SetupStepId, readonly [string, number]> = {
  players: ['#fb7185', 0.22],
  levels: ['#f43f5e', 0.2],
  limits: ['#fcd34d', 0.16],
  style: ['#a78bfa', 0.18],
  ready: ['#fb7185', 0.26],
};

export interface SetupArtPlayer {
  name: string;
  avatar: string;
  outfit: OutfitConfig;
  /** Changes when the name bubble should pop: a new avatar, or a name typed and left. */
  bubbleKey: string;
}

export interface SetupArtProps {
  step: SetupStepId;
  players: readonly [SetupArtPlayer, SetupArtPlayer];
  levels: readonly CardLevel[];
  limits: GameLimits;
  playStyle: PlayStyle;
  remix: RemixOptions;
  gameLength: GameLength;
  drawMode: GameSettings['drawMode'];
  consent: boolean;
  /** Whose clothes are open beside the picture, if anyone's. */
  editing: 0 | 1 | null;
  onEditOutfit: (who: 0 | 1) => void;
}

/* ─────────────── How parts move ─────────────── */

/** 0 → 1 once, when the part appears (its page opening, or a new key for a new choice). */
const useEntrance = (still: boolean, delay = 0, duration = 450, easing: EasingFunction = EASE) => {
  const value = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) {
      value.set(1);
      return;
    }
    value.set(withDelay(delay, withTiming(1, { duration, easing })));
  }, [still, delay, duration, easing, value]);
  return value;
};

/** Follows `target`: moves there once when it changes, at once with reduced motion. */
const useToward = (target: number, still: boolean, duration = 400, easing: EasingFunction = EASE, delay = 0) => {
  const value = useSharedValue(target);
  useEffect(() => {
    if (still) {
      value.set(target);
      return;
    }
    value.set(withDelay(delay, withTiming(target, { duration, easing })));
  }, [target, still, duration, easing, delay, value]);
  return value;
};

/** A part that pops in when it mounts: fades in and grows with a little overshoot. */
const PopIn: React.FC<{ still: boolean; delay?: number; style?: React.ComponentProps<typeof View>['style']; children: React.ReactNode }> = ({
  still, delay = 0, style, children,
}) => {
  const pop = useEntrance(still, delay, 400, POP);
  const motion = useAnimatedStyle(() => ({
    opacity: Math.min(1, pop.get() * 2),
    transform: [{ scale: 0.45 + 0.55 * pop.get() }],
  }));
  return <Animated.View style={[style, motion]}>{children}</Animated.View>;
};

/** A soft light behind a part, round or oval: `width` × `height`. */
const Halo: React.FC<{ width: number; height?: number; color: string; strength: number }> = ({ width, height = width, color, strength }) => {
  const id = `setup-halo-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor={color} stopOpacity={strength} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width={width} height={height} fill={`url(#${id})`} />
    </Svg>
  );
};

/* ─────────────── ① players ───────────────
   The two as they will look, their names over their heads, how many garments at their side. A tap
   on a figure opens its clothes; the other one steps back a little. */

const SLOT_LEFT = [Math.round(W * 0.15), W - Math.round(W * 0.15) - FIG.width] as const;

const NameBubble: React.FC<{ who: 0 | 1; name: string; avatar: string; still: boolean }> = ({ who, name, avatar, still }) => (
  <View style={[styles.bubbleRow, styles.untouchable]}>
    <PopIn still={still} style={[styles.bubble, who === 0 ? styles.bubbleHim : styles.bubbleHer]}>
      <Text style={styles.bubbleAvatar}>{avatar}</Text>
      <Text style={styles.bubbleText} numberOfLines={1}>{name}</Text>
    </PopIn>
  </View>
);

const PlayerSlot: React.FC<{
  who: 0 | 1; player: SetupArtPlayer; editing: 0 | 1 | null; onEditOutfit: (who: 0 | 1) => void; still: boolean;
}> = ({ who, player, editing, onEditOutfit, still }) => {
  const enter = useEntrance(still, who * 80, 550);
  const lit = useToward(editing === who ? 1 : 0, still, 350);
  const dim = useToward(editing !== null && editing !== who ? 1 : 0, still, 350);
  const slotMotion = useAnimatedStyle(() => ({
    opacity: enter.get(),
    transform: [{ translateY: (1 - enter.get()) * 0.16 * FIG.height }],
  }));
  const figureMotion = useAnimatedStyle(() => ({ opacity: 1 - 0.55 * dim.get() }));
  const glowMotion = useAnimatedStyle(() => ({ opacity: lit.get(), transform: [{ scale: 0.6 + 0.4 * lit.get() }] }));
  const count = Object.keys(player.outfit.garments).length;
  return (
    <Animated.View style={[styles.figureSlot, { left: SLOT_LEFT[who] }, slotMotion]}>
      <Pressable onPress={() => onEditOutfit(who)} focusable={false} testID={`setup-figure-${who + 1}`} style={FIG}>
        <Animated.View style={[styles.footGlow, glowMotion]}>
          <Halo width={FIG.width + 30} height={36} color="#fcd34d" strength={0.6} />
        </Animated.View>
        <Animated.View style={figureMotion}>
          <OutfitFigure outfit={player.outfit} mood={0.2} width={FIG.width} height={FIG.height} still />
        </Animated.View>
      </Pressable>
      <NameBubble key={player.bubbleKey} who={who} name={player.name} avatar={player.avatar} still={still} />
      <PopIn key={`count-${count}`} still={still} style={[styles.count, styles.untouchable, who === 0 ? styles.countHim : styles.countHer]}>
        <Shirt size={12} color="#fecdd3" />
        <Text style={styles.countText}>{count}</Text>
      </PopIn>
    </Animated.View>
  );
};

const PlayersPicture: React.FC<Pick<SetupArtProps, 'players' | 'editing' | 'onEditOutfit'> & { still: boolean }> = ({
  players, editing, onEditOutfit, still,
}) => (
  <>
    {([0, 1] as const).map((who) => (
      <PlayerSlot key={who} who={who} player={players[who]} editing={editing} onEditOutfit={onEditOutfit} still={still} />
    ))}
    <PopIn still={still} delay={350} style={[styles.absolute, styles.untouchable, { left: W / 2 - 9, top: H / 2 - 9 }]}>
      <Heart size={18} color="#fb7185" fill="#fb7185" />
    </PopIn>
  </>
);

/* ─────────────── ② levels ───────────────
   The three levels as a fan of cards, the chosen ones up and lit, the others down and dim. Tim
   Hồng fills towards Bộ Tư thế, always lit: every level ends there. */

const LEVELS: readonly CardLevel[] = ['gentle', 'intimate', 'passionate'];
const FAN = [{ x: -38, y: 6, rotate: -11 }, { x: 0, y: 0, rotate: 0 }, { x: 38, y: 6, rotate: 11 }] as const;
const FAN_LEFT = Math.round(W * 0.26 - CARD_W / 2);
const CARDS_TOP = Math.round(H * 0.24);
const GOAL_LEFT = Math.round(W * 0.84 - CARD_W / 2);

const LevelCard: React.FC<{ level: CardLevel; index: number; chosen: boolean; still: boolean }> = ({ level, index, chosen, still }) => {
  const deal = useEntrance(still, index * 70, 450);
  const on = useToward(chosen ? 1 : 0, still, 400, SPRING);
  const dealMotion = useAnimatedStyle(() => ({
    opacity: deal.get(),
    transform: [{ translateY: (1 - deal.get()) * 0.3 * CARD_H }, { scale: 0.8 + 0.2 * deal.get() }],
  }));
  const cardMotion = useAnimatedStyle(() => ({
    opacity: 0.3 + 0.7 * on.get(),
    transform: [{ translateY: (1 - on.get()) * 0.24 * CARD_H }, { scale: 0.86 + 0.14 * on.get() }],
  }));
  const fan = FAN[index];
  return (
    <View style={[styles.card, { left: FAN_LEFT, top: CARDS_TOP, transform: [{ translateX: fan.x }, { translateY: fan.y }, { rotate: `${fan.rotate}deg` }] }]}>
      <Animated.View style={[FILL, dealMotion]}>
        <Animated.View needsOffscreenAlphaCompositing style={[styles.levelCard, LEVEL_CARD[level], cardMotion]}>
          <Text style={styles.levelEmoji}>{LEVEL_INFO[level].icon}</Text>
          {chosen && (
            <PopIn still={still} style={styles.levelCheck}>
              <Check size={11} color="#171717" strokeWidth={3.5} />
            </PopIn>
          )}
        </Animated.View>
      </Animated.View>
    </View>
  );
};

/** Tim Hồng fills again with each new choice. */
const LevelsMeter: React.FC<{ still: boolean }> = ({ still }) => {
  const fill = useEntrance(still, 100, 500, Easing.inOut(Easing.cubic));
  const fillMotion = useAnimatedStyle(() => ({ transform: [{ scaleX: fill.get() }] }));
  return <Meter left={Math.round(W * 0.54)} right={W - Math.round(W * 0.73)} top={CARDS_TOP + CARD_H / 2 - 7.5} fillStyle={fillMotion} />;
};

/** Bộ Tư thế, always lit; it answers each new choice with a small bump. */
const Goal: React.FC<{ still: boolean }> = ({ still }) => {
  const bump = useSharedValue(1);
  useEffect(() => {
    if (still) return;
    bump.set(withDelay(500, withSequence(withTiming(1.14, { duration: 175 }), withTiming(1, { duration: 175 }))));
  }, [still, bump]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: bump.get() }] }));
  const halo = CARD_W + 44;
  return (
    <View style={[styles.card, { left: GOAL_LEFT, top: CARDS_TOP }]}>
      <View style={[styles.absolute, { left: (CARD_W - halo) / 2, top: (CARD_H - halo) / 2 }]}>
        <Halo width={halo} color="#fcd34d" strength={0.38} />
      </View>
      <Animated.View style={motion}>
        <MiniBack kind="position" width={CARD_W} height={CARD_H} />
      </Animated.View>
      <View style={styles.goalLabelRow}>
        <View style={styles.goldChip}>
          <Text style={styles.goldChipText}>{SETUP_TEXT.positionDeck}</Text>
        </View>
      </View>
    </View>
  );
};

const LevelsPicture: React.FC<{ levels: readonly CardLevel[]; still: boolean }> = ({ levels, still }) => {
  const choice = levels.join();
  return (
    <>
      {LEVELS.map((level, index) => (
        <LevelCard key={level} level={level} index={index} chosen={levels.includes(level)} still={still} />
      ))}
      <LevelsMeter key={`meter-${choice}`} still={still} />
      <Goal key={`goal-${choice}`} still={still} />
    </>
  );
};

/* ─────────────── ③ limits ───────────────
   Bộ Tư thế as five cards, Have Sex gold and locked at the end. A group left out turns away and
   dims, with a cross on it. No words or drawings of the cards themselves. */

const LIMIT_GAP = Math.round(CARD_W * 1.12);
const LIMIT_TOP = Math.round(H * 0.36);

const LimitCard: React.FC<{ index: number; kept: boolean; final: boolean; still: boolean }> = ({ index, kept, final, still }) => {
  const o = index - 2;
  const deal = useEntrance(still, index * 60, 400);
  const on = useToward(kept ? 1 : 0, still, 450, SPRING);
  const cross = useToward(kept ? 0 : 1, still, 350, POP);
  const dealMotion = useAnimatedStyle(() => ({
    opacity: deal.get(),
    transform: [{ translateY: (1 - deal.get()) * 0.3 * CARD_H }, { scale: 0.8 + 0.2 * deal.get() }],
  }));
  const cardMotion = useAnimatedStyle(() => ({
    opacity: 0.28 + 0.72 * on.get(),
    transform: [
      { translateY: (1 - on.get()) * 0.16 * CARD_H },
      { rotate: `${-12 * (1 - on.get())}deg` },
      { scale: 0.86 + 0.14 * on.get() },
    ],
  }));
  const crossMotion = useAnimatedStyle(() => ({
    opacity: Math.min(1, cross.get() * 1.5),
    transform: [{ scale: 0.3 + 0.7 * cross.get() }],
  }));
  return (
    <View
      style={[styles.card, {
        left: (W - CARD_W) / 2,
        top: LIMIT_TOP,
        transform: [{ translateX: LIMIT_GAP * o }, { translateY: o * o * 2 }, { rotate: `${o * 4}deg` }],
      }]}
    >
      <Animated.View style={[FILL, dealMotion]}>
        <Animated.View needsOffscreenAlphaCompositing style={[FILL, cardMotion]}>
          <MiniBack kind="position" width={CARD_W} height={CARD_H} />
          {final && <View style={styles.finalRim} />}
          {final && <View style={styles.lock}><Lock size={11} color="#171717" strokeWidth={3} /></View>}
        </Animated.View>
        {!final && (
          <Animated.View style={[styles.cross, crossMotion]}>
            <X size={14} color="#ffffff" strokeWidth={3} />
          </Animated.View>
        )}
      </Animated.View>
    </View>
  );
};

const LimitsPicture: React.FC<{ limits: GameLimits; still: boolean }> = ({ limits, still }) => (
  <>
    <View style={[styles.centerRow, { top: Math.round(H * 0.09) }]}>
      <PopIn still={still} style={styles.goldChip}>
        <Text style={styles.goldChipText}>{SETUP_TEXT.positionDeck}</Text>
      </PopIn>
    </View>
    {[...EXCLUDABLE_POSITION_FAMILIES, null].map((family, index) => (
      <LimitCard
        key={family ?? 'final'}
        index={index}
        final={family === null}
        kept={family === null || !limits.excludedPositionFamilies.includes(family)}
        still={still}
      />
    ))}
  </>
);

/* ─────────────── ④ how to play ───────────────
   The deck. Tự chọn fans out Sự thật and Thử thách to pick from; Ngẫu nhiên keeps them in the
   deck, shuffled. Biến tấu brings its extras up below; the clock says how long. */

const DECK = { left: (W - CARD_W) / 2, top: Math.round(H * 0.21) };

const StyleFace: React.FC<{ kind: 'truth' | 'dare'; open: boolean; still: boolean }> = ({ kind, open, still }) => {
  const side = kind === 'truth' ? -1 : 1;
  const fan = useToward(open ? 1 : 0, still, 450, SPRING);
  const motion = useAnimatedStyle(() => ({
    opacity: Math.min(1, fan.get() * 1.4),
    transform: [{ translateX: side * 1.18 * CARD_W * fan.get() }, { rotate: `${side * 8 * fan.get()}deg` }],
  }));
  return (
    <Animated.View style={[styles.card, DECK, motion]}>
      <Face kind={kind} />
    </Animated.View>
  );
};

const Extra: React.FC<{ shown: boolean; index: number; still: boolean; children: React.ReactNode }> = ({ shown, index, still, children }) => {
  const on = useToward(shown ? 1 : 0, still, 400, POP, index * 50);
  const motion = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, on.get() * 1.5)),
    transform: [{ translateY: 8 * (1 - on.get()) }, { scale: 0.3 + 0.7 * on.get() }],
  }));
  return <Animated.View style={[styles.extra, motion]}>{children}</Animated.View>;
};

const StylePicture: React.FC<Pick<SetupArtProps, 'playStyle' | 'remix' | 'gameLength' | 'drawMode'> & { still: boolean }> = ({
  playStyle, remix, gameLength, drawMode, still,
}) => {
  const remixed = playStyle === 'remix';
  const shuffled = useToward(drawMode === 'random' ? 1 : 0, still, 350, POP);
  const spark = useToward(remixed ? 1 : 0, still, 400, POP);
  const shuffleMotion = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, shuffled.get())),
    transform: [{ scale: 0.3 + 0.7 * shuffled.get() }],
  }));
  const sparkMotion = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, spark.get())),
    transform: [{ scale: 0.3 + 0.7 * spark.get() }, { rotate: `${-30 * (1 - spark.get())}deg` }],
  }));
  return (
    <>
      <StyleFace kind="truth" open={drawMode === 'choose'} still={still} />
      <StyleFace kind="dare" open={drawMode === 'choose'} still={still} />
      <PopIn still={still} style={[styles.card, DECK]}>
        <View style={[styles.absolute, styles.deckUnder]}>
          <MiniBack width={CARD_W} height={CARD_H} />
        </View>
        <MiniBack width={CARD_W} height={CARD_H} />
      </PopIn>
      <Animated.View style={[styles.shuffle, shuffleMotion]}>
        <Shuffle size={14} color="#171717" />
      </Animated.View>
      <PopIn key={gameLength} still={still} style={[styles.goldChip, styles.clock]}>
        <Hourglass size={12} color="#fcd34d" />
        <Text style={styles.clockText}>~{getGameLengthOption(gameLength).minutes} phút</Text>
      </PopIn>
      <Animated.View style={[styles.spark, sparkMotion]}>
        <Sparkles size={21} color="#fde68a" />
      </Animated.View>
      <View style={[styles.extras, styles.untouchable]}>
        <Extra shown={remixed && remix.newEvents} index={0} still={still}><Dices size={14} color="#fcd34d" /></Extra>
        <Extra shown={remixed && remix.newEvents} index={1} still={still}><EyeOff size={14} color="#fcd34d" /></Extra>
        <Extra shown={remixed && remix.partnerCards} index={2} still={still}><PenLine size={14} color="#fcd34d" /></Extra>
      </View>
    </>
  );
};

/* ─────────────── ⑤ ready ───────────────
   The two turn to each other; the heart between them lights up with the 18+ tick. */

const READY_LEFT = [Math.round(W * 0.16), W - Math.round(W * 0.16) - FIG.width] as const;

const ReadyFigure: React.FC<{ who: 0 | 1; outfit: OutfitConfig; consent: boolean; still: boolean }> = ({ who, outfit, consent, still }) => {
  const side = who === 0 ? -1 : 1;
  const enter = useEntrance(still, 0, 550);
  const motion = useAnimatedStyle(() => ({
    opacity: enter.get(),
    transform: [{ translateX: side * 0.45 * FIG.width * (1 - enter.get()) }],
  }));
  return (
    <Animated.View style={[styles.figureSlot, { left: READY_LEFT[who] }, motion]}>
      <View style={[FIG, { transformOrigin: 'bottom', transform: [{ rotate: `${-side * 4}deg` }] }]}>
        <OutfitFigure outfit={outfit} mood={consent ? 0.55 : 0.3} width={FIG.width} height={FIG.height} still />
      </View>
    </Animated.View>
  );
};

const ReadySpark: React.FC<{ on: boolean; still: boolean; left: number; top: number }> = ({ on, still, left, top }) => {
  const shown = useToward(on ? 1 : 0, still, 400, POP, 100);
  const motion = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, shown.get())),
    transform: [{ scale: 0.3 + 0.7 * shown.get() }],
  }));
  return (
    <Animated.View style={[styles.absolute, { left, top }, motion]}>
      <Sparkles size={15} color="#fde68a" />
    </Animated.View>
  );
};

const ReadyPicture: React.FC<{ players: SetupArtProps['players']; consent: boolean; still: boolean }> = ({ players, consent, still }) => {
  const lit = useToward(consent ? 1 : 0, still, 450, POP);
  const heartMotion = useAnimatedStyle(() => ({
    opacity: 0.45 + 0.55 * Math.min(1, lit.get()),
    transform: [{ scale: 0.72 + 0.28 * lit.get() }],
  }));
  const fillMotion = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, lit.get())) }));
  return (
    <>
      <ReadyFigure who={0} outfit={players[0].outfit} consent={consent} still={still} />
      <ReadyFigure who={1} outfit={players[1].outfit} consent={consent} still={still} />
      <Animated.View style={[styles.readyHeart, heartMotion]}>
        <Heart size={34} color="#fda4af" />
        <Animated.View style={[FILL, fillMotion]}>
          <Heart size={34} color="#fb7185" fill="#fb7185" />
        </Animated.View>
      </Animated.View>
      <ReadySpark on={consent} still={still} left={W / 2 - 35} top={13} />
      <ReadySpark on={consent} still={still} left={W / 2 + 21} top={44} />
    </>
  );
};

/* ─────────────── The frame ─────────────── */

const Picture: React.FC<SetupArtProps & { still: boolean }> = (props) => {
  switch (props.step) {
    case 'players':
      return <PlayersPicture players={props.players} editing={props.editing} onEditOutfit={props.onEditOutfit} still={props.still} />;
    case 'levels':
      return <LevelsPicture levels={props.levels} still={props.still} />;
    case 'limits':
      return <LimitsPicture limits={props.limits} still={props.still} />;
    case 'style':
      return <StylePicture playStyle={props.playStyle} remix={props.remix} gameLength={props.gameLength} drawMode={props.drawMode} still={props.still} />;
    case 'ready':
      return <ReadyPicture players={props.players} consent={props.consent} still={props.still} />;
    default:
      return null;
  }
};

/** The picture of one page of Setup. A new page mounts it again, so it plays its entrance once. */
export const SetupArt: React.FC<SetupArtProps> = (props) => {
  const still = Boolean(useReducedMotion());
  const [color, strength] = GLOWS[props.step];
  return (
    <View
      style={styles.art}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      testID={`setup-art-${props.step}`}
    >
      <ArtGlow color={color} strength={strength} width={W} height={H} />
      <Picture {...props} still={still} />
    </View>
  );
};

const LEVEL_CARD = StyleSheet.create({
  gentle: { borderColor: 'rgba(251, 113, 133, 0.8)', backgroundColor: '#3a1222' },
  intimate: { borderColor: 'rgba(252, 211, 77, 0.8)', backgroundColor: '#3a2a0d' },
  passionate: { borderColor: 'rgba(239, 68, 68, 0.85)', backgroundColor: '#45101b' },
});

const styles = StyleSheet.create({
  art: {
    width: W,
    height: H,
    overflow: 'hidden',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: '#1b1016',
  },
  absolute: { position: 'absolute' },
  untouchable: { pointerEvents: 'none' },
  centerRow: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  card: { position: 'absolute', width: CARD_W, height: CARD_H },

  figureSlot: { position: 'absolute', bottom: -6, width: FIG.width, height: FIG.height },
  footGlow: { position: 'absolute', left: -15, bottom: -10, width: FIG.width + 30, height: 36 },
  bubbleRow: { position: 'absolute', left: -21, right: -21, bottom: FIG.height - 2, alignItems: 'center' },
  bubble: {
    maxWidth: FIG.width + 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: 'rgba(15, 8, 11, 0.85)',
  },
  bubbleHim: { borderColor: 'rgba(251, 113, 133, 0.5)' },
  bubbleHer: { borderColor: 'rgba(252, 211, 77, 0.5)' },
  bubbleAvatar: { fontSize: 12, lineHeight: 15 },
  bubbleText: { flexShrink: 1, fontFamily: FONTS.bodyBold, fontSize: 12, lineHeight: 15, color: '#ffffff' },
  count: {
    position: 'absolute',
    bottom: 21,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(253, 164, 175, 0.3)',
    backgroundColor: 'rgba(15, 8, 11, 0.85)',
  },
  countHim: { right: FIG.width - 10 },
  countHer: { left: FIG.width - 10 },
  countText: { fontFamily: FONTS.bodyBold, fontSize: 12, lineHeight: 15, color: '#fecdd3' },

  levelCard: {
    ...FILL,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
    borderWidth: 1.5,
  },
  levelEmoji: { fontSize: 22, lineHeight: 28 },
  levelCheck: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 17,
    height: 17,
    borderRadius: 8.5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fcd34d',
  },
  goalLabelRow: { position: 'absolute', left: -24, right: -24, top: CARD_H + 6, alignItems: 'center' },
  goldChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(252, 211, 77, 0.45)',
    backgroundColor: 'rgba(15, 8, 11, 0.85)',
  },
  goldChipText: { fontFamily: FONTS.bodyBold, fontSize: 12, lineHeight: 15, color: '#fde68a' },

  finalRim: {
    ...FILL,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: '#fcd34d',
  },
  lock: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fcd34d',
  },
  cross: {
    position: 'absolute',
    left: (CARD_W - 23) / 2,
    top: (CARD_H - 23) / 2,
    width: 23,
    height: 23,
    borderRadius: 11.5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e11d48',
  },

  deckUnder: { opacity: 0.75, transform: [{ translateX: 3 }, { translateY: 3 }, { rotate: '5deg' }] },
  shuffle: {
    position: 'absolute',
    left: W / 2 - 12,
    top: DECK.top + CARD_H - 12,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fcd34d',
  },
  clock: { position: 'absolute', left: 14, top: 12 },
  clockText: { fontFamily: FONTS.bodyBold, fontSize: 12, lineHeight: 15, color: '#fef3c7' },
  spark: { position: 'absolute', right: 17, top: 13 },
  extras: { position: 'absolute', left: 0, right: 0, bottom: 12, flexDirection: 'row', justifyContent: 'center', gap: 9 },
  extra: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(252, 211, 77, 0.45)',
    backgroundColor: 'rgba(15, 8, 11, 0.85)',
  },

  readyHeart: { position: 'absolute', left: W / 2 - 17, top: Math.round(H * 0.14), width: 34, height: 34 },
});
