/**
 * GameCard: a card of the Collection, in its grid or its detail view. It is the card face of the
 * table (components/CardFace.tsx, utils/cardFace.ts) drawn at another size, as on the web
 * (components/GameCard.tsx): the 11:15 frame, the words in four sizes by their length and never
 * under 12, the picture box taking the room they leave, then stars, who plays it and the countdown.
 *
 * In the grid long words end with "…" and the picture keeps a larger floor; the detail view uses
 * the table's floor and ceiling for its height and its words scroll.
 */
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Heart } from 'lucide-react-native';
import type { CardItem } from '@/shared/types';
import { LEVEL_INFO } from '@/shared/data/cards';
import { getCardArtRange } from '@/shared/utils/cardFace';
import {
  deriveDifficultyStars,
  derivePositionDifficultyStars,
  getCardDeck,
  getCardTurnAudience,
} from '@/shared/utils/progression';
import { COLORS, FONTS } from '@/theme';
import { CardMore, CardTypeMark, CardWords, FlexCardArt, useCardWordsFit } from './CardFace';

/** Height of a card for its width: the 11:15 frame of every card. */
export const getCardHeightForWidth = (width: number) => Math.round((width * 15) / 11);
/** Width of a card for its height. */
export const getCardWidthForHeight = (height: number) => Math.round((height * 11) / 15);

interface GameCardProps {
  card: CardItem;
  /** The card's width; its height follows the 11:15 frame. */
  width: number;
  /** grid: a cell of the Collection, long words end with "…"; detail: they scroll. */
  variant?: 'grid' | 'detail';
  showContent?: boolean;
  isFavorited?: boolean;
  onToggleFavorite?: (cardId: string) => void;
  onPress?: () => void;
}

const CORNER_SYMBOLS = ['♠', '♥', '♦', '♣'];

const CARD_BACKGROUNDS: Record<string, string> = {
  gentle: '#0d0407',
  intimate: '#1e1045',
  passionate: '#2a1d08',
  position: '#070b18',
  'position-rare': '#120717',
};

const BORDER_COLORS: Record<string, string> = {
  gentle: '#FF6B9D',
  intimate: '#60a5fa',
  passionate: '#D4AF37',
  position: '#e2c275',
  'position-rare': '#f4e8ff',
};

const GameCardInner: React.FC<GameCardProps> = ({
  card,
  width,
  variant = 'grid',
  showContent = true,
  isFavorited = false,
  onToggleFavorite,
  onPress,
}) => {
  const grid = variant === 'grid';
  const height = getCardHeightForWidth(width);
  /** A length given for the 480-high card, on this card. */
  const unit = (px: number, min = 0) => Math.max(min, (px * height) / 480);
  const small = unit(12, 12);

  const levelInfo = LEVEL_INFO[card.level];
  const isPosition = getCardDeck(card) === 'position';
  const isRarePosition = isPosition && card.position?.rarity === 'mythic';
  const levelKey = isRarePosition ? 'position-rare' : isPosition ? 'position' : card.level;
  const isIntimateOrPassionate = !isPosition && (card.level === 'intimate' || card.level === 'passionate');
  const turnAudience = getCardTurnAudience(card);
  const audienceLabel = isPosition
    ? ({ male: 'Nam thực hiện', female: 'Nữ thực hiện', both: 'Cả hai' } as const)[turnAudience]
    : ({ male: 'Nam', female: 'Nữ', both: 'Cả hai' } as const)[turnAudience];
  const familyLabel = card.position
    ? card.position.family === 'other'
      ? (card.position.customLabel?.trim() || 'Tư thế khác')
      : ({ oral: 'Oral', blowjob: 'Blow', handjob: 'Hand', have_sex: 'Have Sex' } as const)[card.position.family]
    : null;
  const stars = isPosition ? derivePositionDifficultyStars(card) : deriveDifficultyStars(card);

  // Narrow cards keep the chips on one row, then the mood as its icon alone (the web's
  // @container rules at 18.5rem and 15.5rem); its name is still read out.
  const compactChips = width < 296;
  const levelIconOnly = width < 248;

  const borderWidth = 2;
  const padX = unit(22);
  const artWidth = Math.max(0, width - padX * 2 - borderWidth * 2);
  const artRange = getCardArtRange(height, grid ? 'grid' : 'card');
  const artMin = Math.round(height * artRange.min);
  const artMax = Math.round(height * artRange.max);

  const { shrink, scrollProps, hasMoreBelow } = useCardWordsFit(`${card.id}|${showContent}|${Math.round(height)}`, !grid);
  // Grid: the words may take what is left above the picture box's floor, then end with "…".
  const [mainHeight, setMainHeight] = useState(0);

  const art = <FlexCardArt card={card} width={artWidth} minHeight={artMin} maxHeight={artMax} />;
  // Chips of a set height, so the heart (a button of its own, beside the card's button, never
  // inside it) can sit exactly where the chips row puts it.
  const chipLine = Math.round(small * 1.3);
  const chipHeight = chipLine + 6;
  const chip = (extra: object) => [styles.chip, compactChips && styles.chipCompact, { fontSize: small, lineHeight: chipLine }, extra];
  const [pressed, setPressed] = useState(false);

  const face = (
    <View
      style={[
        styles.card,
        {
          width,
          height,
          borderWidth,
          backgroundColor: CARD_BACKGROUNDS[levelKey] ?? CARD_BACKGROUNDS.gentle,
          borderColor: BORDER_COLORS[levelKey] ?? BORDER_COLORS.gentle,
        },
      ]}
    >
      {!isPosition && <CardTypeMark card={card} width={width} height={height} />}
      {isIntimateOrPassionate && (
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
          <Text style={[styles.cornerDeco, { top: 6, left: 8 }]}>{CORNER_SYMBOLS[0]} {CORNER_SYMBOLS[1]}</Text>
          <Text style={[styles.cornerDeco, { top: 6, right: 8 }]}>{CORNER_SYMBOLS[2]} {CORNER_SYMBOLS[3]}</Text>
          <Text style={[styles.cornerDeco, { bottom: 6, left: 8 }]}>{CORNER_SYMBOLS[1]} {CORNER_SYMBOLS[0]}</Text>
          <Text style={[styles.cornerDeco, { bottom: 6, right: 8 }]}>{CORNER_SYMBOLS[3]} {CORNER_SYMBOLS[2]}</Text>
        </View>
      )}

      <View style={[styles.body, { paddingTop: unit(20), paddingHorizontal: padX, paddingBottom: unit(18) }]}>
        <View style={[styles.top, { paddingBottom: unit(10) }]}>
          <View style={[styles.chips, compactChips && styles.chipsCompact]}>
            {isPosition ? (
              <Text numberOfLines={1} style={[chip(styles.familyChip), compactChips && styles.chipShrink]}>✦ {familyLabel}</Text>
            ) : (
              <>
                <Text numberOfLines={1} style={[chip(card.type === 'truth' ? styles.truthChip : styles.dareChip), compactChips && styles.chipShrink]}>
                  {card.type === 'truth' ? 'Sự thật' : 'Thử thách'}
                </Text>
                <Text
                  accessibilityLabel={levelInfo.name}
                  style={chip({ color: levelInfo.color, borderColor: `${levelInfo.color}66`, backgroundColor: `${levelInfo.color}1a` })}
                >
                  {levelIconOnly ? levelInfo.icon : `${levelInfo.icon} ${levelInfo.name}`}
                </Text>
              </>
            )}
          </View>
          {onToggleFavorite && <View style={styles.favoriteRoom} />}
        </View>

        {grid ? (
          <View
            onLayout={(event) => setMainHeight(Math.round(event.nativeEvent.layout.height))}
            style={[styles.main, { paddingTop: unit(10) }]}
          >
            {art}
            {showContent && mainHeight > 0 && (
              <CardWords card={card} cardHeight={height} clampTo={Math.max(0, mainHeight - unit(10) - artMin)} />
            )}
          </View>
        ) : (
          <View style={styles.scrollArea}>
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={[styles.scrollContent, { paddingTop: unit(10) }]}
              showsVerticalScrollIndicator
              persistentScrollbar
              indicatorStyle="white"
              {...scrollProps}
            >
              {art}
              {showContent && <CardWords card={card} cardHeight={height} shrink={shrink} />}
            </ScrollView>
            {hasMoreBelow && <CardMore />}
          </View>
        )}

        <View style={[styles.meta, { paddingTop: unit(8) }]}>
          <Text style={[styles.metaChip, styles.stars, { fontSize: small }]}>{stars}★</Text>
          <Text style={[styles.metaChip, { fontSize: small }]}>{audienceLabel}</Text>
          {card.timerSeconds && showContent ? (
            <Text style={[styles.metaChip, styles.timer, { fontSize: small }]}>⏱ {card.timerSeconds}s</Text>
          ) : null}
        </View>
      </View>
    </View>
  );

  return (
    <View style={[{ width, height }, pressed && styles.pressed]}>
      {onPress ? (
        <Pressable
          testID={`collection-card-${card.id}`}
          accessibilityRole="button"
          accessibilityLabel={`Mở lá bài: ${card.content}`}
          onPress={onPress}
          onPressIn={() => setPressed(true)}
          onPressOut={() => setPressed(false)}
        >
          {face}
        </Pressable>
      ) : face}
      {onToggleFavorite && (
        <Pressable
          testID="collection-favorite"
          accessibilityRole="button"
          aria-selected={isFavorited}
          accessibilityLabel={isFavorited ? 'Bỏ khỏi yêu thích' : 'Thêm vào yêu thích'}
          onPress={() => onToggleFavorite(card.id)}
          hitSlop={8}
          // The middle of the chips row, at the right edge of the card's inner box.
          style={[styles.favorite, { top: borderWidth + unit(20) + chipHeight / 2 - 16, right: borderWidth + padX - 8 }]}
        >
          <Heart size={16} color={isFavorited ? COLORS.rose : COLORS.neutral300} fill={isFavorited ? COLORS.rose : 'transparent'} />
        </Pressable>
      )}
    </View>
  );
};

export const GameCard = React.memo(GameCardInner);
GameCard.displayName = 'GameCard';

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  body: {
    flex: 1,
    zIndex: 3,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.12)',
  },
  chips: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 4,
  },
  chipsCompact: { flexWrap: 'nowrap', gap: 3 },
  chip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 9999,
    borderWidth: 1,
    overflow: 'hidden',
    fontFamily: FONTS.bodySemiBold,
  },
  chipCompact: { paddingHorizontal: 6, flexShrink: 0 },
  chipShrink: { flexShrink: 1 },
  truthChip: { color: '#93c5fd', borderColor: 'rgba(59, 130, 246, 0.4)', backgroundColor: 'rgba(23, 37, 84, 0.8)' },
  dareChip: { color: '#fda4af', borderColor: 'rgba(244, 63, 94, 0.4)', backgroundColor: 'rgba(76, 5, 25, 0.8)' },
  familyChip: {
    color: '#f7e7b0',
    borderColor: 'rgba(226, 194, 117, 0.45)',
    backgroundColor: 'rgba(226, 194, 117, 0.1)',
    fontFamily: FONTS.bodyBold,
  },
  favorite: {
    position: 'absolute',
    zIndex: 4,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  // Keeps the heart's place in the chips row (32 wide less the 8 it reaches past the edge).
  favoriteRoom: { width: 24, height: 20 },
  pressed: { transform: [{ scale: 0.97 }] },
  main: { flex: 1, minHeight: 0, alignItems: 'center', overflow: 'hidden' },
  scrollArea: { flex: 1, minHeight: 0 },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1, alignItems: 'center' },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  metaChip: {
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: 9999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: 'rgba(255, 255, 255, 0.035)',
    overflow: 'hidden',
    color: '#e5e5e5',
    fontFamily: FONTS.bodyRegular,
  },
  stars: {
    borderColor: 'rgba(252, 211, 77, 0.25)',
    backgroundColor: 'rgba(252, 211, 77, 0.08)',
    color: '#fde68a',
    fontFamily: FONTS.bodySemiBold,
  },
  timer: { borderColor: 'transparent', backgroundColor: 'transparent', color: '#fde68a' },
  cornerDeco: {
    position: 'absolute',
    fontSize: 10,
    color: 'rgba(180, 120, 255, 0.35)',
    zIndex: 3,
    fontFamily: FONTS.bodyRegular,
  },
});
