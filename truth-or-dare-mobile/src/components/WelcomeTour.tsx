/**
 * The welcome cards of the first visit (web: components/WelcomeTour.tsx): five short cards on
 * what makes the game fun, in the style of "Cách chơi & luật phạt". Landscape: the looping
 * picture on the left; the numbered title, a line or two, the fun parts as chips, the dots and
 * the buttons on the right. The words come from shared/data/welcomeGuide.ts, like the web.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInLeft, FadeInRight, useReducedMotion } from 'react-native-reanimated';
import { ArrowLeft, ArrowRight, Heart, X } from 'lucide-react-native';
import { WELCOME_SLIDES, WELCOME_TEXT, markWelcomeSeen, type WelcomeSlide } from '@/shared/data/welcomeGuide';
import { splitEmphasis } from '@/shared/data/rulesGuide';
import { fireHeartConfetti } from '@/utils/confetti';
import { soundEngine } from '@/utils/audio';
import { AppModal } from '@/components/AppModal';
import { ChipRow } from '@/components/rules/RuleBlocks';
import { TableButton } from '@/components/game/TableButton';
import { WelcomeArt } from '@/components/welcome/WelcomeArt';
import { COLORS, FONTS } from '@/theme';

const ACCENTS: Record<WelcomeSlide['accent'], { border: string; glow: string; title: string; strong: string }> = {
  rose: { border: 'rgba(253,164,175,0.35)', glow: 'rgba(255,107,157,0.16)', title: '#ffe4e6', strong: '#fecdd3' },
  amber: { border: 'rgba(252,211,77,0.35)', glow: 'rgba(212,175,55,0.14)', title: '#fef3c7', strong: '#fde68a' },
  violet: { border: 'rgba(196,181,253,0.35)', glow: 'rgba(139,92,246,0.16)', title: '#ede9fe', strong: '#ddd6fe' },
  wine: { border: 'rgba(251,113,133,0.35)', glow: 'rgba(190,40,70,0.18)', title: '#ffe4e6', strong: '#fecdd3' },
  pearl: { border: 'rgba(255,255,255,0.25)', glow: 'rgba(255,240,230,0.10)', title: '#ffffff', strong: '#fef3c7' },
};

/** A swipe longer than this turns the card. */
const SWIPE_PX = 50;

interface WelcomeTourProps {
  visible: boolean;
  onClose: () => void;
}

export const WelcomeTour: React.FC<WelcomeTourProps> = ({ visible, onClose }) => {
  const reduceMotion = Boolean(useReducedMotion());
  const { width } = useWindowDimensions();
  const [[index, direction], setPage] = useState<[number, number]>([0, 0]);
  /** The pictures stopped with the button in their corner: it holds from card to card. */
  const [paused, setPaused] = useState(false);
  const closing = useRef(false);
  const slide = WELCOME_SLIDES[index];
  const last = index === WELCOME_SLIDES.length - 1;
  const accent = ACCENTS[slide.accent];

  // Each time the tour opens it starts again from the first card, the pictures moving.
  const [openedFor, setOpenedFor] = useState(visible);
  if (visible !== openedFor) {
    setOpenedFor(visible);
    if (visible) {
      setPage([0, 0]);
      setPaused(false);
    }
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

  // Only an entrance: waiting for the old card to leave made a turn feel slow.
  const entering = reduceMotion
    ? FadeIn.duration(120)
    : (direction < 0 ? FadeInLeft : FadeInRight).duration(280);

  return (
    <AppModal visible={visible} onRequestClose={() => close()} dismissOnBackdrop backdropColor="rgba(0, 0, 0, 0.8)">
      <View
        style={[styles.card, { borderColor: accent.border, maxWidth: Math.min(700, width - 32) }]}
        accessibilityViewIsModal
        testID="welcome-tour"
        {...swipe.panHandlers}
      >
        <View style={[StyleSheet.absoluteFill, styles.glow, { backgroundColor: accent.glow }]} />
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
          <Animated.View key={`art-${index}`} entering={entering}>
            <WelcomeArt scene={slide.scene} paused={paused} onTogglePause={() => setPaused((value) => !value)} />
          </Animated.View>

          <View style={styles.side}>
            <Animated.View key={index} entering={entering}>
              <View style={styles.titleRow}>
                <View style={styles.badge} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  <Text style={styles.badgeText}>{index + 1}</Text>
                </View>
                <Text style={[styles.title, { color: accent.title }]} accessibilityRole="header">{slide.title}</Text>
              </View>
              <Text style={styles.body} accessibilityLiveRegion="polite">
                {splitEmphasis(slide.text).map((part, at) => (part.strong
                  ? <Text key={at} style={{ fontFamily: FONTS.bodyBold, color: accent.strong }}>{part.text}</Text>
                  : part.text))}
              </Text>
              {slide.chips ? <ChipRow chips={slide.chips} style={styles.chips} /> : null}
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
  glow: { borderRadius: 26, pointerEvents: 'none' },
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
  side: { flex: 1, paddingTop: 22 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.goldGradientMid,
  },
  badgeText: { fontFamily: FONTS.bodyBold, fontSize: 13, color: '#171717' },
  title: { flexShrink: 1, fontFamily: FONTS.serifBold, fontSize: 22, lineHeight: 28 },
  body: { marginTop: 6, fontFamily: FONTS.bodyRegular, fontSize: 14.5, lineHeight: 21, color: '#f5f5f5' },
  chips: { marginTop: 10 },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 10 },
  dotHit: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.3)' },
  dotActive: { width: 22, backgroundColor: '#fde68a' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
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
