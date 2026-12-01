/**
 * The stage of the first screen: the web's components/intro (IntroStage.tsx and intro.css) redone
 * in Reanimated, with the same moments. The two of them, in the clothes of their last Setup and
 * always fully dressed, stand either side of the deck under a warm light, with faint cards
 * drifting behind. One loop of 9 s (useLoop, as in the welcome): a card rises from the deck and
 * turns over as Sự thật, goes to the one on the left, Tim Hồng moves up and a heart floats; then a
 * card turns over as Thử thách and goes to the one on the right.
 *
 * `active` false (a dialog covers the screen, or another screen is in front) stops everything,
 * the figures' sway and blinks too, and holds their entrance until the screen shows. Reduced
 * motion holds the moment when Sự thật shows. Only transform and opacity move; the words on the
 * cards are 12 points or more. The stage is decoration (the words beside it say what the game
 * is), so screen readers skip it.
 */
import React, { useId, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Heart, Sparkles } from 'lucide-react-native';
import type { OutfitConfig } from '@/shared/types';
import { OutfitFigure } from '@/components/OutfitFigure';
import { Face, FILL, Meter, MiniBack } from '@/components/rules/RuleArt';
import { Moving, useLoop, useTrack, type Track } from '@/components/welcome/WelcomeArt';
import { createOutfitState } from '@/shared/utils/wardrobe';

/** The loop, and the moment shown still with reduced motion (as intro.css: --loop, --still). */
const LOOP_MS = 9000;
const STILL_AT = 0.24;
/** The stage is this much wider than tall (the web: index.css, .intro-screen). */
export const STAGE_RATIO = 1.32;

/** A soft oval light: `stops` are [offset, colour, opacity] from the middle out. */
const Light: React.FC<{ width: number; height: number; stops: readonly (readonly [number, string, number])[] }> = ({
  width, height, stops,
}) => {
  const id = `intro-light-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
          {stops.map(([offset, color, opacity]) => <Stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />)}
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width={width} height={height} fill={`url(#${id})`} />
    </Svg>
  );
};

const WARM_LIGHT = [[0, '#fbbf24', 0.2], [0.52, '#f43f5e', 0.12], [1, '#f43f5e', 0]] as const;
const FLOOR_LIGHT = [[0, '#fde68a', 0.24], [0.6, '#fb7185', 0.1], [1, '#fb7185', 0]] as const;

/** The keyframes of every moving part, as in intro.css (distances follow the size of the stage). */
const makeTracks = (card: { width: number; height: number }, figureHeight: number) => {
  const { width: cw, height: ch } = card;
  const lift = -0.88 * ch;
  const flyCard = (side: -1 | 1, at: readonly number[]): Track => ({
    at,
    opacity: [0, 0, 1, 1, 1, 1, 0, 0],
    x: [0, 0, 0, 0, 0, side * 1.9 * cw, side * 2 * cw, side * 2 * cw],
    y: [0, 0, 0, lift, lift, -0.38 * ch, -0.34 * ch, -0.34 * ch],
    scale: [1, 1, 1, 1.16, 1.16, 0.66, 0.58, 0.58],
  });
  const hop = (from: number): Track => ({ at: [0, from, from + 0.04, from + 0.1, 1], y: [0, 0, -0.05 * figureHeight, 0, 0] });
  const spark = (from: number, turn: 1 | -1): Track => ({
    at: [0, from, from + 0.04, from + 0.12, 1],
    opacity: [0, 0, 1, 0, 0],
    scale: [0.3, 0.3, 1.1, 0.6, 0.6],
    rotate: [0, 0, 20 * turn, 45 * turn, 45 * turn],
  });
  const heart = (from: number, end: number, size: number): Track => ({
    at: [0, from, from + 0.04, end, 1],
    opacity: [0, 0, 1, 0, 0],
    y: [0, 0, -0.2 * size, -1.6 * size, -1.6 * size],
    scale: [0.5, 0.5, 1.1, 0.9, 0.9],
  });
  const drift = (x: number, y: number, rotate: readonly [number, number], scale: number, opacity: number): Track => ({
    at: [0, 0.5, 1],
    opacity: [opacity, opacity, opacity],
    x: [0, x * cw, 0],
    y: [0, y * ch, 0],
    rotate: [rotate[0], rotate[1], rotate[0]],
    scale: [scale, scale, scale],
  });
  return {
    hops: [hop(0.4), hop(0.86)],
    cards: [flyCard(-1, [0, 0.04, 0.06, 0.13, 0.33, 0.41, 0.45, 1]), flyCard(1, [0, 0.5, 0.52, 0.59, 0.79, 0.87, 0.91, 1])],
    /** A turn drawn flat: the back narrows to nothing, then the face opens. */
    backs: [{ at: [0, 0.14, 0.175, 1], scaleX: [1, 1, 0, 0] }, { at: [0, 0.6, 0.635, 1], scaleX: [1, 1, 0, 0] }],
    faces: [{ at: [0, 0.175, 0.21, 1], scaleX: [0, 0, 1, 1] }, { at: [0, 0.635, 0.67, 1], scaleX: [0, 0, 1, 1] }],
    sparks: [spark(0.17, 1), spark(0.63, -1)],
    fill: { at: [0, 0.42, 0.48, 0.88, 0.93, 0.95, 1], scaleX: [0.28, 0.28, 0.5, 0.5, 0.72, 0.72, 0.28] },
    hearts: [heart(0.41, 0.57, 18), heart(0.87, 0.99, 18)],
    middleHeart: {
      at: [0, 0.45, 0.49, 0.62, 1],
      opacity: [0, 0, 0.9, 0, 0],
      y: [0, 0, -6, -38, -38],
      scale: [0.6, 0.6, 1, 0.8, 0.8],
    },
    light: { at: [0, 0.45, 1], opacity: [0.85, 1, 0.85], scale: [1, 1.04, 1] },
    /** The faint cards behind; on the web they drift on loops of their own, here on the stage's. */
    drifts: [drift(0.08, 0.1, [-14, -7], 0.7, 0.18), drift(-0.1, 0.08, [12, 5], 0.62, 0.18), drift(0.06, 0.06, [-4, 4], 0.55, 0.12)],
  } satisfies Record<string, Track | readonly Track[]>;
};

export const IntroStage: React.FC<{
  width: number;
  height: number;
  outfits: readonly [OutfitConfig, OutfitConfig];
  active: boolean;
}> = ({ width: W, height: H, outfits, active }) => {
  const still = Boolean(useReducedMotion());
  const p = useLoop(LOOP_MS, active && !still, still ? STILL_AT : null);
  // The two come in the first time the screen shows, not while the welcome covers it.
  const [shown, setShown] = useState(active || still);
  if (!shown && active) setShown(true);

  const figure = useMemo(() => {
    const width = Math.round(H * 0.39);
    return { width, height: Math.round((width * 420) / 220) };
  }, [H]);
  const card = useMemo(() => {
    const height = Math.round(H * 0.29);
    return { width: Math.round(height * 0.71), height };
  }, [H]);
  const tracks = useMemo(() => makeTracks(card, figure.height), [card, figure.height]);
  const states = useMemo(() => [createOutfitState(outfits[0], 0), createOutfitState(outfits[1], 1)] as const, [outfits]);
  const fill = useTrack(p, tracks.fill);

  const side = W * 0.09;
  const deck = { left: (W - card.width) / 2, top: H * 0.8 - card.height, width: card.width, height: card.height };
  // Just over the head of the one who got the card (the head's top is at about 95% of a figure).
  const heartTop = H * 0.97 - figure.height * 0.955 - 22;
  const sparkTop = H - (H * 0.2 + card.height * 1.75) - 18;
  const figuresStill = still || !active;

  return (
    <View
      style={[styles.stage, { width: W, height: H }]}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      testID="intro-stage"
    >
      <Moving p={p} track={tracks.light} style={[styles.absolute, { left: 0, top: -H * 0.12 }]}>
        <Light width={W} height={H * 1.12} stops={WARM_LIGHT} />
      </Moving>
      <View style={[styles.absolute, { left: W * 0.02, bottom: 0 }]}>
        <Light width={W * 0.96} height={H * 0.18} stops={FLOOR_LIGHT} />
      </View>

      <Moving p={p} track={tracks.drifts[0]} style={[styles.absolute, { left: 0, top: -H * 0.08 }]}>
        <MiniBack width={card.width} height={card.height} />
      </Moving>
      <Moving p={p} track={tracks.drifts[1]} style={[styles.absolute, { right: 0, top: -H * 0.04 }]}>
        <MiniBack kind="position" width={card.width} height={card.height} />
      </Moving>
      <Moving p={p} track={tracks.drifts[2]} style={[styles.absolute, { left: deck.left, top: -H * 0.16 }]}>
        <MiniBack width={card.width} height={card.height} />
      </Moving>

      {shown && ([0, 1] as const).map((who) => (
        <Animated.View
          key={who}
          entering={still ? undefined : FadeInDown.duration(700).delay(100 + who * 150)}
          style={[styles.absolute, who === 0 ? { left: side } : { right: side }, { bottom: H * 0.03 }]}
        >
          <Moving p={p} track={tracks.hops[who]}>
            <OutfitFigure
              outfit={outfits[who]}
              state={states[who]}
              mood={0.4}
              width={figure.width}
              height={figure.height}
              still={figuresStill}
            />
          </Moving>
        </Animated.View>
      ))}

      <View style={[styles.absolute, deck, styles.deckUnder]}><MiniBack width={card.width} height={card.height} /></View>
      <View style={[styles.absolute, deck]}><MiniBack width={card.width} height={card.height} /></View>
      {(['truth', 'dare'] as const).map((kind, index) => (
        <Moving key={kind} p={p} track={tracks.cards[index]} style={[styles.absolute, deck]}>
          <Moving p={p} track={tracks.backs[index]} style={FILL}><MiniBack width={card.width} height={card.height} /></Moving>
          <Moving p={p} track={tracks.faces[index]} style={FILL}><Face kind={kind} /></Moving>
        </Moving>
      ))}

      <Moving p={p} track={tracks.sparks[0]} style={[styles.absolute, { left: W / 2 + card.width * 0.45, top: sparkTop }]}>
        <Sparkles size={18} color="#fde68a" />
      </Moving>
      <Moving p={p} track={tracks.sparks[1]} style={[styles.absolute, { right: W / 2 + card.width * 0.45, top: sparkTop }]}>
        <Sparkles size={18} color="#fde68a" />
      </Moving>

      <Meter left={W * 0.32} right={W * 0.32} top={H * 0.96 - 15} fillStyle={fill} />
      <Moving p={p} track={tracks.hearts[0]} style={[styles.absolute, { left: side + figure.width * 0.5 - 9, top: heartTop }]}>
        <Heart size={18} color="#fb7185" fill="#fb7185" />
      </Moving>
      <Moving p={p} track={tracks.hearts[1]} style={[styles.absolute, { right: side + figure.width * 0.5 - 9, top: heartTop }]}>
        <Heart size={18} color="#fb7185" fill="#fb7185" />
      </Moving>
      <Moving p={p} track={tracks.middleHeart} style={[styles.absolute, { left: W / 2 - 8, top: H * 0.89 - 16 }]}>
        <Heart size={16} color="#fb7185" fill="#fb7185" />
      </Moving>
    </View>
  );
};

const styles = StyleSheet.create({
  stage: { pointerEvents: 'none' },
  absolute: { position: 'absolute' },
  deckUnder: { opacity: 0.75, transform: [{ translateX: 4 }, { translateY: 4 }, { rotate: '6deg' }] },
});
