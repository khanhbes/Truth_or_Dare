import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Layers, X } from 'lucide-react-native';
import { POSITION_FAMILY_STAR_COST } from '@/shared/utils/rewards';
import { familyPickerText } from '@/shared/data/tableCopy';
import type { PositionFamilyOption } from '@/shared/utils/progression';
import { AppModal } from '@/components/AppModal';
import { FONTS } from '@/theme';
import { getPositionFamilyLabel, tableText } from './tableStyles';

interface FamilyPickerProps {
  options: readonly PositionFamilyOption[];
  balance: number;
  reduceMotion: boolean;
  onChoose: (key: string) => void;
  onClose: () => void;
}

/**
 * The couple pays to say which group of positions the next card comes from.
 * The head with its × stays in place; the groups scroll when the screen is low.
 */
export const FamilyPicker: React.FC<FamilyPickerProps> = ({ options, balance, onChoose, onClose }) => {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const panelWidth = Math.min(640, width - insets.left - insets.right - 24);
  const maxHeight = height - insets.top - insets.bottom - 16;
  return (
    <AppModal visible onRequestClose={onClose} dismissOnBackdrop backdropColor="rgba(0,0,0,0.8)">
      <View style={[styles.panel, { width: panelWidth, maxHeight }]} accessibilityViewIsModal>
        <View style={styles.head}>
          <View style={styles.icon}><Layers size={20} color="#f7e7b0" /></View>
          <View style={styles.headText}>
            <Text style={styles.title} accessibilityRole="header">Chọn nhóm tư thế</Text>
            <Text style={[tableText.body, styles.left]}>
              {familyPickerText(POSITION_FAMILY_STAR_COST, balance)}
            </Text>
          </View>
          <Pressable
            testID="family-close"
            accessibilityRole="button"
            accessibilityLabel="Đóng, không chọn nhóm"
            onPress={onClose}
            hitSlop={4}
            style={({ pressed }) => [styles.close, pressed && styles.closePressed]}
          >
            <X size={20} color="#d4d4d4" />
          </Pressable>
        </View>
        <ScrollView style={styles.list} contentContainerStyle={styles.grid} persistentScrollbar indicatorStyle="white">
          {options.map((option) => (
            <Pressable
              key={option.key}
              testID="family"
              accessibilityRole="button"
              accessibilityLabel={`${getPositionFamilyLabel(option.sample)}, còn ${option.count} lá`}
              onPress={() => onChoose(option.key)}
              style={({ pressed }) => [styles.option, panelWidth >= 480 && styles.optionThird, pressed && styles.optionPressed]}
            >
              <Text style={styles.optionName}>{getPositionFamilyLabel(option.sample)}</Text>
              <Text style={styles.optionCount}>còn {option.count} lá</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </AppModal>
  );
};

const styles = StyleSheet.create({
  panel: {
    overflow: 'hidden',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(226,194,117,0.35)',
    backgroundColor: '#0d1426',
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 14, paddingBottom: 10, paddingHorizontal: 16 },
  headText: { flex: 1, gap: 2 },
  left: { textAlign: 'left' },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(226,194,117,0.45)',
    backgroundColor: 'rgba(226,194,117,0.1)',
  },
  title: { fontFamily: FONTS.serifBold, fontSize: 22, color: '#fff4d6' },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' },
  closePressed: { backgroundColor: 'rgba(255,255,255,0.08)' },
  list: { flexShrink: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingBottom: 16 },
  option: {
    flexBasis: '47%',
    flexGrow: 1,
    minHeight: 56,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(226,194,117,0.3)',
    backgroundColor: 'rgba(226,194,117,0.07)',
  },
  optionThird: { flexBasis: '31%' },
  optionPressed: { backgroundColor: 'rgba(226,194,117,0.15)' },
  optionName: { fontFamily: FONTS.bodyBold, fontSize: 14, color: '#fff4d6', textAlign: 'center' },
  optionCount: { fontFamily: FONTS.bodyRegular, fontSize: 12, color: '#e2e8f0' },
});
