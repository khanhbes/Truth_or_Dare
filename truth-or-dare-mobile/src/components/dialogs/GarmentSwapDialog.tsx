/**
 * The swap card: each player gives one garment that can come off, and they trade.
 * Same words and rules as the web's GarmentSwapDialog; both figures show the result
 * once both garments are picked, and nothing changes before the confirmation.
 */
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ArrowLeftRight } from 'lucide-react-native';
import type { GarmentSlot, OutfitState } from '@/shared/types';
import { GARMENT_LABELS, getPresentGarmentSlots, getRemovableGarmentSlots, swapGarments } from '@/shared/utils/wardrobe';
import { FONTS } from '@/theme';
import { TableButton } from '../game/TableButton';
import { OutfitFigure } from '../OutfitFigure';
import { GarmentChoice, GarmentDialogFrame, PersonChoices, dialogStyles, figureSize, useDialogSize } from './GarmentDialogParts';

export interface GarmentSwapDialogProps {
  visible: boolean;
  playerNames: [string, string];
  outfitStates: [OutfitState, OutfitState];
  onConfirm: (firstSlot: GarmentSlot, secondSlot: GarmentSlot) => void;
  onCancel: () => void;
}

export const GarmentSwapDialog: React.FC<GarmentSwapDialogProps> = ({
  visible,
  playerNames,
  outfitStates,
  onConfirm,
  onCancel,
}) => {
  const [selected, setSelected] = useState<[GarmentSlot | null, GarmentSlot | null]>([null, null]);
  const { maxHeight } = useDialogSize(820);
  if (!visible) return null;

  const eligible = [getRemovableGarmentSlots(outfitStates[0]), getRemovableGarmentSlots(outfitStates[1])] as const;
  const chosen = ([0, 1] as const).map((index) => {
    const slot = selected[index];
    return slot && eligible[index].includes(slot) ? slot : null;
  }) as [GarmentSlot | null, GarmentSlot | null];
  const preview = chosen[0] && chosen[1] ? swapGarments(outfitStates, chosen[0], chosen[1]) : null;
  const selectSlot = (index: 0 | 1, slot: GarmentSlot) => {
    setSelected((current) => {
      const next: [GarmentSlot | null, GarmentSlot | null] = [current[0], current[1]];
      next[index] = current[index] === slot ? null : slot;
      return next;
    });
  };
  const figure = figureSize(Math.max(110, Math.min(200, maxHeight - 230)));

  return (
    <GarmentDialogFrame
      source="Lá đổi trang phục"
      title="Chọn 2 món để đổi"
      description="Mỗi người chọn một món đang tháo được. Trang phục chỉ thay đổi sau khi xác nhận."
      closeLabel="Đóng và giữ nguyên trang phục"
      onCancel={onCancel}
      maxWidth={820}
      footer={(
        <>
          <TableButton testID="swap-cancel" label="Hủy, giữ nguyên" onPress={onCancel} style={dialogStyles.flex} />
          <TableButton
            testID="swap-confirm"
            variant="primary"
            label="Xác nhận đổi 2 món"
            disabled={!preview}
            onPress={() => chosen[0] && chosen[1] && onConfirm(chosen[0], chosen[1])}
            style={dialogStyles.flex}
          />
        </>
      )}
    >
      <View style={dialogStyles.row}>
        {([0, 1] as const).map((index) => {
          const displayState = preview?.outfits[index] ?? outfitStates[index];
          return (
            <PersonChoices
              key={index}
              name={playerNames[index]}
              figure={(
                <OutfitFigure
                  outfit={displayState.initial}
                  state={displayState}
                  interactiveSlots={preview ? [] : [...eligible[index]]}
                  selectedSlot={chosen[index]}
                  onSelectSlot={(slot) => selectSlot(index, slot)}
                  compact
                  width={figure.width}
                  height={figure.height}
                />
              )}
            >
              {getPresentGarmentSlots(outfitStates[index]).map((slot) => (
                <GarmentChoice
                  key={slot}
                  testID={`swap-slot-${index}-${slot}`}
                  slot={slot}
                  allowed={eligible[index].includes(slot)}
                  selected={chosen[index] === slot}
                  allowedNote="Có thể đổi"
                  onPress={() => selectSlot(index, slot)}
                />
              ))}
            </PersonChoices>
          );
        })}
      </View>
      <View style={styles.summary} accessibilityLiveRegion="polite">
        <ArrowLeftRight size={18} color="#fda4af" />
        {preview && chosen[0] && chosen[1] ? (
          <View style={dialogStyles.flex}>
            <Text style={styles.summaryStrong}>
              {GARMENT_LABELS[chosen[0]]} của {playerNames[0]} ↔ {GARMENT_LABELS[chosen[1]]} của {playerNames[1]}
            </Text>
            {(preview.replaced[0] || preview.replaced[1]) && (
              <Text style={styles.summaryText}>
                Món cùng loại đang mặc sẽ bị thay: {[
                  preview.replaced[0] ? `${GARMENT_LABELS[preview.replaced[0].slot]} của ${playerNames[0]}` : null,
                  preview.replaced[1] ? `${GARMENT_LABELS[preview.replaced[1].slot]} của ${playerNames[1]}` : null,
                ].filter(Boolean).join(', ')}.
              </Text>
            )}
          </View>
        ) : (
          <Text style={[styles.summaryText, dialogStyles.flex]}>Chọn đủ một món của mỗi người để xem trước.</Text>
        )}
      </View>
    </GarmentDialogFrame>
  );
};

const styles = StyleSheet.create({
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  summaryStrong: { fontFamily: FONTS.bodySemiBold, fontSize: 13, lineHeight: 19, color: '#fff' },
  summaryText: { fontFamily: FONTS.bodyRegular, fontSize: 13, lineHeight: 19, color: '#e5e5e5' },
});
