/**
 * CardFeedbackMenu — "⋯" on an open card: "Không hợp với tụi mình" or "Lá này có lỗi".
 * The web shows a small list inside the card; a card here clips what sticks out, so the
 * two choices open in a small dialog, like the "Thêm" menu of the header.
 */
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AlertTriangle, Ellipsis, ThumbsDown } from 'lucide-react-native';
import { CARD_FEEDBACK_TEXT, type CardFeedbackKind } from '@/shared/utils/cardFeedback';
import { AppModal } from '@/components/AppModal';
import { FONTS } from '@/theme';

const KIND_ICON = { not_for_us: ThumbsDown, broken: AlertTriangle } as const;
const KINDS: readonly CardFeedbackKind[] = ['not_for_us', 'broken'];

interface CardFeedbackMenuProps {
  /** What the couple said about this card before, if anything. */
  value: CardFeedbackKind | null;
  /** Pressing the marked choice again takes it back (cardFeedback.toggleCardFeedback). */
  onChoose: (kind: CardFeedbackKind) => void;
}

export const CardFeedbackMenu: React.FC<CardFeedbackMenuProps> = ({ value, onChoose }) => {
  const [open, setOpen] = useState(false);
  const MarkIcon = value ? KIND_ICON[value] : Ellipsis;
  return (
    <>
      <Pressable
        testID="card-feedback"
        accessibilityRole="button"
        accessibilityLabel={value ? `Góp ý về lá này (${CARD_FEEDBACK_TEXT[value].done.toLowerCase()})` : 'Góp ý về lá này'}
        onPress={() => setOpen(true)}
        hitSlop={8}
        style={({ pressed }) => [styles.trigger, pressed && { opacity: 0.7 }]}
      >
        <MarkIcon size={18} color={value ? '#fcd34d' : '#d4d4d4'} />
      </Pressable>
      <AppModal visible={open} onRequestClose={() => setOpen(false)} dismissOnBackdrop backdropColor="rgba(0,0,0,0.55)">
        <View style={styles.sheet} accessibilityLabel="Góp ý về lá này">
          <Text style={styles.title}>Góp ý về lá này</Text>
          {KINDS.map((kind) => {
            const Icon = KIND_ICON[kind];
            const pressed = value === kind;
            return (
              <Pressable
                key={kind}
                testID={`feedback-${kind}`}
                accessibilityRole="button"
                accessibilityState={{ selected: pressed }}
                onPress={() => {
                  setOpen(false);
                  onChoose(kind);
                }}
                style={({ pressed: down }) => [styles.choice, pressed && styles.choiceOn, down && { opacity: 0.8 }]}
              >
                <Icon size={17} color={pressed ? '#fcd34d' : '#d4d4d4'} />
                <Text style={[styles.choiceText, pressed && styles.choiceTextOn]}>
                  {pressed ? `${CARD_FEEDBACK_TEXT[kind].done} · chạm để bỏ` : CARD_FEEDBACK_TEXT[kind].label}
                </Text>
              </Pressable>
            );
          })}
          <Text style={styles.note}>{CARD_FEEDBACK_TEXT.not_for_us.notice}. Chỉ lưu trên máy này.</Text>
        </View>
      </AppModal>
    </>
  );
};

const styles = StyleSheet.create({
  trigger: { width: 32, height: 28, alignItems: 'center', justifyContent: 'center' },
  sheet: {
    width: '100%',
    maxWidth: 340,
    padding: 12,
    gap: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    backgroundColor: '#1b1116',
  },
  title: { fontFamily: FONTS.bodySemiBold, fontSize: 14, color: '#fff', paddingHorizontal: 6, paddingBottom: 2 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, paddingHorizontal: 12, borderRadius: 12 },
  choiceOn: { backgroundColor: 'rgba(252,211,77,0.14)' },
  choiceText: { flex: 1, fontFamily: FONTS.bodyRegular, fontSize: 14, color: '#f5f5f5' },
  choiceTextOn: { color: '#fef3c7' },
  note: { fontFamily: FONTS.bodyRegular, fontSize: 12, color: '#a3a3a3', paddingHorizontal: 6, paddingTop: 2 },
});
