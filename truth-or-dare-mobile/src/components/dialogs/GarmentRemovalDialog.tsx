/**
 * Pick one garment of one player to take off. Same words and rules as the web's
 * GarmentRemovalDialog: nothing comes off before the confirmation.
 */
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { AlertCircle } from 'lucide-react-native';
import type { GarmentSlot, OutfitState } from '@/shared/types';
import { GARMENT_LABELS, getPresentGarmentSlots, getRemovableGarmentSlots } from '@/shared/utils/wardrobe';
import { TableButton } from '../game/TableButton';
import { OutfitFigure } from '../OutfitFigure';
import { GarmentChoice, GarmentDialogFrame, dialogStyles, figureSize, useDialogSize } from './GarmentDialogParts';

export interface GarmentRemovalDialogProps {
  visible: boolean;
  targetName: string;
  outfitState: OutfitState;
  source: 'card' | 'penalty' | 'preparation';
  onConfirm: (slot: GarmentSlot) => void;
  onCancel: () => void;
  onContinueWithoutRemoval?: () => void;
}

const SOURCE_LABELS = { card: 'Theo lá bài', penalty: 'Bỏ lá', preparation: 'Chuẩn bị Bộ Tư thế' } as const;

export const GarmentRemovalDialog: React.FC<GarmentRemovalDialogProps> = ({
  visible,
  targetName,
  outfitState,
  source,
  onConfirm,
  onCancel,
  onContinueWithoutRemoval,
}) => {
  const [selectedSlot, setSelectedSlot] = useState<GarmentSlot | null>(null);
  const { maxHeight } = useDialogSize(640);
  if (!visible) return null;

  const eligibleSlots = getRemovableGarmentSlots(outfitState);
  const presentSlots = getPresentGarmentSlots(outfitState);
  const hasEligibleGarment = eligibleSlots.length > 0;
  // A garment that can no longer come off is not a choice any more.
  const chosen = selectedSlot && eligibleSlots.includes(selectedSlot) ? selectedSlot : null;
  const toggle = (slot: GarmentSlot) => setSelectedSlot(chosen === slot ? null : slot);
  const figure = figureSize(Math.max(120, Math.min(240, maxHeight - 200)));

  return (
    <GarmentDialogFrame
      source={SOURCE_LABELS[source]}
      title={`Chọn 1 món của ${targetName}`}
      description={hasEligibleGarment
        ? 'Chọn trên nhân vật hoặc trong danh sách. Món đồ chỉ bỏ sau khi xác nhận.'
        : `${targetName} không còn món đồ nào có thể bỏ ở thời điểm này.`}
      closeLabel="Đóng và giữ nguyên trang phục"
      onCancel={onCancel}
      footer={(
        <>
          <TableButton testID="garment-cancel" label="Hủy, giữ nguyên" onPress={onCancel} style={dialogStyles.flex} />
          {hasEligibleGarment ? (
            <TableButton
              testID="garment-confirm"
              variant="primary"
              label={chosen ? `Xác nhận bỏ ${GARMENT_LABELS[chosen].toLowerCase()}` : 'Chọn một món để xác nhận'}
              disabled={!chosen}
              onPress={() => chosen && onConfirm(chosen)}
              style={dialogStyles.flex}
            />
          ) : (
            <TableButton
              testID="garment-skip"
              variant="primary"
              label="Tiếp tục ván chơi"
              onPress={onContinueWithoutRemoval ?? onCancel}
              style={dialogStyles.flex}
            />
          )}
        </>
      )}
    >
      <View style={dialogStyles.row}>
        <View style={styles.figure}>
          <OutfitFigure
            outfit={outfitState.initial}
            state={outfitState}
            interactiveSlots={eligibleSlots}
            selectedSlot={chosen}
            previewRemovedSlot={chosen}
            onSelectSlot={toggle}
            compact
            width={figure.width}
            height={figure.height}
          />
          <Text style={dialogStyles.note} accessibilityLiveRegion="polite">
            {chosen ? `Đang xem trước: bỏ ${GARMENT_LABELS[chosen].toLowerCase()}.` : 'Chưa chọn món đồ.'}
          </Text>
        </View>
        <ScrollView style={dialogStyles.flex} contentContainerStyle={styles.list} persistentScrollbar indicatorStyle="white">
          {presentSlots.map((slot) => (
            <GarmentChoice
              key={slot}
              testID={`garment-slot-${slot}`}
              slot={slot}
              allowed={eligibleSlots.includes(slot)}
              selected={chosen === slot}
              onPress={() => toggle(slot)}
            />
          ))}
          {!hasEligibleGarment && (
            <View style={dialogStyles.empty} accessibilityRole="text">
              <AlertCircle size={18} color="#fcd34d" />
              <Text style={dialogStyles.emptyText}>
                Hãy cùng chọn một phương án thay thế mà cả hai đều thoải mái. Trò chơi vẫn có thể tiếp tục.
              </Text>
            </View>
          )}
        </ScrollView>
      </View>
    </GarmentDialogFrame>
  );
};

const styles = StyleSheet.create({
  figure: { alignItems: 'center', gap: 4, maxWidth: 170 },
  list: { gap: 6, paddingBottom: 2 },
});
