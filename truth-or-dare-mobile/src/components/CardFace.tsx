import React, { useRef, useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { Image } from 'expo-image';
import { ChevronDown } from 'lucide-react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import type { CardItem } from '@/shared/types';
import {
  CARD_WAVES,
  CARD_WAVE_STYLE,
  POSITION_GLYPHS,
  TRUTH_INNER_LINE,
  TYPE_MARKS,
  TYPE_MARK_OPACITY,
  type GlyphStroke,
} from '@/shared/data/cardMarks';
import { autoAssignIcon, getCardArtSource, getCardIcon } from '@/shared/components/CardIcons';
import {
  CARD_EMBLEM_SHARE,
  CARD_ICON_SHARE,
  MIN_CARD_TEXT_PX,
  getCardTextSize,
  pickCardArt,
  placeCardArt,
  scaleCardPx,
} from '@/shared/utils/cardFace';
import { FONTS } from '@/theme';
import { getCardIconColor } from './game/CardIcon';

/*
 * The two parts every card face shares, as on the web (components/CardFace.tsx, utils/cardFace.ts):
 * the picture box and the words. Sizes are given for a card 480 high and follow the card's height;
 * no text is under 12.
 */

const isArt = (name: string) => getCardArtSource(name) !== undefined;
const isIcon = (name: string) => Boolean(getCardIcon(name));

/**
 * A picture box of a given size. A picture is drawn by its visible part (its transparent margins
 * measured beforehand, data/cardArtBoxes.ts), so every drawing fills the box the same way; a line
 * icon takes 75% of its height; a Position card without a picture shows the gold ✦ at 55%.
 */
export const CardArt: React.FC<{ card: CardItem; width: number; height: number; color?: string; animate?: boolean }> = ({
  card,
  width,
  height,
  color,
  animate = false,
}) => {
  const art = pickCardArt(card, autoAssignIcon, isArt, isIcon);
  let drawing: React.ReactNode = null;
  if (art.kind === 'image' || art.kind === 'art') {
    const source = art.kind === 'image' ? { uri: card.customImage } : getCardArtSource(art.name);
    if (art.box) {
      const place = placeCardArt(art.box, width, height);
      drawing = (
        <Image
          source={source}
          contentFit="contain"
          accessible={false}
          style={{ position: 'absolute', left: place.left, top: place.top, width: place.width, height: place.height }}
        />
      );
    } else {
      // Not measured yet (a picture added after the boxes were built): the whole file, with a little air.
      const inset = Math.round(Math.min(width, height) * 0.03);
      drawing = <Image source={source} contentFit="contain" accessible={false} style={[StyleSheet.absoluteFill, { margin: inset }]} />;
    }
  } else if (art.kind === 'icon') {
    // A looked-up icon component, drawn without declaring a component during render.
    const icon = getCardIcon(art.name);
    drawing = icon ? React.createElement(icon, { size: Math.round(height * CARD_ICON_SHARE), color: color ?? getCardIconColor(card) }) : null;
  } else if (art.glyph) {
    // The line glyph of the card's family (shared/data/cardMarks.ts), as on the web.
    // The glyphs keep a margin inside their 64 box: drawn larger than a line icon to look as big (as on the web).
    // The app's picture boxes are smaller, so the drawing is framed close (GLYPH_CROP): it fills
    // more of the same box.
    const size = Math.round(Math.min(height * 0.88, width * 0.9));
    const glyph = (
      <GlyphSvg strokes={POSITION_GLYPHS[art.glyph]} size={size} color={color ?? getCardIconColor(card)} viewBox={GLYPH_CROP} />
    );
    drawing = animate ? <Animated.View entering={ZoomIn.duration(520)}>{glyph}</Animated.View> : glyph;
  } else {
    const size = Math.round(height * CARD_EMBLEM_SHARE);
    drawing = <Text style={[styles.emblem, { fontSize: size, lineHeight: Math.round(size * 1.2) }]}>✦</Text>;
  }
  return (
    <View
      testID={`card-art-${art.kind}`}
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[styles.art, { width, height }]}
    >
      {drawing}
    </View>
  );
};

/** The middle of the 64 × 64 box that holds every family glyph with its line width (the farthest, touch, ends 29.1 from the middle with its round line end). */
const GLYPH_CROP = '2.5 2.5 59 59';

/** A line glyph of shared/data/cardMarks.ts, drawn in its 64 × 64 box (or `viewBox`) at `size`. */
const GlyphSvg: React.FC<{ strokes: readonly GlyphStroke[]; size: number; color: string; strokeWidth?: number; viewBox?: string }> = ({
  strokes,
  size,
  color,
  strokeWidth = 2.2,
  viewBox = '0 0 64 64',
}) => (
  <Svg width={size} height={size} viewBox={viewBox}>
    {strokes.map((stroke, index) => (
      <Path
        key={index}
        d={stroke.d}
        fill={stroke.fill ? color : 'none'}
        stroke={stroke.fill ? 'none' : color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={stroke.opacity ?? 1}
      />
    ))}
  </Svg>
);

/**
 * Behind a Truth or a Dare, as on the web (CardFace.CardTypeMark): a faint speech bubble or flame
 * low on the card, and a blue line inside the edge of a Truth; the wave lines of the Intimate and
 * Passionate levels. Inside the card face, which clips them. Not on Position cards.
 */
export const CardTypeMark: React.FC<{ card: CardItem; width: number; height: number }> = ({ card, width, height }) => {
  const markSize = Math.round(width * 0.58);
  const waves = card.level === 'intimate' || card.level === 'passionate' ? CARD_WAVE_STYLE[card.level] : null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessible={false} importantForAccessibility="no-hide-descendants">
      {waves && (
        <Svg width={400} height={400} viewBox="0 0 400 400" style={styles.waves}>
          {CARD_WAVES.map((d, index) => (
            <Path key={index} d={d} fill="none" stroke={`rgba(${waves.color}, ${waves.opacity[index]})`} strokeWidth={2} />
          ))}
        </Svg>
      )}
      {card.type === 'truth' && <View style={styles.truthLine} />}
      <View
        style={{
          position: 'absolute',
          right: -Math.round(width * 0.06),
          bottom: -Math.round(height * 0.04),
          opacity: TYPE_MARK_OPACITY,
          transform: [{ rotate: '-12deg' }],
        }}
      >
        <GlyphSvg strokes={TYPE_MARKS[card.type]} size={markSize} color={getCardIconColor(card)} strokeWidth={2.4} />
      </View>
    </View>
  );
};

/**
 * The picture box of a card face: it takes the room the words leave (utils/cardFace.ts,
 * getCardArtRange), between `minHeight` and `maxHeight`, and draws the picture for the size it
 * gets. Place it in a column before the words; with their `marginBottom: 'auto'` the picture and
 * the words stay together in the middle once the box is at its largest.
 */
export const FlexCardArt: React.FC<{ card: CardItem; width: number; minHeight: number; maxHeight: number; color?: string; animate?: boolean }> = ({
  card,
  width,
  minHeight,
  maxHeight,
  color,
  animate,
}) => {
  const [height, setHeight] = useState(0);
  return (
    <View
      onLayout={(event) => setHeight(Math.round(event.nativeEvent.layout.height))}
      style={[styles.flexArt, { width, minHeight, maxHeight }]}
    >
      {height > 0 ? <CardArt card={card} width={width} height={height} color={color} animate={animate} /> : null}
    </View>
  );
};

/** Smallest text size, as a share of the size of the card's text step (12 stays the floor). */
export const MIN_TEXT_SHRINK = 0.7;

/**
 * Content and hint at the card's text step, for a card `cardHeight` high. `shrink` (down to
 * MIN_TEXT_SHRINK) makes words that need more room than the card has a little smaller.
 */
export const getCardWordSizes = (card: CardItem, cardHeight: number, shrink = 1) => {
  const size = getCardTextSize(card);
  const text = scaleCardPx(size.textPx * shrink, cardHeight, MIN_CARD_TEXT_PX);
  const hint = scaleCardPx(size.hintPx * shrink, cardHeight, MIN_CARD_TEXT_PX);
  return { step: size.step, text, hint, lineHeight: size.lineHeight };
};

/**
 * The card's words, right under the picture box: they take the room they need and the picture box
 * the rest. `clampTo` (the Collection grid) is the most room they may take: they then keep to it
 * and end with "…", and the hint shows only on short cards. Elsewhere words that do not fit next
 * to the smallest picture box make the card body scroll.
 */
export const CardWords: React.FC<{ card: CardItem; cardHeight: number; clampTo?: number; shrink?: number }> = ({
  card,
  cardHeight,
  clampTo,
  shrink = 1,
}) => {
  const clamp = clampTo !== undefined;
  const sizes = getCardWordSizes(card, cardHeight, shrink);
  const lineHeight = Math.round(sizes.text * sizes.lineHeight);
  const hintLineHeight = Math.round(sizes.hint * 1.4);
  const paddingTop = scaleCardPx(10, cardHeight, 4);
  const hintGap = scaleCardPx(8, cardHeight, 4);
  const showHint = Boolean(card.hint) && (!clamp || sizes.step === 'short');
  const hintLines = showHint && clamp ? 2 : 0;
  // Whole lines only: the room left once the gap above and the hint have theirs.
  const hintRoom = hintLines ? hintGap + hintLines * hintLineHeight : 0;
  const lines = clamp && clampTo > 0 ? Math.max(1, Math.floor((clampTo - paddingTop - hintRoom) / lineHeight)) : undefined;
  return (
    <View
      testID={`card-words-${sizes.step}`}
      style={[styles.words, { paddingTop }, clamp && { maxHeight: Math.max(0, clampTo), overflow: 'hidden' }]}
    >
      <Text numberOfLines={lines} style={[styles.content, { fontSize: sizes.text, lineHeight }]}>{card.content}</Text>
      {showHint ? (
        <Text
          numberOfLines={clamp ? hintLines : undefined}
          style={[styles.hint, { fontSize: sizes.hint, lineHeight: hintLineHeight, marginTop: hintGap }]}
        >
          Gợi ý: {card.hint}
        </Text>
      ) : null}
    </View>
  );
};

/**
 * Keeps a card's words inside its fixed frame, as the web's useCardContentFit does: words that
 * need more room than the card body has get a little smaller (down to MIN_TEXT_SHRINK, never under
 * 12); words that still do not fit scroll, and `hasMoreBelow` then shows the arrow (CardMore).
 * Spread `scrollProps` on the card body's ScrollView. `fitKey` changes whenever the content does
 * (card, reveal, notes, card height). The picture box gives way first (FlexCardArt, down to its
 * floor); the words shrink only when it is at its floor.
 */
export const useCardWordsFit = (fitKey: string, enabled = true) => {
  const [fit, setFit] = useState({ key: '', shrink: 1 });
  const shrink = fit.key === fitKey ? fit.shrink : 1;
  // The layout events of one frame can arrive together, so the sizes are kept as they come.
  const measured = useRef({ view: 0, content: 0 });
  const [box, setBox] = useState({ view: 0, content: 0, offset: 0 });
  const refit = () => {
    const { view, content } = measured.current;
    if (!enabled || view <= 0 || content <= view + 1 || shrink <= MIN_TEXT_SHRINK) return;
    const next = Math.max(MIN_TEXT_SHRINK, shrink * Math.max(0.86, Math.sqrt(view / content)) * 0.99);
    if (next < shrink) setFit({ key: fitKey, shrink: next });
  };
  const scrollProps = {
    scrollEventThrottle: 32,
    onLayout: (event: LayoutChangeEvent) => {
      const view = event.nativeEvent.layout.height;
      measured.current.view = view;
      setBox((current) => ({ ...current, view }));
      refit();
    },
    onContentSizeChange: (_width: number, content: number) => {
      measured.current.content = content;
      setBox((current) => ({ ...current, content }));
      refit();
    },
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offset = event.nativeEvent.contentOffset.y;
      setBox((current) => ({ ...current, offset }));
    },
  };
  const hasMoreBelow = enabled && box.view > 0 && box.content - box.offset - box.view > 4;
  return { shrink, scrollProps, hasMoreBelow };
};

/** More words below: a small arrow at the bottom of the card body. */
export const CardMore: React.FC = () => (
  <View testID="card-more" pointerEvents="none" style={styles.more}>
    <ChevronDown size={16} color="#fde68a" />
  </View>
);

const styles = StyleSheet.create({
  art: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', alignSelf: 'center' },
  more: {
    position: 'absolute',
    bottom: 0,
    alignSelf: 'center',
    width: 28,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    backgroundColor: 'rgba(10,10,10,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(253,230,138,0.35)',
  },
  waves: { position: 'absolute', left: 0, top: 0 },
  truthLine: {
    position: 'absolute',
    top: 6,
    left: 6,
    right: 6,
    bottom: 6,
    borderWidth: 1,
    borderColor: TRUTH_INNER_LINE,
    borderRadius: 11,
  },
  emblem: {
    color: '#e2c275',
    fontFamily: FONTS.bodyBold,
    textAlign: 'center',
    textShadowColor: 'rgba(226,194,117,0.45)',
    textShadowRadius: 14,
  },
  // Natural height, right under the picture; the auto margin pairs with the picture box's.
  words: { width: '100%', flexGrow: 0, flexShrink: 0, alignItems: 'center', marginBottom: 'auto' },
  // Grows into the room the words leave, between its floor and its ceiling.
  flexArt: { flexGrow: 1, flexShrink: 1, flexBasis: 0, alignSelf: 'center', marginTop: 'auto' },
  content: { fontFamily: FONTS.bodyMedium, color: '#fff', textAlign: 'center' },
  hint: { fontFamily: FONTS.bodyRegular, fontStyle: 'italic', color: 'rgba(254,205,211,0.95)', textAlign: 'center' },
});
