import React, { useRef, useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { Image } from 'expo-image';
import { ChevronDown } from 'lucide-react-native';
import type { CardItem } from '@/shared/types';
import { autoAssignIcon, getCardArtSource, getCardIcon } from '@/shared/components/CardIcons';
import {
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
 * The picture box: the same size on every card of a size. A picture is drawn by its visible part
 * (its transparent margins measured beforehand, data/cardArtBoxes.ts), so every drawing fills the
 * box the same way; a line icon takes 58% of its height; a Position card without a picture shows
 * the gold ✦.
 */
export const CardArt: React.FC<{ card: CardItem; width: number; height: number; color?: string }> = ({ card, width, height, color }) => {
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
  } else {
    const size = Math.round(height * 0.42);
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
 * The card's words, under the picture box: they take the rest of the card and stay centred in
 * it. `clamp` (the Collection grid) keeps them to the room they have and ends with "…"; the hint
 * then shows only on short cards. Elsewhere words that do not fit make the card body scroll.
 */
export const CardWords: React.FC<{ card: CardItem; cardHeight: number; clamp?: boolean; shrink?: number }> = ({
  card,
  cardHeight,
  clamp = false,
  shrink = 1,
}) => {
  const sizes = getCardWordSizes(card, cardHeight, shrink);
  const lineHeight = Math.round(sizes.text * sizes.lineHeight);
  const hintLineHeight = Math.round(sizes.hint * 1.4);
  const paddingTop = scaleCardPx(10, cardHeight, 4);
  const hintGap = scaleCardPx(8, cardHeight, 4);
  const [room, setRoom] = useState(0);
  const onLayout = clamp ? (event: LayoutChangeEvent) => setRoom(event.nativeEvent.layout.height) : undefined;
  const showHint = Boolean(card.hint) && (!clamp || sizes.step === 'short');
  const hintLines = showHint && clamp ? 2 : 0;
  // Whole lines only: the room left once the gap above and the hint have theirs.
  const hintRoom = hintLines ? hintGap + hintLines * hintLineHeight : 0;
  const lines = clamp && room > 0 ? Math.max(1, Math.floor((room - paddingTop - hintRoom) / lineHeight)) : undefined;
  return (
    <View
      testID={`card-words-${sizes.step}`}
      onLayout={onLayout}
      style={[clamp ? styles.wordsClamped : styles.words, { paddingTop }]}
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
 * (card, reveal, notes, card height). The picture box never changes size.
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
  emblem: {
    color: '#e2c275',
    fontFamily: FONTS.bodyBold,
    textAlign: 'center',
    textShadowColor: 'rgba(226,194,117,0.45)',
    textShadowRadius: 14,
  },
  words: { width: '100%', flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  wordsClamped: { width: '100%', flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  content: { fontFamily: FONTS.bodyMedium, color: '#fff', textAlign: 'center' },
  hint: { fontFamily: FONTS.bodyRegular, fontStyle: 'italic', color: 'rgba(254,205,211,0.95)', textAlign: 'center' },
});
