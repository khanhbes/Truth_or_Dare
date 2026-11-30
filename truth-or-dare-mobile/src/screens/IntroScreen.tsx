/**
 * IntroScreen — Landing screen with candle flame animation, title,
 * level badges, Play button and the rules button.
 * Port of the web IntroScreen.tsx using Reanimated + NativeWind.
 */
import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, useWindowDimensions, Image, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  withSpring,
  Easing,
  FadeIn,
  SlideInDown,
} from 'react-native-reanimated';
import { Heart, Flame, Sparkles, Volume2, VolumeX, BookOpen, BookHeart, Play, HelpCircle, Trash2 } from 'lucide-react-native';
import { COLORS, FONTS, FONT_SIZES } from '@/theme';
import type { GameSettings, Player } from '@/shared/types';
import type { SavedGameSession } from '@/shared/utils/gameSession';
import { describeSetup, REPLAY_TEXT } from '@/shared/data/gameOptions';
import { ConsentCheck } from '@/components/ConsentCheck';
import { ConfirmDialog } from '@/components/game/ConfirmDialog';
import { TableButton } from '@/components/game/TableButton';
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
}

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
}) => {
  const [isMusicOn, setIsMusicOn] = useState(() => soundEngine.isMusicOn());
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const { height } = useWindowDimensions();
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

  // Candle glow animation
  const candleOpacity = useSharedValue(0.6);
  const candleScale = useSharedValue(1);

  useEffect(() => {
    candleOpacity.value = withRepeat(
      withSequence(
        withTiming(0.85, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.6, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
    );
    candleScale.value = withRepeat(
      withSequence(
        withTiming(1.03, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
    );
  }, []);

  const candleAnimStyle = useAnimatedStyle(() => ({
    opacity: candleOpacity.value,
    transform: [{ scale: candleScale.value }],
  }));

  // Sparkle pulse
  const sparkleOpacity = useSharedValue(0.5);
  useEffect(() => {
    sparkleOpacity.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1000 }),
        withTiming(0.5, { duration: 1000 }),
      ),
      -1,
    );
  }, []);
  const sparkleAnimStyle = useAnimatedStyle(() => ({ opacity: sparkleOpacity.value }));

  return (
    <View style={styles.root}>
      {/* Top Header Bar */}
      <View className="w-full px-2 py-1">
        <View className="flex-row items-center justify-between gap-2">
          {/* Music, as on the web; hidden while the app has no music files. */}
          {soundEngine.hasMusic() ? (
            <Pressable
              onPress={() => setIsMusicOn(soundEngine.toggleBackgroundMusic())}
              accessibilityRole="button"
              aria-selected={isMusicOn}
              accessibilityLabel={isMusicOn ? 'Tắt nhạc nền' : 'Bật nhạc nền'}
              className="flex-row items-center gap-2 rounded-full border border-rose-500/30 px-3 py-2"
              style={{ backgroundColor: 'rgba(76, 5, 25, 0.4)' }}
            >
              {isMusicOn
                ? <Volume2 size={16} color="#fbbf24" />
                : <VolumeX size={16} color={COLORS.neutral400} />
              }
              <Text style={{ fontFamily: FONTS.bodyRegular, fontSize: 12, color: '#fda4af' }}>
                {isMusicOn ? 'Nhạc: bật' : 'Nhạc: tắt'}
              </Text>
            </Pressable>
          ) : <View />}

          {/* Collection button */}
          <Pressable
            onPress={onOpenCollection}
            className="flex-row items-center gap-2 rounded-full border border-amber-500/30 px-3 py-2"
            style={{ backgroundColor: 'rgba(69, 26, 3, 0.4)' }}
          >
            <BookOpen size={16} color="#fbbf24" />
            <Text style={{ fontFamily: FONTS.bodyRegular, fontSize: 12, color: '#fde68a' }}>
              Bộ sưu tập
            </Text>
          </Pressable>
        </View>

      </View>

      {/* Main Center */}
      <Animated.View
        entering={FadeIn.duration(800)}
        style={styles.main}
      >
        <View style={styles.brandPanel}>
        {/* Candle flame */}
        <View className="relative" style={{ marginBottom: compact ? 12 : 20 }}>
          <Image
            source={require('../../assets/images/icon.png')}
            style={{ width: compact ? 60 : 72, height: compact ? 60 : 72, borderRadius: compact ? 30 : 36, opacity: 0.95 }}
          />
          <Animated.View
            style={[
              {
                width: compact ? 60 : 72,
                height: compact ? 60 : 72,
                borderRadius: compact ? 30 : 36,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: 'rgba(245, 158, 11, 0.08)',
                position: 'absolute',
                inset: 0,
              },
              candleAnimStyle,
            ]}
          >
            <Flame
              size={compact ? 32 : 38}
              color="#fbbf24"
              style={{
                shadowColor: 'rgba(212, 175, 55, 0.8)',
                shadowOffset: { width: 0, height: 0 },
                shadowOpacity: 1,
                shadowRadius: 12,
              }}
            />
          </Animated.View>
          <Animated.View style={[{ position: 'absolute', top: -4, right: -4 }, sparkleAnimStyle]}>
            <Sparkles size={20} color="#fda4af" />
          </Animated.View>
        </View>

        <Text style={styles.brandKicker}>DÀNH CHO HAI NGƯỜI</Text>
        </View>

        <View style={styles.contentPanel}>

        {/* Title */}
        <Text
          className="text-left"
          style={{
            fontFamily: FONTS.serifBold,
            fontSize: short ? 26 : compact ? FONT_SIZES['3xl'] : FONT_SIZES['4xl'],
            color: COLORS.gold,
            letterSpacing: 4,
            textShadowColor: 'rgba(212, 175, 55, 0.4)',
            textShadowOffset: { width: 0, height: 0 },
            textShadowRadius: 15,
          }}
        >
          Truth or Dare
        </Text>

        {/* Subtitle */}
        <Text
          className="text-left"
          style={{
            fontFamily: FONTS.serifItalic,
            fontSize: short ? 16 : compact ? FONT_SIZES.lg : FONT_SIZES.xl,
            color: COLORS.rose,
            marginBottom: short ? 6 : compact ? 8 : 12,
            textShadowColor: 'rgba(255, 107, 157, 0.6)',
            textShadowOffset: { width: 0, height: 0 },
            textShadowRadius: 12,
          }}
        >
          Dành Cho Cặp Đôi • Sự Thật Hay Thách
        </Text>

        {/* Description: left out on a low screen when the "as last time" card needs the room. */}
        {!(short && replay) && (
        <Text
          className="text-left"
          style={{
            fontFamily: FONTS.bodyLight,
            fontSize: 13,
            color: COLORS.neutral300,
            marginBottom: short ? 8 : compact ? 12 : 18,
            lineHeight: 20,
            maxWidth: 360,
          }}
        >
          Khám phá từng lá bài qua những câu hỏi gắn kết và thử thách dành riêng cho hai người.
        </Text>
        )}

        {/* Level badges: left out on a low screen when the saved game or the last setup needs the room. */}
        {!(short && (savedGame || replay)) && (
        <View className="flex-row flex-wrap gap-2" style={{ marginBottom: short ? 10 : 14 }}>
          <View className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-full border border-rose-500/30"
            style={{ backgroundColor: 'rgba(76, 5, 25, 0.5)' }}>
            <Text style={{ fontSize: 13 }}>🌸</Text>
            <Text style={{ fontFamily: FONTS.bodyMedium, fontSize: 12, color: '#fda4af' }}>Nhẹ nhàng</Text>
          </View>
          <View className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-full border border-amber-500/30"
            style={{ backgroundColor: 'rgba(69, 26, 3, 0.5)' }}>
            <Text style={{ fontSize: 13 }}>🔥</Text>
            <Text style={{ fontFamily: FONTS.bodyMedium, fontSize: 12, color: '#fcd34d' }}>Thân mật</Text>
          </View>
          <View className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-full border border-red-500/40"
            style={{ backgroundColor: 'rgba(69, 10, 10, 0.5)' }}>
            <Text style={{ fontSize: 13 }}>💋</Text>
            <Text style={{ fontFamily: FONTS.bodyMedium, fontSize: 12, color: '#fca5a5' }}>Nồng nhiệt</Text>
          </View>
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
            <View style={styles.replayActions}>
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
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              paddingHorizontal: short ? 32 : 40,
              paddingVertical: short ? 12 : 16,
              borderRadius: 9999,
              backgroundColor: pressed ? COLORS.goldGradientEnd : COLORS.goldGradientMid,
              shadowColor: COLORS.gold,
              shadowOffset: { width: 0, height: 0 },
              shadowOpacity: 0.4,
              shadowRadius: 25,
              elevation: 12,
              transform: [{ scale: pressed ? 0.98 : 1 }],
            })}
          >
            <Play size={20} color="#171717" fill="#171717" />
            <Text style={{
              fontFamily: FONTS.bodySemiBold,
              fontSize: FONT_SIZES.lg,
              color: '#171717',
              letterSpacing: 0.5,
            }}>
              Bắt Đầu Chơi
            </Text>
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
          {/* Rules button */}
          <Pressable
            onPress={onOpenRules}
            accessibilityRole="button"
            testID="open-rules"
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              minHeight: 44,
              marginTop: short ? 8 : 14,
              paddingHorizontal: 16,
              borderRadius: 9999,
              borderWidth: 1,
              borderColor: 'rgba(253, 164, 175, 0.3)',
              backgroundColor: 'rgba(76, 5, 25, 0.35)',
              opacity: pressed ? 0.75 : 1,
            })}
          >
            <HelpCircle size={18} color="#fda4af" />
            <Text style={{ fontFamily: FONTS.bodySemiBold, fontSize: 14, color: '#ffe4e6' }}>
              Cách chơi & luật phạt
            </Text>
          </Pressable>
          {journalCount > 0 && (
            <Pressable
              testID="journal"
              accessibilityRole="button"
              onPress={() => onOpenJournal?.()}
              style={({ pressed }) => [styles.journal, { marginTop: short ? 8 : 14, opacity: pressed ? 0.75 : 1 }]}
            >
              <BookHeart size={18} color="#fde68a" />
              <Text style={styles.journalText}>Nhật ký · {journalCount}</Text>
            </Pressable>
          )}
        </View>
        </View>
      </Animated.View>

      {/* Footer (left out on short screens, where it would sit on the buttons) */}
      {!short && <View className="flex-row items-center gap-1">
        <Text style={{ fontFamily: FONTS.bodyLight, fontSize: 11, color: COLORS.neutral500 }}>
          Thiết kế dành riêng cho 2 người
        </Text>
        <Text style={{ color: COLORS.rose, fontSize: 11 }}>♥</Text>
        <Text style={{ fontFamily: FONTS.bodyLight, fontSize: 11, color: COLORS.neutral500 }}>
          Giữ trọn cảm xúc ngọt ngào
        </Text>
      </View>}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 18, paddingVertical: 10, justifyContent: 'space-between' },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 24, minHeight: 0 },
  brandPanel: { width: '34%', alignItems: 'center', justifyContent: 'center', borderRightWidth: 1, borderRightColor: 'rgba(255,255,255,0.08)', paddingRight: 20 },
  contentPanel: { flex: 1, alignItems: 'flex-start', justifyContent: 'center', minWidth: 0 },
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
  replayStart: { minHeight: 52 },
  waiting: { opacity: 0.8 },
  flex: { flex: 1 },
  links: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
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
  brandKicker: { fontFamily: FONTS.bodyMedium, fontSize: 10, color: COLORS.neutral400, letterSpacing: 1.5, marginTop: 8 },
});
