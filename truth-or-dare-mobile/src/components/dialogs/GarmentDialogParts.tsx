/**
 * The frame and the pieces the three garment dialogs share (remove one, remove two, swap),
 * laid out for a landscape phone: the head and the buttons stay in place, the lists scroll.
 */
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, Lock, X } from 'lucide-react-native';
import type { GarmentSlot } from '@/shared/types';
import { GARMENT_LABELS } from '@/shared/utils/wardrobe';
import { FONTS } from '@/theme';
import { AppModal } from '../AppModal';

/** Width of the panel and the room left on screen, inside the safe area. */
export const useDialogSize = (maxWidth: number) => {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return {
    width: Math.min(maxWidth, width - insets.left - insets.right - 24),
    maxHeight: height - insets.top - insets.bottom - 16,
  };
};

/** A figure that fits beside the list: the drawing is 220 × 420. */
export const figureSize = (height: number) => ({ height, width: Math.round(height * (220 / 420)) });

interface GarmentDialogFrameProps {
  /** Why this dialog opened: the card, a dropped card, the Position deck. */
  source: string;
  title: string;
  description: string;
  /** What the × button does, for screen readers. */
  closeLabel: string;
  onCancel: () => void;
  maxWidth?: number;
  footer: React.ReactNode;
  children: React.ReactNode;
}

export const GarmentDialogFrame: React.FC<GarmentDialogFrameProps> = ({
  source,
  title,
  description,
  closeLabel,
  onCancel,
  maxWidth = 640,
  footer,
  children,
}) => {
  const size = useDialogSize(maxWidth);
  return (
    <AppModal visible onRequestClose={onCancel} backdropColor="rgba(0,0,0,0.8)" dismissOnBackdrop>
      <View style={[styles.panel, { width: size.width, maxHeight: size.maxHeight }]} accessibilityViewIsModal>
        <View style={styles.head}>
          <View style={styles.headText}>
            <Text style={styles.source}>{source}</Text>
            <Text style={styles.title} accessibilityRole="header">{title}</Text>
            <Text style={styles.description}>{description}</Text>
          </View>
          <Pressable
            testID="garment-close"
            accessibilityRole="button"
            accessibilityLabel={closeLabel}
            onPress={onCancel}
            hitSlop={4}
            style={({ pressed }) => [styles.close, pressed && styles.closePressed]}
          >
            <X size={20} color="#d4d4d4" />
          </Pressable>
        </View>
        <View style={styles.body}>{children}</View>
        <View style={styles.footer}>{footer}</View>
      </View>
    </AppModal>
  );
};

interface GarmentChoiceProps {
  slot: GarmentSlot;
  allowed: boolean;
  selected: boolean;
  /** Shown under the name when the garment can be picked. */
  allowedNote?: string;
  onPress: () => void;
  testID?: string;
}

/** One garment in the list: picked, free to pick, or locked under another layer. */
export const GarmentChoice: React.FC<GarmentChoiceProps> = ({ slot, allowed, selected, allowedNote = 'Có thể chọn', onPress, testID }) => (
  <Pressable
    testID={testID}
    disabled={!allowed}
    accessibilityRole="button"
    accessibilityState={{ disabled: !allowed }}
    // aria-selected, not accessibilityState.selected: React Native reads both, react-native-web only this one.
    aria-selected={selected}
    onPress={onPress}
    style={({ pressed }) => [
      styles.choice,
      selected && styles.choiceSelected,
      !allowed && styles.choiceLocked,
      pressed && allowed && styles.choicePressed,
    ]}
  >
    <View style={styles.choiceText}>
      <Text style={styles.choiceLabel}>{GARMENT_LABELS[slot]}</Text>
      <Text style={styles.choiceNote}>{allowed ? allowedNote : slot === 'bra' ? 'Cần bỏ áo trước' : 'Cần bỏ quần trước'}</Text>
    </View>
    {allowed ? (selected ? <Check size={18} color="#fb7185" /> : <View style={styles.dot} />) : <Lock size={16} color="#a3a3a3" />}
  </Pressable>
);

/** A figure beside a list of garments, under a name. */
export const PersonChoices: React.FC<{ name: string; figure: React.ReactNode; children: React.ReactNode }> = ({ name, figure, children }) => (
  <View style={styles.person} accessibilityLabel={`Trang phục của ${name}`}>
    <View style={styles.personFigure}>{figure}</View>
    <View style={styles.personSide}>
      <Text style={styles.personName} numberOfLines={1}>{name}</Text>
      <ScrollView style={styles.list} contentContainerStyle={styles.listContent} persistentScrollbar indicatorStyle="white">
        {children}
      </ScrollView>
    </View>
  </View>
);

export const dialogStyles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10, flexShrink: 1, minHeight: 0 },
  flex: { flex: 1 },
  note: { fontFamily: FONTS.bodyRegular, fontSize: 12, lineHeight: 17, color: '#d4d4d4', textAlign: 'center' },
  empty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(252,211,77,0.3)',
    backgroundColor: 'rgba(245,158,11,0.1)',
  },
  emptyText: { flex: 1, fontFamily: FONTS.bodyRegular, fontSize: 13, lineHeight: 19, color: '#fde68a' },
});

const styles = StyleSheet.create({
  panel: {
    overflow: 'hidden',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,107,157,0.3)',
    backgroundColor: '#190a12',
  },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingTop: 12, paddingHorizontal: 16, paddingBottom: 8 },
  headText: { flex: 1, gap: 2 },
  source: { fontFamily: FONTS.bodyBold, fontSize: 12, color: '#e2c275' },
  title: { fontFamily: FONTS.serifBold, fontSize: 20, color: '#fff' },
  description: { fontFamily: FONTS.bodyRegular, fontSize: 13, lineHeight: 19, color: '#fecdd3' },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginRight: -6, marginTop: -4 },
  closePressed: { backgroundColor: 'rgba(255,255,255,0.08)' },
  body: { flexShrink: 1, minHeight: 0, paddingHorizontal: 16 },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  choiceSelected: { borderColor: 'rgba(251,113,133,0.85)', backgroundColor: 'rgba(244,63,94,0.18)' },
  choiceLocked: { opacity: 0.55, backgroundColor: 'rgba(0,0,0,0.2)' },
  choicePressed: { backgroundColor: 'rgba(255,255,255,0.08)' },
  choiceText: { flex: 1 },
  choiceLabel: { fontFamily: FONTS.bodySemiBold, fontSize: 15, color: '#fff' },
  choiceNote: { fontFamily: FONTS.bodyRegular, fontSize: 12, color: '#d4d4d4' },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.45)' },
  person: { flex: 1, flexDirection: 'row', gap: 8, minHeight: 0 },
  personFigure: { alignItems: 'center', justifyContent: 'center' },
  personSide: { flex: 1, gap: 6, minHeight: 0 },
  personName: { fontFamily: FONTS.bodySemiBold, fontSize: 15, color: '#fff' },
  list: { flexShrink: 1 },
  listContent: { gap: 6, paddingBottom: 2 },
});
