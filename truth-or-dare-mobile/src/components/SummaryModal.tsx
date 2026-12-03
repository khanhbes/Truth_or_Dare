/**
 * The summary: in the middle of a game ("Thống kê ván này", back to the table) and at its end
 * ("Tổng kết cuộc chơi": the same game again after the 18+ tick, a new Setup, or the first
 * screen). Same words and numbers as the web's
 * SummaryModal, laid out for a landscape phone: the head and the buttons stay in place, the
 * numbers between them scroll when the screen is low.
 */
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { BookHeart, CheckCircle2, Heart, RotateCcw, Shirt, Star, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type {
  ClothingRemovalEvent,
  GameEndReason,
  JourneyPhase,
  OutfitState,
  Player,
  PlayerRewardState,
  PositionSessionStats,
  RewardEvent,
} from '@/shared/types';
import { getPresentGarmentSlots } from '@/shared/utils/wardrobe';
import { REPLAY_TEXT } from '@/shared/data/gameOptions';
import { FONTS } from '@/theme';
import { AppModal } from './AppModal';
import { ConsentCheck } from './ConsentCheck';
import { ConfirmDialog } from './game/ConfirmDialog';
import { TableButton } from './game/TableButton';
import { TABLE } from './game/tableStyles';

export interface SummaryModalProps {
  visible: boolean;
  player1: Player;
  player2: Player;
  totalRounds: number;
  favoritesCount: number;
  outfitStates?: [OutfitState, OutfitState];
  removalEvents?: ClothingRemovalEvent[];
  intimacyPercent?: number;
  luxuryIntimacyPercent?: number;
  positionSessionStats?: PositionSessionStats;
  journeyPhase?: JourneyPhase;
  playerRewards?: [PlayerRewardState, PlayerRewardState];
  rewardEvents?: RewardEvent[];
  /** To Setup for a new game. */
  onRestart: () => void;
  /** After a finished game: the same couple and setup again, once they ticked 18+. */
  onReplay?: () => void;
  onClose: () => void;
  onHome?: () => void;
  /** The game is over: no going back to the table. */
  terminal?: boolean;
  endReason?: GameEndReason | null;
  /** The closing ritual kept this game in the journal. */
  journalSaved?: boolean;
  /** Cards the couple marked in this game ("Không hợp với tụi mình", "Lá này có lỗi"). */
  markedCount?: number;
}

const ENDING_COPY: Record<GameEndReason, string> = {
  have_sex: 'Trọn hành trình! Lá cuối chỉ là gợi ý, tùy hai bạn.',
  pink_complete: 'Tim Hồng đã đầy. Dừng ở đây cũng là một cái kết đẹp.',
  no_cards: 'Hết lá hợp với ván này. Ôm nhau một cái nhé.',
  manual: 'Cảm ơn hai bạn đã dành thời gian cho nhau.',
};

const getInitialGarmentCount = (outfitState: OutfitState) =>
  Object.values(outfitState.initial.garments).filter(Boolean).length;

const getRemovalCount = (
  events: ClothingRemovalEvent[] | undefined,
  targetPlayerIndex: 0 | 1,
  source: ClothingRemovalEvent['source'],
) => events?.filter(
  (event) => event.targetPlayerIndex === targetPlayerIndex && event.source === source && event.action !== 'transferred',
).length ?? 0;

/** Two columns from this panel width; one below it. */
const WIDE = 600;

export const SummaryModal: React.FC<SummaryModalProps> = ({
  visible,
  player1,
  player2,
  totalRounds,
  favoritesCount,
  outfitStates,
  removalEvents,
  intimacyPercent,
  luxuryIntimacyPercent = 0,
  positionSessionStats = { drawn: 0, opened: 0, completed: 0, skipped: 0 },
  journeyPhase,
  playerRewards,
  rewardEvents = [],
  onRestart,
  onReplay,
  onClose,
  onHome,
  terminal = false,
  endReason,
  journalSaved = false,
  markedCount = 0,
}) => {
  const [confirmRestart, setConfirmRestart] = useState(false);
  // "Chơi lại như cũ" asks for the 18+ tick again, every game. The tick only shows once the game is
  // over, and every way out of that summary leaves the game screen, so it never carries over.
  const [consent, setConsent] = useState(false);
  const [consentAttention, setConsentAttention] = useState(false);
  const [consentNudge, setConsentNudge] = useState(0);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  if (!visible) return null;

  const handleReplay = () => {
    if (!consent) {
      setConsentAttention(true);
      setConsentNudge((count) => count + 1);
      return;
    }
    onReplay?.();
  };

  const panelWidth = Math.min(760, width - insets.left - insets.right - 24);
  const panelHeight = height - insets.top - insets.bottom - 16;
  const wide = panelWidth >= WIDE;

  const totalCompleted = player1.completedCount + player2.completedCount;
  const legacyIntimacyScore = Math.min(100, Math.round((totalCompleted / Math.max(1, totalRounds)) * 100));
  const intimacyScore = intimacyPercent ?? legacyIntimacyScore;
  const swapCount = Math.floor((removalEvents?.filter((event) => event.action === 'transferred').length ?? 0) / 2);

  let intimacyBadge = 'Gắn kết nhẹ nhàng 🌸';
  if (journeyPhase === 'final') intimacyBadge = 'Hành trình trọn vẹn 💞';
  else if (journeyPhase === 'position') intimacyBadge = 'Đã mở Bộ Tư thế ✨';
  else if (intimacyScore > 75) intimacyBadge = 'Nồng nhiệt 💋';
  else if (intimacyScore > 40) intimacyBadge = 'Thân mật đắm say 🔥';
  const totalRemoved = ([0, 1] as const).reduce<number>((sum, index) => {
    const state = outfitStates?.[index];
    return state ? sum + Math.max(0, getInitialGarmentCount(state) - getPresentGarmentSlots(state).length) : sum;
  }, 0);

  // A purchase from the shared wallet may be paid by both: one purchase, two events.
  const purchases = (kind: RewardEvent['kind']): number =>
    new Set(rewardEvents.filter((event) => event.kind === kind).map((event) => event.timestamp)).size;
  const sharedSpending = ([
    ['đổi lá Tư thế', purchases('position_reroll')],
    ['rút 2 chọn 1', purchases('position_pair')],
    ['chọn nhóm', purchases('position_family')],
    ['lật lá cuối', purchases('final_card_flips')],
  ] as const).flatMap(([label, count]) => (count > 0 ? [`${label} ${count} lần`] : []));
  const eventStars = rewardEvents
    .filter((event) => event.kind === 'event_stars' && event.playerIndex === 0)
    .reduce((sum, event) => sum + event.amount, 0);
  // Biến tấu: the blindfold and the dice reward one player, a kept rule both.
  const remixStars = ([0, 1] as const).map((playerIndex) => rewardEvents
    .filter((event) => event.kind === 'remix_stars' && event.playerIndex === playerIndex)
    .reduce((sum, event) => sum + event.amount, 0));
  // Quà & bất ngờ: golden cards, gifts, the wheel, chains and bets.
  const surpriseStars = ([0, 1] as const).map((playerIndex) => rewardEvents
    .filter((event) => event.kind === 'surprise_stars' && event.playerIndex === playerIndex)
    .reduce((sum, event) => sum + event.amount, 0));

  const renderRewards = (playerIndex: 0 | 1) => {
    const reward = playerRewards?.[playerIndex];
    if (!reward) return null;
    const extras = [
      reward.rerollsUsed > 0 ? `đổi bài ${reward.rerollsUsed} lần` : null,
      reward.difficultyBoostsUsed > 0 ? `tăng khó ${reward.difficultyBoostsUsed} lần` : null,
    ].filter(Boolean);
    return (
      <View style={styles.playerPart}>
        <View style={styles.line}>
          <Star size={15} color="#fcd34d" fill="rgba(252,211,77,0.2)" />
          <Text style={styles.lineText}>
            Kiếm <Text style={styles.gold}>{reward.totalStarsEarned}★</Text>, còn <Text style={styles.gold}>{reward.starBalance}★</Text>
          </Text>
        </View>
        {extras.length > 0 && <Text style={styles.note}>Đã {extras.join(', ')}</Text>}
      </View>
    );
  };

  const renderOutfit = (playerIndex: 0 | 1) => {
    const outfitState = outfitStates?.[playerIndex];
    if (!outfitState) return null;
    const initialCount = getInitialGarmentCount(outfitState);
    const removedCount = Math.max(0, initialCount - getPresentGarmentSlots(outfitState).length);
    const penaltyRemovalCount = getRemovalCount(removalEvents, playerIndex, 'penalty');
    return (
      <View style={styles.playerPart}>
        <View style={styles.line}>
          <Shirt size={15} color="#fda4af" />
          <Text style={styles.lineText}>
            Đã cởi <Text style={styles.rose}>{removedCount}/{initialCount}</Text> món
          </Text>
        </View>
        <View style={styles.bar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {Array.from({ length: initialCount }, (_, index) => (
            <View key={index} style={[styles.barPiece, index < removedCount && styles.barPieceOn]} />
          ))}
        </View>
        {penaltyRemovalCount > 0 && <Text style={styles.note}>{penaltyRemovalCount} món do bỏ lượt</Text>}
      </View>
    );
  };

  const numbers = (
    <View style={[styles.block, wide && styles.column]}>
      <View style={styles.hearts}>
        <View style={[styles.heart, styles.heartPink]}>
          <Text style={[styles.heartLabel, { color: '#ffe4e6' }]}>Tim Hồng</Text>
          <Text style={[styles.heartValue, { color: '#ffe4e6' }]}>{intimacyScore}%</Text>
        </View>
        <View style={[styles.heart, styles.heartLuxury]}>
          <Text style={[styles.heartLabel, { color: '#ede9fe' }]}>Tim Luxury</Text>
          <Text style={[styles.heartValue, { color: '#ede9fe' }]}>{luxuryIntimacyPercent}%</Text>
        </View>
      </View>
      <Text style={styles.badge}>{intimacyBadge}</Text>
      <View style={styles.stats}>
        {([
          ['Lá hoàn thành', totalCompleted, 'rgba(255,255,255,0.06)'],
          ['Món đã cởi', totalRemoved, 'rgba(244,63,94,0.1)'],
          ['Tư thế đã làm', positionSessionStats.completed, 'rgba(139,92,246,0.1)'],
        ] as const).map(([label, value, tone]) => (
          <View key={label} style={[styles.stat, { backgroundColor: tone }]} accessible accessibilityLabel={`${label}: ${value}`}>
            <Text style={styles.statLabel}>{label}</Text>
            <Text style={styles.statValue}>{value}</Text>
          </View>
        ))}
      </View>
      {swapCount > 0 && <Text style={styles.fact}>Hai bạn đã đổi đồ cho nhau {swapCount} lần.</Text>}
      {eventStars > 0 && (
        <Text style={styles.fact}>Đoán trùng ý nhau: <Text style={styles.gold}>+{eventStars}★</Text> mỗi người.</Text>
      )}
      {remixStars.some((stars) => stars > 0) && (
        <Text style={styles.fact}>Sự kiện Biến tấu: {player1.name} <Text style={styles.gold}>+{remixStars[0]}★</Text> · {player2.name} <Text style={styles.gold}>+{remixStars[1]}★</Text>.</Text>
      )}
      {surpriseStars.some((stars) => stars > 0) && (
        <Text testID="summary-surprises" style={styles.fact}>Quà & bất ngờ: {player1.name} <Text style={styles.gold}>+{surpriseStars[0]}★</Text> · {player2.name} <Text style={styles.gold}>+{surpriseStars[1]}★</Text>.</Text>
      )}
      {markedCount > 0 && (
        <Text testID="summary-marked" style={styles.fact}>Hai bạn đã đánh dấu {markedCount} lá trong ván này. Lá không hợp sẽ ít ra hơn ở các ván sau.</Text>
      )}
      {sharedSpending.length > 0 && <Text style={styles.fact}>Ví chung: {sharedSpending.join(', ')}.</Text>}
    </View>
  );

  const people = (
    <View style={[styles.peopleColumn, wide && styles.column]}>
      <View style={styles.people}>
        {([0, 1] as const).map((index) => {
          const player = index === 0 ? player1 : player2;
          return (
            <View key={index} style={[styles.player, { borderColor: index === 0 ? 'rgba(251,113,133,0.3)' : 'rgba(251,191,36,0.3)' }]}>
              <Text style={styles.playerName} numberOfLines={1}>{player.avatar} {player.name}</Text>
              <View style={styles.line}>
                <CheckCircle2 size={15} color="#6ee7b7" />
                <Text style={styles.lineText}>{player.completedCount} lá hoàn thành</Text>
              </View>
              {renderRewards(index)}
              {renderOutfit(index)}
            </View>
          );
        })}
      </View>
      {favoritesCount > 0 && (
        <View style={[styles.line, styles.favorites]}>
          <Heart size={15} color="#f43f5e" fill="#f43f5e" />
          <Text style={styles.lineText}>{favoritesCount} lá trong mục yêu thích</Text>
        </View>
      )}
    </View>
  );

  return (
    <AppModal visible onRequestClose={terminal ? (onHome ?? (() => undefined)) : onClose} backdropColor="rgba(0,0,0,0.82)">
      <View style={[styles.panel, { width: panelWidth, maxHeight: panelHeight }]} accessibilityViewIsModal>
        <View style={styles.head}>
          <Text style={styles.title} accessibilityRole="header">
            {terminal ? 'Tổng kết cuộc chơi' : 'Thống kê ván này'}
          </Text>
          <Text style={styles.description}>
            {terminal ? ENDING_COPY[endReason ?? 'manual'] : 'Chặng đường hai bạn đã đi cùng nhau.'}
          </Text>
          {journalSaved && (
            <View testID="journal-saved" style={styles.saved}>
              <BookHeart size={15} color="#a7f3d0" />
              <Text style={styles.savedText}>Đã lưu vào nhật ký.</Text>
            </View>
          )}
          {!terminal && (
            <Pressable
              testID="summary-close"
              accessibilityRole="button"
              accessibilityLabel="Đóng thống kê"
              onPress={onClose}
              hitSlop={4}
              style={({ pressed }) => [styles.close, pressed && { backgroundColor: 'rgba(255,255,255,0.08)' }]}
            >
              <X size={20} color="#d4d4d4" />
            </Pressable>
          )}
        </View>

        <ScrollView
          style={styles.body}
          contentContainerStyle={[styles.bodyContent, wide && styles.bodyWide]}
          persistentScrollbar
          indicatorStyle="white"
        >
          {numbers}
          {people}
        </ScrollView>

        {/* While a game is running, going back to it is the main choice. */}
        <View style={styles.actions}>
          {terminal && onReplay ? (
            <View style={[styles.replay, !wide && styles.replayNarrow]}>
              <ConsentCheck
                compact
                checked={consent}
                attention={consentAttention}
                nudge={consentNudge}
                onChange={(checked) => {
                  setConsent(checked);
                  if (checked) setConsentAttention(false);
                }}
                style={wide ? styles.flex : undefined}
              />
              <View style={[styles.replayButtons, wide && styles.replayButtonsWide]}>
                <TableButton
                  testID="replay-again"
                  variant="primary"
                  icon={<RotateCcw size={17} color="#171717" />}
                  label={REPLAY_TEXT.again}
                  accessibilityHint={consent ? undefined : 'Cần đánh dấu ô xác nhận 18+ trước'}
                  onPress={handleReplay}
                  style={!consent && styles.waiting}
                />
                <View style={styles.replayRow}>
                  <TableButton testID="replay-change" label={REPLAY_TEXT.change} onPress={onRestart} style={styles.flex} />
                  <TableButton testID="summary-home" variant="quiet" label="Về trang đầu" onPress={() => onHome?.()} style={styles.flex} />
                </View>
              </View>
            </View>
          ) : terminal ? (
            <>
              <TableButton testID="summary-home" label="Về trang đầu" onPress={() => onHome?.()} style={styles.flex} />
              <TableButton
                testID="summary-restart"
                variant="primary"
                icon={<RotateCcw size={17} color="#171717" />}
                label="Ván mới"
                onPress={onRestart}
                style={styles.flex}
              />
            </>
          ) : (
            <>
              <TableButton
                testID="summary-restart"
                icon={<RotateCcw size={17} color="#e5e5e5" />}
                label="Bỏ ván, chơi lại"
                onPress={() => setConfirmRestart(true)}
                style={styles.flex}
              />
              <TableButton testID="summary-continue" variant="primary" label="Chơi tiếp" onPress={onClose} style={styles.flex} />
            </>
          )}
        </View>
      </View>
      {confirmRestart && (
        <ConfirmDialog
          icon={<RotateCcw size={20} color="#fecdd3" />}
          title="Bỏ ván đang chơi?"
          description="Tim Hồng, sao và trang phục của ván sẽ mất. Lá đã mở vẫn giữ."
          confirmLabel="Bỏ ván này"
          cancelLabel="Chơi tiếp"
          onCancel={() => setConfirmRestart(false)}
          onConfirm={() => {
            setConfirmRestart(false);
            onRestart();
          }}
        />
      )}
    </AppModal>
  );
};

const styles = StyleSheet.create({
  panel: {
    overflow: 'hidden',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(252,211,77,0.45)',
    backgroundColor: '#1c0c13',
  },
  head: { alignItems: 'center', gap: 2, paddingTop: 12, paddingBottom: 8, paddingHorizontal: 56 },
  title: { fontFamily: FONTS.serifBold, fontSize: 22, color: TABLE.amber, textAlign: 'center' },
  description: { fontFamily: FONTS.bodyRegular, fontSize: 13, lineHeight: 19, color: '#ffe4e6', textAlign: 'center', maxWidth: 520 },
  saved: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  savedText: { fontFamily: FONTS.bodySemiBold, fontSize: 13, color: '#a7f3d0' },
  close: { position: 'absolute', right: 8, top: 8, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  body: { flexShrink: 1, minHeight: 0 },
  bodyContent: { gap: 10, paddingHorizontal: 16, paddingBottom: 12 },
  bodyWide: { flexDirection: 'row', alignItems: 'flex-start' },
  column: { flex: 1 },
  block: {
    gap: 8,
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(251,113,133,0.3)',
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
  },
  hearts: { flexDirection: 'row', gap: 8, alignSelf: 'stretch' },
  heart: { flex: 1, alignItems: 'center', paddingVertical: 6, borderRadius: 12 },
  heartPink: { backgroundColor: 'rgba(244,63,94,0.1)' },
  heartLuxury: { backgroundColor: 'rgba(167,139,250,0.1)' },
  heartLabel: { fontFamily: FONTS.bodyMedium, fontSize: 13 },
  heartValue: { fontFamily: FONTS.serifBold, fontSize: 24 },
  badge: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 13,
    color: '#ffe4e6',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(251,113,133,0.45)',
    backgroundColor: 'rgba(76,5,25,0.8)',
    overflow: 'hidden',
  },
  stats: { flexDirection: 'row', gap: 6, alignSelf: 'stretch' },
  stat: { flex: 1, alignItems: 'center', paddingVertical: 6, paddingHorizontal: 2, borderRadius: 10 },
  statLabel: { fontFamily: FONTS.bodyRegular, fontSize: 12, color: '#e5e5e5', textAlign: 'center' },
  statValue: { fontFamily: FONTS.bodyBold, fontSize: 18, color: '#fff' },
  fact: { fontFamily: FONTS.bodyRegular, fontSize: 13, lineHeight: 19, color: '#e5e5e5', textAlign: 'center' },
  peopleColumn: { gap: 8 },
  people: { flexDirection: 'row', gap: 8 },
  player: {
    flex: 1,
    minWidth: 0,
    gap: 4,
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  playerName: { fontFamily: FONTS.bodySemiBold, fontSize: 16, color: '#fff' },
  playerPart: { gap: 4, marginTop: 4, paddingTop: 6, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  lineText: { flexShrink: 1, fontFamily: FONTS.bodyRegular, fontSize: 13, lineHeight: 18, color: '#e5e5e5' },
  gold: { fontFamily: FONTS.bodyBold, color: '#fde68a' },
  rose: { fontFamily: FONTS.bodyBold, color: '#ffe4e6' },
  note: { fontFamily: FONTS.bodyRegular, fontSize: 12, lineHeight: 17, color: '#d4d4d4' },
  bar: { flexDirection: 'row', gap: 3 },
  barPiece: { flex: 1, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.1)' },
  barPieceOn: { backgroundColor: '#fb7185' },
  favorites: { justifyContent: 'center' },
  actions: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
  },
  flex: { flex: 1 },
  // The 18+ tick beside "Chơi lại như cũ", as in Setup; stacked on a narrow panel.
  replay: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  replayNarrow: { flexDirection: 'column', alignItems: 'stretch' },
  replayButtons: { gap: 6 },
  replayButtonsWide: { width: '46%' },
  replayRow: { flexDirection: 'row', gap: 6 },
  waiting: { opacity: 0.8 },
});
