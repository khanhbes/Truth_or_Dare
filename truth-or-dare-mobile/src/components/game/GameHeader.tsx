import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeOut, ZoomIn } from 'react-native-reanimated';
import {
  BarChart3,
  BookOpen,
  Ellipsis,
  EyeOff,
  Flag,
  Flame,
  Heart,
  HelpCircle,
  Info,
  Moon,
  Music,
  Pause,
  ShieldCheck,
  Star,
  Vibrate,
  VibrateOff,
  Volume2,
  VolumeX,
  type LucideIcon,
} from 'lucide-react-native';
import type { JourneyPhase, Player, PlayerIndex } from '@/shared/types';
import {
  describeProgressHint,
  HEAT_HELP_TEXT,
  POSITION_HEAT_HELP_TEXT,
  STAR_EARN_TEXT,
  STAR_HELP_TITLE,
  STAR_USES,
} from '@/shared/data/gameOptions';
import {
  DIFFICULTY_STARS,
  POSITION_DIFFICULTY_STARS,
  type JourneyDrawProbabilities,
  type LuxuryDrawProbabilities,
} from '@/shared/utils/progression';
import { AppModal } from '@/components/AppModal';
import { toggleDarkRoom, useDarkRoom } from '@/shared/utils/darkRoom';
import { FONTS } from '@/theme';
import { SURPRISE_TEXT, fillSurpriseText } from '@/shared/data/surpriseCopy';
import { useSmallPrint } from './tableStyles';

interface GameHeaderProps {
  player: Player;
  playerIndex: PlayerIndex;
  round: number;
  targetRounds: number | null;
  journeyPhase: JourneyPhase;
  intimacyPercent: number;
  luxuryPercent: number;
  /** Garments both still wear: at 100% Tim Hồng, what is left before the Position deck. */
  garmentsLeft: number;
  heatLevel: number;
  /** True while the odds belong to the card already on the table. */
  oddsAreForOpenCard: boolean;
  drawProbabilities: JourneyDrawProbabilities;
  luxuryProbabilities: LuxuryDrawProbabilities | null;
  difficultyBoostActive: boolean;
  /** The next completed card counts double. */
  doubleNext: boolean;
  /** Biến tấu: the next card is done blindfolded. */
  blindfoldNext?: boolean;
  /** Biến tấu: the table rule in force, shown in place of the hint under Tim Hồng. */
  tableRule?: { text: string; turnsLeft: number } | null;
  /** Quà & bất ngờ: cards done in a row (Chuỗi lửa); shown from two on. */
  streak?: number;
  locked: boolean;
  isMuted: boolean;
  /** False while the app has no sound files: then there is nothing to switch. */
  hasSound: boolean;
  isMusicOn: boolean;
  hasMusic: boolean;
  /** null: this device does not vibrate. */
  hapticsOn: boolean | null;
  coupleName?: string;
  reduceMotion: boolean;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onToggleHaptics: () => void;
  onOpenRules: () => void;
  onOpenCollection: () => void;
  onOpenSummary: () => void;
  onOpenAccount?: () => void;
  /** One tap and nothing of the game is visible any more. */
  /** Missing when the couple did not turn the Ẩn nhanh button on. */
  onHide?: () => void;
  onPause: () => void;
  onEnd: () => void;
  /** Where the progress and the tools are, for the table guide. */
  progressRef?: React.Ref<View>;
  toolsRef?: React.Ref<View>;
}

interface MenuItem {
  label: string;
  icon: LucideIcon;
  color: string;
  /** Sound switches work while the cards are moving. */
  always?: boolean;
  /** Set apart at the end of the menu. */
  last?: boolean;
  testID: string;
  onSelect: () => void;
}

const chance = (value: number) => `${Math.round(value * 100)}%`;

const IconButton: React.FC<{
  label: string;
  testID: string;
  disabled?: boolean;
  onPress: () => void;
  children: React.ReactNode;
}> = ({ label, testID, disabled, onPress, children }) => (
  <Pressable
    testID={testID}
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={{ disabled }}
    disabled={disabled}
    onPress={onPress}
    hitSlop={4}
    style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.7 }, disabled && { opacity: 0.4 }]}
  >
    {children}
  </Pressable>
);

/** Turn, journey progress, heat and tools in one bar. */
export const GameHeader: React.FC<GameHeaderProps> = ({
  player,
  round,
  targetRounds,
  journeyPhase,
  intimacyPercent,
  luxuryPercent,
  garmentsLeft,
  heatLevel,
  oddsAreForOpenCard,
  drawProbabilities,
  luxuryProbabilities,
  difficultyBoostActive,
  doubleNext,
  blindfoldNext = false,
  tableRule = null,
  streak = 0,
  locked,
  isMuted,
  hasSound,
  isMusicOn,
  hasMusic,
  hapticsOn,
  coupleName,
  onToggleMute,
  onToggleMusic,
  onToggleHaptics,
  onOpenRules,
  onOpenCollection,
  onOpenSummary,
  onOpenAccount,
  onHide,
  onPause,
  onEnd,
  progressRef,
  toolsRef,
}) => {
  const [showOdds, setShowOdds] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const darkRoom = useDarkRoom();
  const small = useSmallPrint();

  const standard = journeyPhase === 'standard' || journeyPhase === 'position_consent';
  // While the couple decides about the Position deck, the next card is already one of its cards.
  const standardOdds = journeyPhase === 'standard';
  const percent = standard ? intimacyPercent : luxuryPercent;
  const previousRef = useRef({ percent, standard });
  const [gain, setGain] = useState<{ id: number; amount: number } | null>(null);
  useEffect(() => {
    const previous = previousRef.current;
    previousRef.current = { percent, standard };
    const amount = percent - previous.percent;
    if (amount <= 0 || previous.standard !== standard) {
      setGain(null);
      return;
    }
    const id = Date.now();
    setGain({ id, amount });
    const timeout = setTimeout(() => setGain((current) => (current?.id === id ? null : current)), 1600);
    return () => clearTimeout(timeout);
  }, [percent, standard]);

  // "Bịt mắt" and "×2" for the next card: they take the place of the hint (as on the web).
  const nextCardChips = [
    blindfoldNext && standard ? <Text key="blindfold" style={styles.double}>Bịt mắt lá kế</Text> : null,
    doubleNext && standardOdds ? <Text key="double" style={styles.double}>×2 lá kế</Text> : null,
  ].filter(Boolean);
  const progressHint = describeProgressHint(
    !standard ? 'position' : journeyPhase === 'position_consent' ? 'consent' : 'standard',
    percent,
    garmentsLeft,
  );
  const finalChance = luxuryProbabilities?.finalCardChance ?? 0;
  const menuItems: MenuItem[] = [
    ...(hasSound
      ? [{ label: isMuted ? 'Bật âm thanh' : 'Tắt âm thanh', icon: isMuted ? VolumeX : Volume2, color: isMuted ? '#d4d4d4' : '#fde68a', always: true, testID: 'menu-sound', onSelect: onToggleMute }]
      : []),
    ...(hasMusic
      ? [{ label: isMusicOn ? 'Tắt nhạc nền' : 'Bật nhạc nền', icon: Music, color: isMusicOn ? '#fde68a' : '#d4d4d4', always: true, testID: 'menu-music', onSelect: onToggleMusic }]
      : []),
    ...(hapticsOn === null
      ? []
      : [{ label: hapticsOn ? 'Tắt rung' : 'Bật rung', icon: hapticsOn ? Vibrate : VibrateOff, color: hapticsOn ? '#fde68a' : '#d4d4d4', always: true, testID: 'menu-haptics', onSelect: onToggleHaptics }]),
    { label: darkRoom ? 'Tắt phòng tối' : 'Phòng tối', icon: Moon, color: darkRoom ? '#fde68a' : '#d4d4d4', always: true, testID: 'menu-dark-room', onSelect: toggleDarkRoom },
    { label: 'Cách chơi', icon: HelpCircle, color: '#fecdd3', testID: 'open-rules', onSelect: onOpenRules },
    { label: 'Bộ sưu tập', icon: BookOpen, color: '#fde68a', testID: 'menu-collection', onSelect: onOpenCollection },
    { label: 'Thống kê ván', icon: BarChart3, color: '#fecdd3', testID: 'menu-summary', onSelect: onOpenSummary },
    ...(onOpenAccount
      ? [{ label: coupleName ? `Tài khoản · ${coupleName}` : 'Tài khoản', icon: ShieldCheck, color: '#6ee7b7', testID: 'menu-account', onSelect: onOpenAccount }]
      : []),
    { label: 'Kết thúc ván', icon: Flag, color: '#e5e5e5', last: true, testID: 'menu-end', onSelect: onEnd },
  ];

  return (
    <View style={styles.header}>
      <View style={styles.turn}>
        <Text style={styles.avatar}>{player.avatar}</Text>
        <View style={styles.turnText}>
          <Text style={styles.playerName} numberOfLines={1}>{player.name}</Text>
          <Text style={[styles.round, small(12)]} numberOfLines={1}>
            Lượt {round}{targetRounds ? ` / ${targetRounds}` : ''}
            {/* Chuỗi lửa (utils/surprises.ts): cards done in a row, from two on. */}
            {streak >= 2 && (
              <Text testID="header-streak" style={styles.streak} accessibilityLabel={fillSurpriseText(SURPRISE_TEXT.streakLabel, { n: streak })}>
                {' · '}{fillSurpriseText(SURPRISE_TEXT.streakChip, { n: streak })}
              </Text>
            )}
          </Text>
        </View>
      </View>

      <View ref={progressRef} collapsable={false} style={styles.progress} accessibilityLabel={`${standard ? 'Tim Hồng' : 'Bộ Tư thế'} ${percent} phần trăm`}>
        <View style={styles.progressRow}>
          <Heart size={16} color={standard ? '#fda4af' : '#f0d7ff'} fill={standard ? 'rgba(244,63,94,0.8)' : 'rgba(215,177,255,0.4)'} />
          <Text style={styles.progressLabel} numberOfLines={1}>{standard ? 'Tim Hồng' : 'Bộ Tư thế'}</Text>
          {tableRule && standard ? (
            <Text testID="table-rule" style={[styles.progressHint, styles.rule, small(12)]} numberOfLines={1}>Luật: {tableRule.text}</Text>
          ) : nextCardChips.length > 0 ? (
            // What the next card brings says more than the hint, and there is no room for both.
            <View style={styles.chips}>{nextCardChips}</View>
          ) : (
            <Text testID="progress-hint" style={[styles.progressHint, small(12)]} numberOfLines={1}>{progressHint}</Text>
          )}
          <View style={styles.progressEnd}>
            {gain && (
              <Animated.Text key={gain.id} entering={ZoomIn.duration(300)} exiting={FadeOut.duration(200)} style={[styles.gain, !standard && styles.gainLuxury]}>
                +{gain.amount}%
              </Animated.Text>
            )}
            {tableRule && standard && <Text style={styles.double}>còn {tableRule.turnsLeft} lượt</Text>}
            {tableRule && standard && nextCardChips}
            <Text style={[styles.percent, !standard && { color: '#f1d6ff' }]}>{percent}%</Text>
          </View>
        </View>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${intimacyPercent}%`, backgroundColor: '#f9a8d4', opacity: standard ? 1 : 0.25 }]} />
          {!standard && <View style={[styles.fill, { width: `${luxuryPercent}%`, backgroundColor: '#d7b1ff' }]} />}
        </View>
      </View>

      <Pressable
        testID="odds"
        accessibilityRole="button"
        accessibilityLabel={`Độ nóng ${heatLevel} trên 5${!standard ? `, Have Sex ${chance(finalChance)}` : difficultyBoostActive ? ', đang tăng khó' : ''}. Chạm để xem tỉ lệ rút bài`}
        onPress={() => setShowOdds(true)}
        style={({ pressed }) => [styles.heat, pressed && { opacity: 0.75 }]}
      >
        <View style={styles.pips}>
          <Flame size={14} color={standard ? '#fcd34d' : '#d7b1ff'} />
          {[1, 2, 3, 4, 5].map((pip) => (
            <View
              key={pip}
              style={[styles.pip, { backgroundColor: pip > heatLevel ? 'rgba(255,255,255,0.15)' : standard ? '#fb923c' : '#d7b1ff' }]}
            />
          ))}
        </View>
        <View style={styles.heatNote}>
          <Info size={11} color="#d4d4d4" />
          <Text style={[styles.heatText, small(12)]} numberOfLines={1}>
            {!standard ? `Have Sex ${chance(finalChance)}` : difficultyBoostActive ? 'Tăng khó +1' : 'Độ nóng'}
          </Text>
        </View>
      </Pressable>

      <View ref={toolsRef} collapsable={false} style={styles.tools}>
        {onHide && (
          <IconButton testID="hide" label="Ẩn nhanh" onPress={onHide}>
            <EyeOff size={18} color="#a7f3d0" />
          </IconButton>
        )}
        <IconButton testID="pause" label="Tạm dừng" disabled={locked} onPress={onPause}>
          <Pause size={18} color="#bae6fd" />
        </IconButton>
        <IconButton testID="menu" label="Thêm" onPress={() => setShowMenu(true)}>
          <Ellipsis size={18} color="#f5f5f5" />
        </IconButton>
      </View>

      <AppModal visible={showOdds} onRequestClose={() => setShowOdds(false)} dismissOnBackdrop backdropColor="rgba(0,0,0,0.6)">
        {/* Scrolls on a phone held sideways: the help made it taller than the screen. */}
        <ScrollView testID="odds-sheet" style={styles.sheet} contentContainerStyle={styles.sheetContent}>
          <View style={styles.helpBlock}>
            <Text style={styles.sheetTitle}>Độ nóng</Text>
            <Text style={styles.helpText}>{standard ? HEAT_HELP_TEXT : POSITION_HEAT_HELP_TEXT}</Text>
          </View>
          <Text style={styles.sheetTitle}>{oddsAreForOpenCard ? 'Tỉ lệ lúc rút lá này' : 'Tỉ lệ của lá kế tiếp'}</Text>
          {standardOdds && (
            <View style={styles.typeRow}>
              <View style={[styles.typeCell, { backgroundColor: 'rgba(59,130,246,0.12)' }]}>
                <Text style={[styles.cellLabel, { color: '#bfdbfe' }]}>Sự thật</Text>
                <Text style={[styles.cellValue, { color: '#dbeafe' }]}>{chance(drawProbabilities.types.truth)}</Text>
              </View>
              <View style={[styles.typeCell, { backgroundColor: 'rgba(244,63,94,0.12)' }]}>
                <Text style={[styles.cellLabel, { color: '#fecdd3' }]}>Thử thách</Text>
                <Text style={[styles.cellValue, { color: '#ffe4e6' }]}>{chance(drawProbabilities.types.dare)}</Text>
              </View>
            </View>
          )}
          <View style={styles.starRow}>
            {(standardOdds ? DIFFICULTY_STARS : POSITION_DIFFICULTY_STARS).map((star) => {
              const value = standardOdds
                ? drawProbabilities.stars[star as keyof typeof drawProbabilities.stars]
                : luxuryProbabilities?.stars[star as keyof NonNullable<typeof luxuryProbabilities>['stars']] ?? 0;
              return (
                <View key={star} style={[styles.starCell, value <= 0 && { opacity: 0.7 }]}>
                  <Text style={styles.cellLabel}>{star}★</Text>
                  <Text style={[styles.starValue, !standardOdds && { color: '#ead2ff' }]}>{chance(value)}</Text>
                </View>
              );
            })}
          </View>
          <View testID="star-help" style={styles.starHelp}>
            <View style={styles.starHelpTitle}>
              <Star size={14} color="#fcd34d" fill="#fcd34d" />
              <Text style={styles.sheetTitle}>{STAR_HELP_TITLE}</Text>
            </View>
            <Text style={styles.helpText}>{STAR_EARN_TEXT}</Text>
            {STAR_USES.map((use) => (
              <View key={use} style={styles.starUse}>
                <Text style={styles.starUseDot}>·</Text>
                <Text style={styles.starUseText}>{use}</Text>
              </View>
            ))}
          </View>
          <Pressable testID="odds-close" accessibilityRole="button" onPress={() => setShowOdds(false)} style={styles.sheetClose}>
            <Text style={styles.sheetCloseText}>Đóng</Text>
          </Pressable>
        </ScrollView>
      </AppModal>

      <AppModal
        visible={showMenu}
        onRequestClose={() => setShowMenu(false)}
        dismissOnBackdrop
        backdropColor="rgba(0,0,0,0.5)"
        contentContainerStyle={styles.menuArea}
      >
        <ScrollView style={styles.menu} contentContainerStyle={{ padding: 6 }}>
          {menuItems.map((item) => {
            const Icon = item.icon;
            const disabled = locked && !item.always;
            return (
              <Pressable
                key={item.label}
                testID={item.testID}
                accessibilityRole="menuitem"
                accessibilityState={{ disabled }}
                disabled={disabled}
                onPress={() => {
                  setShowMenu(false);
                  item.onSelect();
                }}
                style={({ pressed }) => [styles.menuItem, item.last && styles.menuItemLast, pressed && { backgroundColor: 'rgba(255,255,255,0.06)' }, disabled && { opacity: 0.4 }]}
              >
                <Icon size={17} color={item.color} />
                <Text style={styles.menuText} numberOfLines={1}>{item.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </AppModal>
    </View>
  );
};

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46 },
  turn: { flexDirection: 'row', alignItems: 'center', gap: 6, width: 132 },
  avatar: { fontSize: 22 },
  turnText: { flex: 1 },
  playerName: { fontFamily: FONTS.serifBold, fontSize: 16, color: '#fff' },
  round: { fontFamily: FONTS.bodyRegular, fontSize: 12, color: '#d4d4d4' },
  streak: { fontFamily: FONTS.bodyBold, color: '#fdba74' },
  progress: { flex: 1, minWidth: 120 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  progressLabel: { fontFamily: FONTS.bodySemiBold, fontSize: 13, color: '#f5f5f5', flexShrink: 0 },
  progressHint: { fontFamily: FONTS.bodyRegular, fontSize: 12, color: '#d4d4d4', flexShrink: 1, minWidth: 0 },
  chips: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1, minWidth: 0 },
  progressEnd: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 6 },
  gain: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
    color: '#fff1f2',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
    overflow: 'hidden',
    backgroundColor: 'rgba(244,63,94,0.3)',
  },
  gainLuxury: { color: '#f4e8ff', backgroundColor: 'rgba(215,177,255,0.25)' },
  rule: { fontFamily: FONTS.bodySemiBold, color: '#fef3c7' },
  double: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
    color: '#fef3c7',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
    overflow: 'hidden',
    backgroundColor: 'rgba(252,211,77,0.2)',
  },
  percent: { fontFamily: FONTS.bodyBold, fontSize: 16, color: '#ffe4e6', fontVariant: ['tabular-nums'] },
  track: {
    height: 9,
    marginTop: 3,
    borderRadius: 999,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 999 },
  heat: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  pips: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  pip: { width: 11, height: 5, borderRadius: 3 },
  heatNote: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 3 },
  heatText: { fontFamily: FONTS.bodyRegular, fontSize: 12, color: '#d4d4d4' },
  tools: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  sheet: {
    flexGrow: 0,
    width: '100%',
    maxWidth: 380,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: '#171014',
  },
  sheetContent: { padding: 16, gap: 10 },
  sheetTitle: { fontFamily: FONTS.bodySemiBold, fontSize: 14, color: '#fff' },
  helpBlock: { gap: 4 },
  helpText: { fontFamily: FONTS.bodyRegular, fontSize: 12, lineHeight: 18, color: '#d4d4d4' },
  starHelp: { gap: 4, paddingTop: 10, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' },
  starHelpTitle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  starUse: { flexDirection: 'row', gap: 6 },
  starUseDot: { fontFamily: FONTS.bodyBold, fontSize: 12, lineHeight: 18, color: '#fcd34d' },
  starUseText: { flex: 1, fontFamily: FONTS.bodyRegular, fontSize: 12, lineHeight: 18, color: '#e5e5e5' },
  typeRow: { flexDirection: 'row', gap: 8 },
  typeCell: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 12 },
  cellLabel: { fontFamily: FONTS.bodyRegular, fontSize: 12, color: '#d4d4d4' },
  cellValue: { fontFamily: FONTS.bodyBold, fontSize: 18 },
  starRow: { flexDirection: 'row', gap: 4 },
  starCell: { flex: 1, alignItems: 'center' },
  starValue: { fontFamily: FONTS.bodyBold, fontSize: 14, color: '#fde68a' },
  sheetClose: { alignSelf: 'flex-end', minHeight: 40, justifyContent: 'center', paddingHorizontal: 14 },
  sheetCloseText: { fontFamily: FONTS.bodySemiBold, fontSize: 13, color: '#fde68a' },
  menuArea: { alignItems: 'flex-end', justifyContent: 'flex-start' },
  menu: {
    flexGrow: 0,
    width: 240,
    marginTop: 44,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: '#171014',
  },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingHorizontal: 12, borderRadius: 12 },
  menuItemLast: { marginTop: 4, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)', borderTopLeftRadius: 0, borderTopRightRadius: 0 },
  menuText: { fontFamily: FONTS.bodyRegular, fontSize: 14, color: '#f5f5f5', flex: 1 },
});
