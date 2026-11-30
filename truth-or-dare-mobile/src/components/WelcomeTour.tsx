/**
 * The welcome cards of the first visit (web: components/WelcomeTour.tsx). Landscape: the two
 * figures on the left, the words and the buttons on the right. The words come from
 * shared/data/welcomeGuide.ts, like the web.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  FadeIn,
  FadeInLeft,
  FadeInRight,
  ZoomIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { ArrowLeft, ArrowRight, Heart, X } from 'lucide-react-native';
import { WELCOME_SLIDES, WELCOME_TEXT, markWelcomeSeen, type WelcomeSlide } from '@/shared/data/welcomeGuide';
import { splitEmphasis } from '@/shared/data/rulesGuide';
import { DEFAULT_OUTFITS } from '@/shared/utils/wardrobe';
import { fireHeartConfetti } from '@/utils/confetti';
import { soundEngine } from '@/utils/audio';
import { AppModal } from '@/components/AppModal';
import { OutfitFigure } from '@/components/OutfitFigure';
import { TableButton } from '@/components/game/TableButton';
import { FONTS } from '@/theme';

const ACCENTS: Record<WelcomeSlide['accent'], { border: string; glow: string; title: string; strong: string }> = {
  rose: { border: 'rgba(253,164,175,0.35)', glow: 'rgba(255,107,157,0.16)', title: '#ffe4e6', strong: '#fecdd3' },
  amber: { border: 'rgba(252,211,77,0.35)', glow: 'rgba(212,175,55,0.14)', title: '#fef3c7', strong: '#fde68a' },
  wine: { border: 'rgba(251,113,133,0.35)', glow: 'rgba(190,40,70,0.18)', title: '#ffe4e6', strong: '#fecdd3' },
  pearl: { border: 'rgba(255,255,255,0.25)', glow: 'rgba(255,240,230,0.10)', title: '#ffffff', strong: '#fef3c7' },
};

/** A swipe longer than this turns the card. */
const SWIPE_PX = 50;

/** One heart drifting up from between the two, again and again. */
const RisingHeart: React.FC<{ order: number; reduceMotion: boolean }> = ({ order, reduceMotion }) => {
  const progress = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    progress.value = withDelay(order * 450, withRepeat(withTiming(1, { duration: 2800 }), -1, false));
  }, [order, progress, reduceMotion]);
  const style = useAnimatedStyle(() => ({
    opacity: progress.value < 0.2 ? progress.value * 4.5 : (1 - progress.value) * 1.1,
    transform: [{ translateY: -72 * progress.value }, { scale: 0.6 + 0.5 * progress.value }],
  }));
  if (reduceMotion) return null;
  return (
    <Animated.View pointerEvents="none" style={[styles.heart, { left: `${50 + (order - 2.5) * 7}%` }, style]}>
      <Heart size={15} color="#fb7185" fill="#fb7185" />
    </Animated.View>
  );
};

/** A figure that bobs gently; on the first card it hops in from its side. */
const Bobbing: React.FC<{ side: 'left' | 'right'; hello: boolean; reduceMotion: boolean; children: React.ReactNode }> = ({
  side, hello, reduceMotion, children,
}) => {
  const lift = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    lift.value = withDelay(side === 'right' ? 650 : 0, withRepeat(withSequence(withTiming(-4, { duration: 1300 }), withTiming(0, { duration: 1300 })), -1));
  }, [lift, reduceMotion, side]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value }] }));
  const entering = reduceMotion || !hello
    ? undefined
    : (side === 'left' ? FadeInLeft : FadeInRight).springify().damping(11).delay(side === 'left' ? 0 : 80);
  return (
    <Animated.View entering={entering} style={style}>
      {children}
    </Animated.View>
  );
};

interface WelcomeTourProps {
  visible: boolean;
  onClose: () => void;
}

export const WelcomeTour: React.FC<WelcomeTourProps> = ({ visible, onClose }) => {
  const reduceMotion = Boolean(useReducedMotion());
  const { width, height } = useWindowDimensions();
  const [[index, direction], setPage] = useState<[number, number]>([0, 0]);
  const closing = useRef(false);
  const slide = WELCOME_SLIDES[index];
  const last = index === WELCOME_SLIDES.length - 1;
  const accent = ACCENTS[slide.accent];
  // The panel and the figures follow the phone: a short landscape screen gets a smaller stage.
  const figureHeight = Math.max(104, Math.min(190, height * 0.42));
  const figureWidth = figureHeight * 0.52;

  // Each time the tour opens it starts again from the first card.
  const [openedFor, setOpenedFor] = useState(visible);
  if (visible !== openedFor) {
    setOpenedFor(visible);
    if (visible) setPage([0, 0]);
  }
  useEffect(() => {
    if (visible) closing.current = false;
  }, [visible]);

  const close = (celebrate = false) => {
    if (closing.current) return;
    closing.current = true;
    markWelcomeSeen();
    if (celebrate) {
      soundEngine.play('match');
      if (!reduceMotion) fireHeartConfetti();
    }
    onClose();
  };
  /** Turns to card `to` from whichever card is showing; there is nothing before the first or after the last. */
  const goTo = (to: number) => setPage((page) => (
    to < 0 || to >= WELCOME_SLIDES.length || to === page[0] ? page : [to, to > page[0] ? 1 : -1]
  ));
  const swipe = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderRelease: (_, g) => {
      const step = g.dx < -SWIPE_PX ? 1 : g.dx > SWIPE_PX ? -1 : 0;
      if (step === 0) return;
      setPage((page) => {
        const to = page[0] + step;
        return to < 0 || to >= WELCOME_SLIDES.length ? page : [to, step];
      });
    },
  }), []);

  const textEntering = reduceMotion
    ? FadeIn.duration(120)
    : (direction < 0 ? FadeInLeft : FadeInRight).duration(280);

  return (
    <AppModal visible={visible} onRequestClose={() => close()} dismissOnBackdrop backdropColor="rgba(0, 0, 0, 0.8)">
      <View
        style={[styles.card, { borderColor: accent.border, maxWidth: Math.min(660, width - 32) }]}
        accessibilityViewIsModal
        testID="welcome-tour"
        {...swipe.panHandlers}
      >
        <View style={[StyleSheet.absoluteFill, styles.glow, { backgroundColor: accent.glow }]} pointerEvents="none" />
        <Pressable
          onPress={() => close()}
          style={styles.skip}
          accessibilityRole="button"
          testID="welcome-skip"
          hitSlop={8}
        >
          <Text style={styles.skipText}>{WELCOME_TEXT.skip}</Text>
          <X size={15} color="#e5e5e5" />
        </Pressable>

        <View style={styles.row}>
          {/* The two stay on stage from card to card; only the hearts grow. */}
          <View style={[styles.stage, { height: figureHeight + 34 }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Animated.Text key={index} entering={reduceMotion ? undefined : ZoomIn.springify().damping(9)} style={styles.emoji}>
              {slide.emoji}
            </Animated.Text>
            <View style={styles.figures}>
              <Bobbing side="left" hello={index === 0} reduceMotion={reduceMotion}>
                <OutfitFigure outfit={DEFAULT_OUTFITS[0]} mood={slide.mood} compact width={figureWidth} height={figureHeight} />
              </Bobbing>
              <Bobbing side="right" hello={index === 0} reduceMotion={reduceMotion}>
                <OutfitFigure outfit={DEFAULT_OUTFITS[1]} mood={slide.mood} compact width={figureWidth} height={figureHeight} />
              </Bobbing>
            </View>
            {Array.from({ length: Math.round(slide.mood * 6) }, (_, heart) => (
              <RisingHeart key={`${index}-${heart}`} order={heart} reduceMotion={reduceMotion} />
            ))}
          </View>

          <View style={styles.side}>
            <Animated.View key={index} entering={textEntering}>
              <Text style={[styles.title, { color: accent.title }]} accessibilityRole="header">{slide.title}</Text>
              <Text style={styles.body} accessibilityLiveRegion="polite">
                {splitEmphasis(slide.text).map((part, at) => (part.strong
                  ? <Text key={at} style={{ fontFamily: FONTS.bodyBold, color: accent.strong }}>{part.text}</Text>
                  : part.text))}
              </Text>
            </Animated.View>

            <View style={styles.dots}>
              {WELCOME_SLIDES.map((item, dot) => (
                <Pressable
                  key={item.title}
                  onPress={() => goTo(dot)}
                  accessibilityRole="button"
                  accessibilityLabel={WELCOME_TEXT.position(dot, WELCOME_SLIDES.length)}
                  aria-selected={dot === index}
                  hitSlop={6}
                  style={styles.dotHit}
                  testID={`welcome-dot-${dot}`}
                >
                  <View style={[styles.dot, dot === index && styles.dotActive]} />
                </Pressable>
              ))}
            </View>

            <View style={styles.actions}>
              {index > 0 && (
                <Pressable
                  onPress={() => goTo(index - 1)}
                  style={styles.back}
                  accessibilityRole="button"
                  accessibilityLabel={WELCOME_TEXT.back}
                  testID="welcome-back"
                >
                  <ArrowLeft size={18} color="#f5f5f5" />
                </Pressable>
              )}
              <TableButton
                variant="primary"
                label={last ? WELCOME_TEXT.start : WELCOME_TEXT.next}
                icon={last ? <Heart size={16} color="#e11d48" fill="#f43f5e" /> : <ArrowRight size={16} color="#171717" />}
                onPress={() => (last ? close(true) : goTo(index + 1))}
                testID={last ? 'welcome-start' : 'welcome-next'}
                style={styles.main}
              />
            </View>
          </View>
        </View>
      </View>
    </AppModal>
  );
};

const styles = StyleSheet.create({
  card: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: '#170e13',
    borderRadius: 26,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  glow: { borderRadius: 26 },
  skip: {
    position: 'absolute',
    top: 8,
    right: 10,
    zIndex: 2,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
  },
  skipText: { fontFamily: FONTS.bodySemiBold, fontSize: 13, color: '#e5e5e5' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  stage: { flex: 0.85, alignItems: 'center', justifyContent: 'flex-end' },
  emoji: { position: 'absolute', top: 0, fontSize: 26, lineHeight: 32, zIndex: 2 },
  figures: { flexDirection: 'row', alignItems: 'flex-end', gap: 0 },
  heart: { position: 'absolute', bottom: '38%' },
  side: { flex: 1.15, paddingTop: 22 },
  title: { fontFamily: FONTS.serifBold, fontSize: 24, lineHeight: 30 },
  body: { marginTop: 6, fontFamily: FONTS.bodyRegular, fontSize: 14.5, lineHeight: 21, color: '#f5f5f5' },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 12 },
  dotHit: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.3)' },
  dotActive: { width: 22, backgroundColor: '#fde68a' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  back: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  main: { flex: 1 },
});
