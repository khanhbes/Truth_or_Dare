/**
 * IntroScreen — the first screen, after the web's components/IntroScreen.tsx
 * (GAMEPLAY_VA_LOGIC.md 3.2h), laid out for a landscape phone: the stage on the left
 * (components/intro: the two of them, the deck, Tim Hồng, under a warm light), the words on the
 * right: the name, one line, three highlights, then the main button, or the card of a game to
 * resume, or "Chơi như lần trước". The words come from shared/data/homeGuide.ts, like the web.
 * The app has no accounts yet, so the header holds the music and Bộ sưu tập.
 */
import React, { useState } from 'react';
import { View, Text, Pressable, useWindowDimensions, StyleSheet, type LayoutChangeEvent } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Heart, Volume2, VolumeX, BookOpen, BookHeart, Play, HelpCircle, Trash2 } from 'lucide-react-native';
import { COLORS, FONTS, FONT_SIZES } from '@/theme';
import type { GameSettings, OutfitConfig, Player } from '@/shared/types';
import type { SavedGameSession } from '@/shared/utils/gameSession';
import { describeSetup, REPLAY_TEXT } from '@/shared/data/gameOptions';
import { HOME_HIGHLIGHTS, HOME_TEXT } from '@/shared/data/homeGuide';
import { RULES_GUIDE_TEXT, type GuideTone } from '@/shared/data/rulesGuide';
import { DEFAULT_OUTFITS } from '@/shared/utils/wardrobe';
import { ConsentCheck } from '@/components/ConsentCheck';
import { ConfirmDialog } from '@/components/game/ConfirmDialog';
import { TableButton } from '@/components/game/TableButton';
import { IntroStage, STAGE_RATIO } from '@/components/intro/IntroStage';
import { GUIDE_ICONS } from '@/components/rules/RuleBlocks';
import { soundEngine } from '@/utils/audio';

interface IntroScreenProps {
  onStart: () => void;
  onOpenCollection: () => void;
  onOpenRules: () => void;
  /** A game kept on this device, to continue. */
  savedGame?: SavedGameSession | null;
  onResume?: () => void;
  onDiscardSavedGame?: () => void;
  /** Entries in the couple's journal; the button shows from the first one. */
  journalCount?: number;
  onOpenJournal?: () => void;
  /** The last setup, once a game was started: offers playing again without Setup. */
  lastSetup?: { player1: Player; player2: Player; settings: GameSettings } | null;
  onQuickStart?: () => void;
  /** The clothes of the two on the stage: those of their last Setup. */
  outfits?: readonly [OutfitConfig, OutfitConfig];
  /** Nothing covers the screen and it is in front: the stage moves. */
  active?: boolean;
}

/** The colours of the highlights' icons, as the web's (text-*-300). */
const TONE_COLORS: Record<GuideTone, string> = {
  rose: '#fda4af',
  amber: '#fcd34d',
  violet: '#c4b5fd',
  emerald: '#6ee7b7',
  sky: '#7dd3fc',
  blue: '#93c5fd',
  gold: '#fef08a',
  neutral: '#d4d4d4',
};

export const IntroScreen: React.FC<IntroScreenProps> = ({
  onStart,
  onOpenCollection,
  onOpenRules,
  savedGame = null,
  onResume,
  onDiscardSavedGame,
  journalCount = 0,
  onOpenJournal,
  lastSetup = null,
  onQuickStart,
  outfits = DEFAULT_OUTFITS,
  active = true,
}) => {
  const [isMusicOn, setIsMusicOn] = useState(() => soundEngine.isMusicOn());
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const { width, height } = useWindowDimensions();
  const compact = height < 700;
  /** Landscape phones (360–430 high): everything must fit without overlapping. */
  const short = height < 430;
  // "Chơi như lần trước": the 18+ tick is asked again before every game, never remembered.
  const replay = !savedGame && lastSetup && onQuickStart ? lastSetup : null;
  const [consent, setConsent] = useState(false);
  const [consentAttention, setConsentAttention] = useState(false);
  const [consentNudge, setConsentNudge] = useState(0);
  const handleQuickStart = () => {
    if (!consent) {
      setConsentAttention(true);
      setConsentNudge((count) => count + 1);
      return;
    }
    setConsent(false);
    onQuickStart?.();
  };

  /** The room on the left: the stage takes the most it can at its own shape. */
  const [panel, setPanel] = useState<{ width: number; height: number } | null>(null);
  const onStagePanelLayout = (event: LayoutChangeEvent) => {
    const { width, height: panelHeight } = event.nativeEvent.layout;
    setPanel((current) => (
      current && Math.abs(current.width - width) < 1 && Math.abs(current.height - panelHeight) < 1 ? current : { width, height: panelHeight }
    ));
  };
  const stageHeight = panel ? Math.floor(Math.min(panel.height * 0.92, panel.width / STAGE_RATIO)) : 0;
  // A low phone with a card to show: the highlights give it their room.
  const showHighlights = !(short && (savedGame || replay));
  // The replay card holds the 18+ box beside its buttons: on a phone the stage gives it room.
  const roomForReplay = Boolean(replay) && width < 1000;

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        {/* Music, as on the web; hidden while the app has no music files. */}
        {soundEngine.hasMusic() ? (
          <Pressable
            onPress={() => setIsMusicOn(soundEngine.toggleBackgroundMusic())}
            accessibilityRole="button"
            aria-selected={isMusicOn}
            accessibilityLabel={isMusicOn ? 'Tắt nhạc nền' : 'Bật nhạc nền'}
            style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
          >
            {isMusicOn ? <Volume2 size={16} color="#fcd34d" /> : <VolumeX size={16} color={COLORS.neutral400} />}
            <Text style={styles.pillText}>{isMusicOn ? 'Nhạc: bật' : 'Nhạc: tắt'}</Text>
          </Pressable>
        ) : <View />}

        <Pressable
          onPress={onOpenCollection}
          accessibilityRole="button"
          testID="open-collection"
          style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
        >
          <BookOpen size={16} color="#fcd34d" />
          <Text style={styles.pillText}>Bộ sưu tập</Text>
        </Pressable>
      </View>

      <Animated.View entering={FadeIn.duration(800)} style={styles.main}>
        <View style={[styles.stagePanel, roomForReplay && styles.stagePanelNarrow]} onLayout={onStagePanelLayout}>
          {stageHeight > 0 && (
            <IntroStage width={Math.floor(stageHeight * STAGE_RATIO)} height={stageHeight} outfits={outfits} active={active} />
          )}
        </View>

        <View style={styles.contentPanel}>
          <Text
            style={[styles.title, { fontSize: short ? 26 : compact ? FONT_SIZES['3xl'] : FONT_SIZES['4xl'] }]}
            accessibilityRole="header"
          >
            Truth or Dare
          </Text>
          <Text
            style={[styles.tagline, { fontSize: short ? 16 : compact ? FONT_SIZES.lg : FONT_SIZES.xl, marginBottom: short ? 6 : compact ? 8 : 12 }]}
          >
            {HOME_TEXT.tagline}
          </Text>

          {showHighlights && (
            <View style={[styles.highlights, { marginBottom: short ? 10 : 16 }]} accessibilityLabel={HOME_TEXT.highlights} testID="intro-highlights">
              {HOME_HIGHLIGHTS.map((item, index) => {
                const Icon = GUIDE_ICONS[item.icon];
                return (
                  <View key={item.label} style={styles.highlight}>
                    {index > 0 && <Text style={styles.highlightDot}>·</Text>}
                    <Icon size={16} color={TONE_COLORS[item.tone]} />
                    <Text style={styles.highlightText}>{item.label}</Text>
                  </View>
                );
              })}
            </View>
          )}

          {savedGame ? (
            <View testID="saved-game" style={styles.saved}>
              <View style={styles.savedInfo}>
                <Text style={styles.savedTitle}>Ván đang chơi dở</Text>
                <Text style={styles.savedPlayers} numberOfLines={1}>
                  {savedGame.player1.avatar} {savedGame.player1.name} & {savedGame.player2.name} {savedGame.player2.avatar}
                </Text>
                <Text style={styles.savedMeta}>
                  Lượt {savedGame.currentRound}
                  {' · '}
                  {savedGame.journeyPhase === 'standard' || savedGame.journeyPhase === 'position_consent'
                    ? `Tim Hồng ${savedGame.intimacyPercent}%`
                    : `Bộ Tư thế ${savedGame.luxuryIntimacyPercent}%`}
                  {' · '}
                  lưu lúc {new Date(savedGame.savedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </View>
              <View style={styles.savedActions}>
                <TableButton
                  testID="resume"
                  variant="primary"
                  icon={<Play size={18} color="#171717" fill="#171717" />}
                  label="Tiếp tục ván"
                  onPress={() => onResume?.()}
                />
                <View style={styles.savedRow}>
                  <TableButton testID="start" label="Chơi ván mới" onPress={onStart} style={styles.flex} />
                  <TableButton
                    testID="discard-saved"
                    variant="quiet"
                    icon={<Trash2 size={14} color="#d4d4d4" />}
                    label="Bỏ ván này"
                    onPress={() => setConfirmDiscard(true)}
                    style={styles.flex}
                  />
                </View>
              </View>
            </View>
          ) : replay ? (
            <View testID="replay-card" style={styles.saved}>
              <View style={styles.savedInfo}>
                <Text style={styles.savedTitle}>{REPLAY_TEXT.title}</Text>
                <Text style={styles.savedPlayers} numberOfLines={1}>
                  {replay.player1.avatar} {replay.player1.name} & {replay.player2.name} {replay.player2.avatar}
                </Text>
                <Text style={styles.savedMeta} numberOfLines={2}>{describeSetup(replay.settings)}</Text>
                <ConsentCheck
                  compact
                  checked={consent}
                  attention={consentAttention}
                  nudge={consentNudge}
                  onChange={(checked) => {
                    setConsent(checked);
                    if (checked) setConsentAttention(false);
                  }}
                  style={styles.replayConsent}
                />
              </View>
              <View style={[styles.replayActions, roomForReplay && styles.replayActionsNarrow]}>
                <TableButton
                  testID="replay-start"
                  variant="primary"
                  icon={<Play size={18} color="#171717" fill="#171717" />}
                  label={REPLAY_TEXT.start}
                  accessibilityHint={consent ? undefined : 'Cần đánh dấu ô xác nhận 18+ trước'}
                  onPress={handleQuickStart}
                  style={[styles.replayStart, !consent && styles.waiting]}
                />
                <TableButton testID="replay-change" label={REPLAY_TEXT.change} onPress={onStart} />
              </View>
            </View>
          ) : (
            <Pressable
              onPress={onStart}
              testID="start"
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.start,
                { paddingHorizontal: short ? 32 : 40, paddingVertical: short ? 12 : 16 },
                { backgroundColor: pressed ? COLORS.goldGradientEnd : COLORS.goldGradientMid, transform: [{ scale: pressed ? 0.98 : 1 }] },
              ]}
            >
              <Play size={20} color="#171717" fill="#171717" />
              <Text style={styles.startText}>{HOME_TEXT.start}</Text>
              <Heart size={20} color="#9f1239" fill="#9f1239" />
            </Pressable>
          )}

          {confirmDiscard && (
            <ConfirmDialog
              icon={<Trash2 size={20} color="#fecdd3" />}
              title="Bỏ ván đang lưu?"
              description="Ván này sẽ bị xóa khỏi máy. Lá đã mở vẫn được giữ."
              confirmLabel="Bỏ ván"
              cancelLabel="Giữ lại"
              onCancel={() => setConfirmDiscard(false)}
              onConfirm={() => {
                setConfirmDiscard(false);
                onDiscardSavedGame?.();
              }}
            />
          )}

          <View style={styles.links}>
            <Pressable
              onPress={onOpenRules}
              accessibilityRole="button"
              testID="open-rules"
              style={({ pressed }) => [styles.rules, { marginTop: short ? 8 : 14 }, pressed && styles.pressed]}
            >
              <HelpCircle size={18} color="#fda4af" />
              <Text style={styles.rulesText}>{RULES_GUIDE_TEXT.title}</Text>
            </Pressable>
            {journalCount > 0 && (
              <Pressable
                testID="journal"
                accessibilityRole="button"
                onPress={() => onOpenJournal?.()}
                style={({ pressed }) => [styles.journal, { marginTop: short ? 8 : 14 }, pressed && styles.pressed]}
              >
                <BookHeart size={18} color="#fde68a" />
                <Text style={styles.journalText}>Nhật ký · {journalCount}</Text>
              </Pressable>
            )}
          </View>
        </View>
      </Animated.View>

      {/* The 18+ line, as on the web (left out on short screens, where it would sit on the buttons). */}
      {!short && (
        <Text style={styles.footer} testID="intro-adult">
          <Text style={styles.footerMark}>18+</Text> · {HOME_TEXT.adult}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 18, paddingVertical: 10, justifyContent: 'space-between' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 2 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 9999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  pillText: { fontFamily: FONTS.bodyMedium, fontSize: 13, color: '#f5f5f5' },
  pressed: { opacity: 0.75 },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 20, minHeight: 0 },
  stagePanel: { width: '44%', alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  stagePanelNarrow: { width: '36%' },
  contentPanel: { flex: 1, alignItems: 'flex-start', justifyContent: 'center', minWidth: 0 },
  title: {
    fontFamily: FONTS.serifBold,
    color: COLORS.gold,
    letterSpacing: 4,
    textShadowColor: 'rgba(212, 175, 55, 0.4)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 15,
  },
  tagline: {
    fontFamily: FONTS.serifItalic,
    color: COLORS.rose,
    textShadowColor: 'rgba(255, 107, 157, 0.6)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  highlights: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', rowGap: 4 },
  highlight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  highlightDot: { fontFamily: FONTS.bodyBold, fontSize: 15, color: 'rgba(255, 255, 255, 0.4)', marginHorizontal: 8 },
  highlightText: { fontFamily: FONTS.bodySemiBold, fontSize: 15, color: '#f5f5f5' },
  start: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 9999,
    shadowColor: COLORS.gold,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 25,
    elevation: 12,
  },
  startText: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZES.lg, color: '#171717', letterSpacing: 0.5 },
  saved: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    alignSelf: 'stretch',
    maxWidth: 560,
    padding: 12,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(253,230,138,0.3)',
    backgroundColor: 'rgba(23,13,18,0.9)',
  },
  savedInfo: { flex: 1, minWidth: 0 },
  savedTitle: { fontFamily: FONTS.bodySemiBold, fontSize: 14, color: '#fef3c7' },
  savedPlayers: { fontFamily: FONTS.bodyRegular, fontSize: 15, color: '#f5f5f5', marginTop: 2 },
  savedMeta: { fontFamily: FONTS.bodyRegular, fontSize: 12, color: '#d4d4d4', marginTop: 2 },
  savedActions: { width: 250, gap: 6 },
  savedRow: { flexDirection: 'row', gap: 6 },
  replayConsent: { marginTop: 8 },
  replayActions: { width: 200, gap: 8 },
  replayActionsNarrow: { width: 184 },
  replayStart: { minHeight: 52 },
  waiting: { opacity: 0.8 },
  flex: { flex: 1 },
  links: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  rules: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 9999,
    borderWidth: 1,
    borderColor: 'rgba(253, 164, 175, 0.3)',
    backgroundColor: 'rgba(76, 5, 25, 0.35)',
  },
  rulesText: { fontFamily: FONTS.bodySemiBold, fontSize: 14, color: '#ffe4e6' },
  journal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 9999,
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.3)',
    backgroundColor: 'rgba(69, 26, 3, 0.35)',
  },
  journalText: { fontFamily: FONTS.bodySemiBold, fontSize: 14, color: '#fef3c7' },
  footer: { fontFamily: FONTS.bodyRegular, fontSize: 12, color: COLORS.neutral300, textAlign: 'center' },
  footerMark: { fontFamily: FONTS.bodySemiBold, color: '#fecdd3' },
});
