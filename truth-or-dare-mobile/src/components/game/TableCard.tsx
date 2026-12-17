import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Rect } from 'react-native-svg';
import { Crown, EyeOff, Heart, PenLine, Pause, Play, RotateCcw, Shirt, Sparkles, Timer as TimerIcon } from 'lucide-react-native';
import type { CardItem } from '@/shared/types';
import type { CardFeedbackKind } from '@/shared/utils/cardFeedback';
import { LEVEL_INFO } from '@/shared/data/cards';
import { getCardArtRange } from '@/shared/utils/cardFace';
import { TIMER_EXTENSIONS, getTimerPhase } from '@/shared/utils/cardTimer';
import { deriveDifficultyStars, derivePositionDifficultyStars, getCardDeck } from '@/shared/utils/progression';
import { DURATION } from '@/shared/utils/motionTokens';
import { COLORS, FONTS } from '@/theme';
import { CardBack } from './CardBack';
import { CardFeedbackMenu } from './CardFeedbackMenu';
import { CardMore, CardTypeMark, CardWords, FlexCardArt, useCardWordsFit } from '../CardFace';
import { REDUCED_FLIP_MS, flipBackStyle, flipFaceStyle } from './cardFlip';
import { formatSeconds, getPositionFamilyLabel, useSmallPrint } from './tableStyles';

/** Where the card goes when its turn is over. */
export type CardExit = 'to-left' | 'to-right' | 'skipped' | 'rerolled';

export interface TableCardTimer {
  seconds: number;
  /** The whole countdown with the time added on the way: a full ring. */
  total: number;
  started: boolean;
  running: boolean;
}

export interface TableCardProps {
  card: CardItem;
  flipped: boolean;
  quickFlip: boolean;
  /** Content stays hidden until the card is opened. */
  revealed: boolean;
  favorite: boolean;
  /** A card the couple wrote (Biến tấu): no heart, no "⋯", it is not in the catalog. */
  ownCard?: boolean;
  /** "Anh thực hiện", "Cả hai"… */
  turnLine: string;
  clothingNote: string | null;
  /** Biến tấu: "Bịt mắt · Em đọc to", or whose own card this is. */
  eventNote?: { kind: 'blindfold' | 'partner'; text: string } | null;
  /** Quà & bất ngờ: a surprise or a golden card (utils/surprises.ts), with the line saying what it gives. */
  bonus?: { kind: 'surprise' | 'golden'; text: string } | null;
  revealHint: string;
  timer: TableCardTimer | null;
  reduceMotion: boolean;
  /** What the couple said about this card ("Không hợp", "Có lỗi"), kept on the device. */
  feedback?: CardFeedbackKind | null;
  /** Shown once the card is open; omitted, there is no "⋯". */
  onFeedback?: (kind: CardFeedbackKind) => void;
  onToggleFavorite: () => void;
  onTimerControl: () => void;
  onTimerExtend: (seconds: number) => void;
  width: number;
  height: number;
  /** A copy of the card that just left the table: it plays its way out, then calls onLeft. */
  leaving?: CardExit;
  onLeft?: () => void;
}

/** The last seconds are counted out loud, in red. */

const FACES = {
  gentle: { bg: COLORS.cardGentle.mid, border: '#FF6B9D' },
  intimate: { bg: COLORS.cardIntimate.mid, border: '#a78bfa' },
  passionate: { bg: COLORS.cardPassionate.mid, border: COLORS.gold },
  position: { bg: COLORS.cardPosition.mid, border: COLORS.champagne },
  mythic: { bg: COLORS.cardPositionRare.mid, border: '#e8a48c' },
} as const;

/** The drawn card: turns over from the deck, shows its content, then flies off. */
/** A soft glow round the card that pulses with each of the last seconds. Steady when motion is reduced. */
const RingBeat: React.FC<{ second: number; urgent: boolean; width: number; height: number; inset: number; reduceMotion: boolean }> = ({
  second,
  urgent,
  width,
  height,
  inset,
  reduceMotion,
}) => {
  const beat = useSharedValue(reduceMotion ? 0.3 : 0);
  useEffect(() => {
    beat.set(reduceMotion
      ? 0.3
      : withSequence(withTiming(0.7, { duration: 40 }), withTiming(0, { duration: 860, easing: Easing.out(Easing.cubic) })));
  }, [second, reduceMotion, beat]);
  const style = useAnimatedStyle(() => ({ opacity: beat.get() }));
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width={width} height={height}>
        <Rect
          x={inset}
          y={inset}
          width={width - inset * 2}
          height={height - inset * 2}
          rx={14}
          fill="none"
          stroke={urgent ? '#fb7185' : '#ffd58a'}
          strokeWidth={10}
        />
      </Svg>
    </Animated.View>
  );
};

export const TableCard: React.FC<TableCardProps> = ({
  card,
  flipped,
  quickFlip,
  revealed,
  favorite,
  ownCard = false,
  turnLine,
  clothingNote,
  eventNote = null,
  bonus = null,
  revealHint,
  timer,
  reduceMotion,
  feedback = null,
  onFeedback,
  onToggleFavorite,
  onTimerControl,
  onTimerExtend,
  width,
  height,
  leaving,
  onLeft,
}) => {
  const isPosition = getCardDeck(card) === 'position';
  const isFinal = card.position?.family === 'have_sex';
  const isMythic = isPosition && card.position?.rarity === 'mythic';
  const level = LEVEL_INFO[card.level];
  const stars = isPosition ? derivePositionDifficultyStars(card) : deriveDifficultyStars(card);
  const face = FACES[isMythic ? 'mythic' : isPosition ? 'position' : card.level];
  /** A length drawn for the 480px-high web card, scaled to this card. */
  const unit = (px: number, min = 0) => Math.max(min, (px * height) / 480);
  const badgeSize = unit(12, 12);
  // Narrow cards keep the badges on one row (the web's @container rules at 18.5rem and 15.5rem):
  // tighter badges, then the mood as its icon alone (its name is still read out).
  const compactBadges = width < 296;
  const levelIconOnly = width < 248;
  // The picture box spans the inner width and takes the room the words leave (utils/cardFace.ts).
  const padding = unit(18, 10);
  const artWidth = Math.max(0, width - padding * 2 - 4);
  const artRange = getCardArtRange(height);

  // Words that need more room than the card has get a little smaller (never under 12), as on the
  // web (useCardContentFit); words that still do not fit scroll, with an arrow at the bottom.
  const fitKey = `${card.id}|${revealed}|${clothingNote ?? ''}|${eventNote?.text ?? ''}|${bonus?.kind ?? ''}|${Math.round(height)}`;
  const { shrink: textShrink, scrollProps, hasMoreBelow } = useCardWordsFit(fitKey, revealed);

  const timeUp = timer?.seconds === 0;
  const small = useSmallPrint();
  const showTimer = timer !== null && revealed && !isFinal;
  // The last ten seconds glow and beat; the last five turn red (cardTimer.getTimerPhase).
  const timerPhase = timer !== null && timer.started ? getTimerPhase(timer.seconds, timer.total) : 'calm';
  const urgent = timerPhase === 'urgent';
  const glowing = timerPhase === 'glow' || urgent;
  const grows = isFinal && flipped && !reduceMotion;

  // Turning over in 3D (cardFlip.ts); with reduced motion the sides cross-fade.
  const [appearsFaceUp] = useState(() => (flipped || reduceMotion) && !grows);
  const turn = useSharedValue(appearsFaceUp || grows ? 1 : 0);
  useEffect(() => {
    const target = flipped || reduceMotion ? 1 : 0;
    turn.set(reduceMotion
      ? withTiming(target, { duration: REDUCED_FLIP_MS })
      : withTiming(target, { duration: (quickFlip ? DURATION.quickFlip : DURATION.flip) * 1000, easing: Easing.inOut(Easing.cubic) }));
  }, [flipped, quickFlip, reduceMotion, turn]);
  const backStyle = useAnimatedStyle(() => flipBackStyle(turn.value, reduceMotion));
  const faceStyle = useAnimatedStyle(() => flipFaceStyle(turn.value, reduceMotion));

  // Arriving (the last card grows from the one just chosen) and leaving.
  const x = useSharedValue(0);
  const y = useSharedValue(grows ? 0.15 : 0);
  const scale = useSharedValue(grows ? 0.84 : 1);
  const rotate = useSharedValue(0);
  const opacity = useSharedValue(grows ? 0 : 1);
  useEffect(() => {
    if (!grows || leaving) return;
    const timing = { duration: DURATION.slow * 1000, easing: Easing.out(Easing.cubic) };
    y.set(withTiming(0, timing));
    scale.set(withTiming(1, timing));
    opacity.set(withTiming(1, { duration: DURATION.fast * 1000 }));
    // Only on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!leaving) return;
    const done = () => { if (onLeft) onLeft(); };
    if (reduceMotion) {
      opacity.set(withTiming(0, { duration: DURATION.instant * 1000 }, (finished) => { if (finished) runOnJS(done)(); }));
      return;
    }
    if (leaving === 'to-left' || leaving === 'to-right') {
      // It lands on the player's panel, and only fades once it is there.
      const side = leaving === 'to-left' ? -1 : 1;
      const timing = { duration: 520, easing: Easing.inOut(Easing.cubic) };
      x.set(withTiming(side * 0.96, timing));
      y.set(withTiming(-0.06, timing));
      scale.set(withTiming(0.32, timing));
      rotate.set(withTiming(side * 9, timing));
      opacity.set(withDelay(385, withTiming(0, { duration: 135 }, (finished) => { if (finished) runOnJS(done)(); })));
      return;
    }
    const timing = { duration: DURATION.base * 1000, easing: Easing.in(Easing.cubic) };
    y.set(withTiming(leaving === 'skipped' ? 0.16 : 0.03, timing));
    scale.set(withTiming(leaving === 'skipped' ? 0.95 : 0.92, timing));
    rotate.set(withTiming(leaving === 'skipped' ? 2.5 : 0, timing));
    opacity.set(withTiming(0, timing, (finished) => { if (finished) runOnJS(done)(); }));
    // Leaving happens once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving]);
  const moveStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateX: x.value * width },
      { translateY: y.value * height },
      { rotate: `${rotate.value}deg` },
      { scale: scale.value },
    ],
  }));

  const ringInset = 4;
  const ringW = width - ringInset * 2;
  const ringH = height - ringInset * 2;
  const perimeter = 2 * (ringW + ringH);
  const ringLeft = timer ? 1 - Math.min(1, timer.seconds / Math.max(1, timer.total)) : 0;

  return (
    <Animated.View
      pointerEvents={leaving ? 'none' : 'box-none'}
      style={[StyleSheet.absoluteFill, moveStyle]}
      testID={leaving ? undefined : 'table-card'}
    >
      <Animated.View style={[StyleSheet.absoluteFill, backStyle]} pointerEvents="none">
        <CardBack kind={isPosition ? 'position' : 'standard'} height={height} />
      </Animated.View>

      <Animated.View style={[styles.face, { backgroundColor: face.bg, borderColor: face.border }, bonus && BONUS_FRAME[bonus.kind], faceStyle]}>
        {showTimer && timer.started && glowing && (
          <RingBeat second={timer.seconds} urgent={urgent} width={width} height={height} inset={ringInset} reduceMotion={reduceMotion} />
        )}
        {showTimer && timer.started && (
          <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Rect x={ringInset} y={ringInset} width={ringW} height={ringH} rx={14} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={3} />
            {glowing && (
              <Rect
                x={ringInset}
                y={ringInset}
                width={ringW}
                height={ringH}
                rx={14}
                fill="none"
                stroke={urgent ? '#fb7185' : '#fcd34d'}
                strokeOpacity={0.22}
                strokeWidth={8}
              />
            )}
            <Rect
              x={ringInset}
              y={ringInset}
              width={ringW}
              height={ringH}
              rx={14}
              fill="none"
              stroke={urgent || timeUp ? '#fb7185' : '#fcd34d'}
              strokeWidth={3}
              strokeDasharray={`${perimeter} ${perimeter}`}
              strokeDashoffset={perimeter * ringLeft}
            />
          </Svg>
        )}
        {!isPosition && <CardTypeMark card={card} width={width} height={height} />}
        {!isPosition && card.level !== 'gentle' && (
          <>
            <Text style={[styles.deco, { top: 6, left: 9 }]}>♠ ♥</Text>
            <Text style={[styles.deco, { top: 6, right: 9 }]}>♦ ♣</Text>
            <Text style={[styles.deco, { bottom: 6, left: 9 }]}>♥ ♠</Text>
            <Text style={[styles.deco, { bottom: 6, right: 9 }]}>♣ ♦</Text>
          </>
        )}

        <View style={[styles.body, { padding }]}>
          <View style={styles.top}>
            <View style={[styles.badges, compactBadges && styles.badgesCompact]}>
              {isPosition ? (
                <Text numberOfLines={1} style={[styles.badge, compactBadges && styles.badgeCompact, compactBadges && styles.badgeShrink, styles.familyBadge, { fontSize: badgeSize }]}>✦ {getPositionFamilyLabel(card)}</Text>
              ) : (
                <>
                  <Text style={[styles.badge, compactBadges && styles.badgeCompact, card.type === 'truth' ? styles.truthBadge : styles.dareBadge, { fontSize: badgeSize }]}>
                    {card.type === 'truth' ? 'Sự thật' : 'Thử thách'}
                  </Text>
                  <Text
                    accessibilityLabel={level.name}
                    style={[styles.badge, compactBadges && styles.badgeCompact, styles.levelBadge, { fontSize: badgeSize, color: level.color }]}
                  >
                    {levelIconOnly ? level.icon : `${level.icon} ${level.name}`}
                  </Text>
                </>
              )}
              <Text style={[styles.badge, compactBadges && styles.badgeCompact, isMythic ? styles.mythicStars : styles.stars, { fontSize: badgeSize }]}>{stars}★</Text>
            </View>
            {ownCard ? <View style={styles.favorite} /> : (
            <Pressable
              testID="card-favorite"
              accessibilityRole="button"
              aria-selected={favorite}
              accessibilityLabel={favorite ? 'Bỏ yêu thích lá bài này' : 'Yêu thích lá bài này'}
              onPress={onToggleFavorite}
              hitSlop={6}
              style={styles.favorite}
            >
              <Heart size={19} color={favorite ? '#f43f5e' : '#d4d4d4'} fill={favorite ? '#f43f5e' : 'transparent'} />
            </Pressable>
            )}
          </View>

          {/* "⋯" sits on this line, not next to the heart, as on the web. */}
          <View style={styles.turnRow}>
            <View style={styles.turnSide} />
            <Text style={[styles.turn, { fontSize: unit(15, 13) }]} numberOfLines={1}>{turnLine}</Text>
            <View style={[styles.turnSide, styles.turnSideEnd]}>
              {revealed && onFeedback && !leaving && !ownCard && <CardFeedbackMenu value={feedback} onChoose={onFeedback} />}
            </View>
          </View>

          <View style={styles.scrollArea}>
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={[styles.scrollContent, { paddingTop: revealed ? unit(10, 4) : 6 }]}
              showsVerticalScrollIndicator
              persistentScrollbar
              indicatorStyle="white"
              {...scrollProps}
            >
              {!revealed ? (
                <View style={styles.hidden}>
                  <EyeOff size={34} color="rgba(252,211,77,0.85)" />
                  <Text style={[styles.hint, { fontSize: unit(15, 14), color: '#e5e5e5', fontStyle: 'normal' }]}>{revealHint}</Text>
                </View>
              ) : (
                <View style={styles.content}>
                  {/* The words take the room they need; the picture box the rest, between its floor and ceiling. */}
                  <FlexCardArt card={card} width={artWidth} minHeight={Math.round(height * artRange.min)} maxHeight={Math.round(height * artRange.max)} animate={!reduceMotion} />
                  {bonus && (
                    <View testID="bonus-note" style={[styles.note, BONUS_NOTE[bonus.kind], { marginTop: unit(8, 6) }]} accessibilityRole="text">
                      {bonus.kind === 'golden' ? <Crown size={15} color="#fff3cc" /> : <Sparkles size={15} color="#f3e6ff" />}
                      <Text style={[styles.noteText, { fontSize: badgeSize, color: bonus.kind === 'golden' ? '#fff3cc' : '#f3e6ff' }]}>{bonus.text}</Text>
                    </View>
                  )}
                  {eventNote && (
                    <View testID="event-note" style={[styles.note, styles.eventNote, { marginTop: unit(8, 6) }]} accessibilityRole="text">
                      {eventNote.kind === 'blindfold' ? <EyeOff size={15} color="#fffbeb" /> : <PenLine size={15} color="#fffbeb" />}
                      <Text style={[styles.noteText, { fontSize: badgeSize, color: '#fffbeb' }]}>{eventNote.text}</Text>
                    </View>
                  )}
                  {clothingNote && (
                    <View style={[styles.note, { marginTop: unit(8, 6) }]} accessibilityRole="text">
                      <Shirt size={15} color="#fff1f2" />
                      <Text style={[styles.noteText, { fontSize: badgeSize }]}>{clothingNote}</Text>
                    </View>
                  )}
                  <CardWords card={card} cardHeight={height} shrink={textShrink} />
                </View>
              )}
            </ScrollView>
            {hasMoreBelow && <CardMore />}
          </View>

          {showTimer && (
            <View style={styles.timer}>
              <View style={styles.timerLabel}>
                <TimerIcon size={16} color={urgent || timeUp ? '#fecdd3' : '#fde68a'} />
                {/* Narrow cards keep the numbers and drop the words (the web's @container 17.5rem). */}
                {!timer.started && width >= 280 && <Text style={styles.timerWord}>{isPosition ? 'Gợi ý' : 'Thời gian'}</Text>}
                <Text testID="timer-seconds" style={[styles.seconds, (urgent || timeUp) && { color: '#fecdd3' }]}>
                  {timeUp ? 'Hết giờ' : formatSeconds(timer.seconds)}
                </Text>
              </View>
              {timer.started ? (
                <View style={styles.timerButtons}>
                  {/* Narrow cards keep +15s and the pause, so the seconds keep their room (as on the web). */}
                  {TIMER_EXTENSIONS.filter((extra) => width >= 248 || extra === TIMER_EXTENSIONS[0]).map((extra) => (
                    <Pressable
                      key={extra}
                      testID={`extend-${extra}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Thêm ${extra} giây`}
                      onPress={() => onTimerExtend(extra)}
                      style={({ pressed }) => [styles.timerButton, pressed && { opacity: 0.75 }]}
                    >
                      <Text style={[styles.timerButtonText, small(12)]}>+{extra}s</Text>
                    </Pressable>
                  ))}
                  <Pressable
                    testID="timer-control"
                    accessibilityRole="button"
                    accessibilityLabel={timeUp ? 'Đếm lại từ đầu' : timer.running ? 'Tạm dừng đếm giờ' : 'Tiếp tục đếm giờ'}
                    onPress={onTimerControl}
                    style={({ pressed }) => [styles.timerButton, styles.timerControl, pressed && { opacity: 0.75 }]}
                  >
                    {timeUp
                      ? <RotateCcw size={14} color="#f5f5f5" />
                      : timer.running ? <Pause size={14} color="#f5f5f5" /> : <Play size={14} color="#f5f5f5" />}
                    <Text style={[styles.timerButtonText, small(12)]}>{timeUp ? 'Lại' : timer.running ? 'Dừng' : 'Tiếp'}</Text>
                  </Pressable>
                </View>
              ) : isPosition ? (
                <Pressable
                  testID="start-hint"
                  accessibilityRole="button"
                  onPress={onTimerControl}
                  style={({ pressed }) => [styles.timerButton, styles.hintButton, pressed && { opacity: 0.75 }]}
                >
                  <Play size={14} color="#fff4d6" />
                  <Text style={[styles.timerButtonText, { color: '#fff4d6' }, small(12)]}>Đếm giờ</Text>
                </Pressable>
              ) : (
                <Text numberOfLines={1} style={styles.waiting}>Chờ bắt đầu</Text>
              )}
            </View>
          )}
        </View>
      </Animated.View>
    </Animated.View>
  );
};

/** Quà & bất ngờ: the frame of a golden or a surprise card, and its note (the web's data-bonus). */
const BONUS_FRAME = {
  golden: { borderColor: '#f4c95d', shadowColor: '#f4c95d', shadowOpacity: 0.45, shadowRadius: 13, shadowOffset: { width: 0, height: 0 } },
  surprise: { borderColor: '#d9a6ff', shadowColor: '#d9a6ff', shadowOpacity: 0.4, shadowRadius: 12, shadowOffset: { width: 0, height: 0 } },
} as const;
const BONUS_NOTE = {
  golden: { borderColor: 'rgba(244,201,93,0.6)', backgroundColor: 'rgba(244,201,93,0.16)' },
  surprise: { borderColor: 'rgba(217,166,255,0.55)', backgroundColor: 'rgba(176,120,255,0.18)' },
} as const;

const styles = StyleSheet.create({
  face: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 16, borderWidth: 2, overflow: 'hidden' },
  deco: { position: 'absolute', fontSize: 10, color: 'rgba(212,175,55,0.35)' },
  body: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 4 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, flex: 1 },
  badgesCompact: { flexWrap: 'nowrap', gap: 3, minWidth: 0 },
  badgeCompact: { paddingHorizontal: 5, flexShrink: 0 },
  /** A long name of a Position family is cut rather than pushed under the heart. */
  badgeShrink: { flexShrink: 1 },
  badge: {
    fontFamily: FONTS.bodySemiBold,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    overflow: 'hidden',
  },
  familyBadge: { borderColor: 'rgba(226,194,117,0.45)', backgroundColor: 'rgba(226,194,117,0.1)', color: '#f7e7b0', fontFamily: FONTS.bodyBold },
  truthBadge: { borderColor: 'rgba(96,165,250,0.45)', backgroundColor: 'rgba(23,37,84,0.8)', color: '#bfdbfe' },
  dareBadge: { borderColor: 'rgba(251,113,133,0.45)', backgroundColor: 'rgba(76,5,25,0.8)', color: '#fecdd3' },
  levelBadge: { borderColor: 'rgba(255,255,255,0.18)', backgroundColor: 'rgba(0,0,0,0.3)' },
  stars: { borderColor: 'rgba(252,211,77,0.3)', backgroundColor: 'rgba(252,211,77,0.08)', color: '#fde68a', fontFamily: FONTS.bodyBold },
  mythicStars: { borderColor: 'rgba(232,164,140,0.55)', backgroundColor: 'rgba(215,177,255,0.1)', color: '#f4e8ff', fontFamily: FONTS.bodyBold },
  favorite: { width: 36, height: 36, marginTop: -6, marginRight: -6, alignItems: 'center', justifyContent: 'center' },
  turnRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  turnSide: { width: 32, height: 22, justifyContent: 'center' },
  turnSideEnd: { alignItems: 'flex-end', marginRight: -6 },
  turn: { flex: 1, fontFamily: FONTS.serifItalic, color: '#fde68a', textAlign: 'center' },
  scrollArea: { flex: 1, minHeight: 0, marginTop: 4 },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingBottom: 6 },
  hidden: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 8 },
  content: { flexGrow: 1, alignItems: 'center' },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(253,164,175,0.45)',
    backgroundColor: 'rgba(244,63,94,0.2)',
  },
  eventNote: { borderColor: 'rgba(253,230,138,0.45)', backgroundColor: 'rgba(252,211,77,0.15)' },
  noteText: { fontFamily: FONTS.bodyBold, color: '#fff1f2', flexShrink: 1 },
  hint: { fontFamily: FONTS.bodyRegular, fontStyle: 'italic', color: 'rgba(254,205,211,0.95)', textAlign: 'center' },
  timer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
  },
  timerLabel: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  timerWord: { fontFamily: FONTS.bodySemiBold, fontSize: 13, color: '#fde68a' },
  seconds: { fontFamily: FONTS.bodyBold, fontSize: 18, color: '#fff', fontVariant: ['tabular-nums'] },
  timerButtons: { flexDirection: 'row', gap: 5 },
  timerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 34,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  timerControl: { borderColor: 'rgba(255,255,255,0.25)', backgroundColor: 'rgba(0,0,0,0.35)' },
  hintButton: { borderColor: 'rgba(226,194,117,0.4)', backgroundColor: 'rgba(226,194,117,0.1)' },
  timerButtonText: { fontFamily: FONTS.bodySemiBold, fontSize: 12, color: '#f5f5f5' },
  waiting: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12,
    color: '#fef3c7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(252,211,77,0.25)',
    backgroundColor: 'rgba(245,158,11,0.1)',
  },
});
