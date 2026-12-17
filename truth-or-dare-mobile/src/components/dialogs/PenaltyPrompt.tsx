/**
 * PenaltyPrompt — asked when a card is skipped: how the two count this turn.
 * Same choices and words as the web (truth-or-dare-for-couples/src/components/PenaltyPrompt.tsx).
 */
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ArrowLeft, Dices, Feather, ShieldCheck, Shirt, SkipForward, ThumbsDown, X } from 'lucide-react-native';
import { AppModal } from '../AppModal';
import type { CardType } from '@/shared/types';
import { CARD_FEEDBACK_TEXT } from '@/shared/utils/cardFeedback';
import { PENALTY_OFF_TEXT, RIGHT_TO_REFUSE_TEXT, penaltyNoGarmentText, penaltyQuestionText } from '@/shared/data/tableCopy';
import { SURPRISE_TEXT } from '@/shared/data/surpriseCopy';
import { FONTS } from '@/theme';

interface PenaltyPromptProps {
  visible: boolean;
  playerName: string;
  playerAvatar: string;
  cardType: CardType;
  penaltyEnabled: boolean;
  canRemoveGarment: boolean;
  /** Shown instead of the garment option when the clothing penalty is temporarily locked. */
  lockedReason?: string;
  /** The player still has the free swap for an easier card. */
  canChooseLighter: boolean;
  /** The card is marked "Không hợp với tụi mình" (cardFeedback.ts). */
  notForUs?: boolean;
  /** Omitted, the choice is not offered. */
  onToggleNotForUs?: () => void;
  onReturn: () => void;
  onChooseGarment: () => void;
  onChooseLighter: () => void;
  onContinueWithoutPenalty: () => void;
  /**
   * Quà & bất ngờ: "Quay phạt nhẹ" picks a small playful forfeit and returns its words; the turn
   * ends with `onForfeitDone`, which also pays a forfeit that costs stars. Once spun, the prompt
   * cannot go back to the card. Omitted, the choice is not offered.
   */
  onSpinForfeit?: () => string;
  onForfeitDone?: () => void;
}

const Option: React.FC<{ testID: string; icon: React.ReactNode; title: string; note: string; onPress: () => void }> = ({ testID, icon, title, note, onPress }) => (
  <Pressable
    testID={testID}
    accessibilityRole="button"
    onPress={onPress}
    style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
  >
    {icon}
    <Text style={styles.optionTitle}>{title}</Text>
    <Text style={styles.optionNote}>{note}</Text>
  </Pressable>
);

export const PenaltyPrompt: React.FC<PenaltyPromptProps> = ({
  visible,
  playerName,
  playerAvatar,
  cardType,
  penaltyEnabled,
  canRemoveGarment,
  lockedReason,
  canChooseLighter,
  notForUs = false,
  onToggleNotForUs,
  onReturn,
  onChooseGarment,
  onChooseLighter,
  onContinueWithoutPenalty,
  onSpinForfeit,
  onForfeitDone,
}) => {
  const [forfeit, setForfeit] = useState<string | null>(null);
  // A new skip starts without the forfeit of the last one: reset while rendering when the prompt
  // closes, not in an effect (which would render twice).
  const [shownFor, setShownFor] = useState(visible);
  if (visible !== shownFor) {
    setShownFor(visible);
    if (!visible) setForfeit(null);
  }
  if (!visible) return null;
  // Once the forfeit is spun, it is the answer: no going back to the card or spinning again.
  const forfeitSpun = forfeit !== null;
  const back = () => { if (!forfeitSpun) onReturn(); };
  const canChooseGarment = penaltyEnabled && canRemoveGarment && !lockedReason;
  const canSpinForfeit = Boolean(onSpinForfeit && onForfeitDone);
  const reason = penaltyQuestionText(cardType, playerName);
  const note = !penaltyEnabled
    ? PENALTY_OFF_TEXT
    : lockedReason
      ? lockedReason
      : !canRemoveGarment
        ? penaltyNoGarmentText(playerName)
        : null;

  return (
    <AppModal visible onRequestClose={back} backdropColor="rgba(0, 0, 0, 0.85)" dismissOnBackdrop={!forfeitSpun}>
      <View style={styles.card}>
        <ScrollView contentContainerStyle={styles.content}>
          {!forfeitSpun && (
            <Pressable onPress={onReturn} accessibilityRole="button" accessibilityLabel="Quay lại lá bài" hitSlop={8} style={styles.close}>
              <X size={18} color="#a3a3a3" />
            </Pressable>
          )}
          <View style={styles.head}>
            <View style={styles.avatar}><Text style={styles.avatarText}>{playerAvatar}</Text></View>
            <View style={styles.headText}>
              <Text style={styles.title} accessibilityRole="header">Bỏ qua lượt này?</Text>
              <Text style={styles.reason}>{reason}</Text>
            </View>
          </View>
          {forfeit !== null ? (
            <View style={styles.forfeit}>
              <Text testID="forfeit-text" style={styles.forfeitText}>{forfeit}</Text>
              <Pressable
                testID="forfeit-done"
                accessibilityRole="button"
                onPress={() => onForfeitDone?.()}
                style={({ pressed }) => [styles.option, styles.forfeitDone, pressed && styles.optionPressed]}
              >
                <Text style={styles.optionTitle}>{SURPRISE_TEXT.forfeitDone}</Text>
              </Pressable>
            </View>
          ) : (
          <View style={styles.options}>
            <Option
              testID="penalty-none"
              icon={<SkipForward size={20} color="#fde68a" />}
              title="Không phạt"
              note="Bỏ qua lá này, chuyển lượt"
              onPress={onContinueWithoutPenalty}
            />
            {canChooseGarment && (
              <Option
                testID="penalty-garment"
                icon={<Shirt size={20} color="#fecdd3" />}
                title="Bỏ một món đồ"
                note="Chọn món rồi chuyển lượt"
                onPress={onChooseGarment}
              />
            )}
            {canChooseLighter && (
              <Option
                testID="penalty-lighter"
                icon={<Feather size={20} color="#a7f3d0" />}
                title="Lá nhẹ hơn"
                note="Đổi miễn phí, 1 lần mỗi ván"
                onPress={onChooseLighter}
              />
            )}
            {canSpinForfeit && (
              <Option
                testID="penalty-forfeit"
                icon={<Dices size={20} color="#ddd6fe" />}
                title={SURPRISE_TEXT.forfeitButton}
                note={SURPRISE_TEXT.forfeitHint}
                onPress={() => setForfeit(onSpinForfeit?.() ?? null)}
              />
            )}
          </View>
          )}
          {note && <Text style={styles.note}>{note}</Text>}
          {/* Skipping is often when a couple sees a card is not for them. */}
          {onToggleNotForUs && (
            <View style={styles.notForUsBlock}>
              <Pressable
                testID="penalty-not-for-us"
                accessibilityRole="button"
                accessibilityState={{ selected: notForUs }}
                onPress={onToggleNotForUs}
                style={({ pressed }) => [styles.notForUs, notForUs && styles.notForUsOn, pressed && { opacity: 0.8 }]}
              >
                <ThumbsDown size={15} color={notForUs ? '#fcd34d' : '#d4d4d4'} />
                <Text style={[styles.notForUsText, notForUs && styles.notForUsTextOn]}>
                  {notForUs ? CARD_FEEDBACK_TEXT.not_for_us.done : CARD_FEEDBACK_TEXT.not_for_us.label}
                </Text>
              </Pressable>
              {notForUs && <Text style={styles.notForUsNote}>{CARD_FEEDBACK_TEXT.not_for_us.notice}</Text>}
            </View>
          )}
          <View style={styles.safety}>
            <ShieldCheck size={15} color="rgba(167,243,208,0.9)" />
            <Text style={styles.safetyText}>{RIGHT_TO_REFUSE_TEXT}</Text>
          </View>
          {!forfeitSpun && (
            <Pressable onPress={onReturn} accessibilityRole="button" style={styles.back}>
              <ArrowLeft size={15} color="#d4d4d4" />
              <Text style={styles.backText}>Quay lại lá bài</Text>
            </Pressable>
          )}
        </ScrollView>
      </View>
    </AppModal>
  );
};

const styles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 600,
    maxHeight: '100%',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(251,113,133,0.4)',
    backgroundColor: '#160e12',
  },
  content: { padding: 16, gap: 12 },
  notForUsBlock: { alignItems: 'center', gap: 4 },
  notForUs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  notForUsOn: { borderColor: 'rgba(252,211,77,0.5)', backgroundColor: 'rgba(252,211,77,0.15)' },
  notForUsText: { fontFamily: FONTS.bodySemiBold, fontSize: 12, color: '#e5e5e5' },
  notForUsTextOn: { color: '#fef3c7' },
  notForUsNote: { fontFamily: FONTS.bodyRegular, fontSize: 12, color: '#d4d4d4' },
  close: { position: 'absolute', right: 8, top: 8, width: 40, height: 40, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 36 },
  headText: { flex: 1, gap: 2 },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(251,113,133,0.45)',
    backgroundColor: 'rgba(244,63,94,0.1)',
  },
  avatarText: { fontSize: 24 },
  title: { fontFamily: FONTS.serifBold, fontSize: 22, color: '#fde68a' },
  reason: { fontFamily: FONTS.bodyRegular, fontSize: 14, lineHeight: 20, color: '#e5e5e5' },
  options: { flexDirection: 'row', gap: 8 },
  option: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  optionPressed: { borderColor: 'rgba(253,164,175,0.55)', backgroundColor: 'rgba(244,63,94,0.1)' },
  forfeit: {
    gap: 10,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(253,230,138,0.4)',
    backgroundColor: 'rgba(253,230,138,0.08)',
  },
  forfeitText: { fontFamily: FONTS.bodySemiBold, fontSize: 16, lineHeight: 22, color: '#fffbeb', textAlign: 'center' },
  forfeitDone: { flex: 0, minHeight: 48, justifyContent: 'center' },
  optionTitle: { fontFamily: FONTS.bodyBold, fontSize: 14, color: '#fff' },
  optionNote: { fontFamily: FONTS.bodyRegular, fontSize: 12, lineHeight: 16, color: '#d4d4d4', textAlign: 'center' },
  note: { fontFamily: FONTS.bodyRegular, fontSize: 12, lineHeight: 17, color: '#d4d4d4', textAlign: 'center' },
  safety: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  safetyText: { fontFamily: FONTS.bodyRegular, fontSize: 12, color: 'rgba(167,243,208,0.9)', flexShrink: 1 },
  back: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, alignSelf: 'center', paddingHorizontal: 16 },
  backText: { fontFamily: FONTS.bodyMedium, fontSize: 14, color: '#d4d4d4' },
});
