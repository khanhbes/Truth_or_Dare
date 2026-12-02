/**
 * A card that asks both players to take one garment off: each picks one, both come off
 * together after the confirmation. Same words and rules as the web's DualGarmentRemovalDialog.
 */
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import type { GarmentSlot, OutfitState } from '@/shared/types';
import { getPresentGarmentSlots, getRemovableGarmentSlots } from '@/shared/utils/wardrobe';
import { DUAL_REMOVAL_TEXT } from '@/shared/data/tableCopy';
import { TableButton } from '../game/TableButton';
import { OutfitFigure } from '../OutfitFigure';
import { GarmentChoice, GarmentDialogFrame, PersonChoices, dialogStyles, figureSize, useDialogSize } from './GarmentDialogParts';

export interface DualGarmentRemovalDialogProps {
  visible: boolean;
  playerNames: readonly [string, string];
  outfitStates: readonly [OutfitState, OutfitState];
  onConfirm: (firstSlot: GarmentSlot, secondSlot: GarmentSlot) => void;
  onCancel: () => void;
  onContinueWithoutRemoval: () => void;
}

export const DualGarmentRemovalDialog: React.FC<DualGarmentRemovalDialogProps> = ({
  visible,
  playerNames,
  outfitStates,
  onConfirm,
  onCancel,
  onContinueWithoutRemoval,
}) => {
  const [selections, setSelections] = useState<[GarmentSlot | null, GarmentSlot | null]>([null, null]);
  const { maxHeight } = useDialogSize(820);
  if (!visible) return null;

  const eligible = [getRemovableGarmentSlots(outfitStates[0]), getRemovableGarmentSlots(outfitStates[1])] as const;
  const canComplete = eligible[0].length > 0 && eligible[1].length > 0;
  const chosen = ([0, 1] as const).map((index) => {
    const slot = selections[index];
    return slot && eligible[index].includes(slot) ? slot : null;
  }) as [GarmentSlot | null, GarmentSlot | null];
  const choose = (index: 0 | 1, slot: GarmentSlot) => {
    setSelections((current) => {
      const next: [GarmentSlot | null, GarmentSlot | null] = [current[0], current[1]];
      next[index] = current[index] === slot ? null : slot;
      return next;
    });
  };
  const figure = figureSize(Math.max(110, Math.min(210, maxHeight - 200)));

  return (
    <GarmentDialogFrame
      source="Theo lá bài · cả hai"
      title="Mỗi người chọn 1 món để bỏ"
      description={DUAL_REMOVAL_TEXT}
      closeLabel="Hủy và giữ nguyên trang phục"
      onCancel={onCancel}
      maxWidth={820}
      footer={(
        <>
          <TableButton testID="dual-cancel" label="Hủy, giữ nguyên" onPress={onCancel} style={dialogStyles.flex} />
          {canComplete ? (
            <TableButton
              testID="dual-confirm"
              variant="primary"
              label={chosen[0] && chosen[1] ? 'Xác nhận bỏ 2 món' : 'Chọn một món của mỗi người'}
              disabled={!chosen[0] || !chosen[1]}
              onPress={() => chosen[0] && chosen[1] && onConfirm(chosen[0], chosen[1])}
              style={dialogStyles.flex}
            />
          ) : (
            <TableButton testID="dual-skip" variant="primary" label="Tiếp tục không bỏ đồ" onPress={onContinueWithoutRemoval} style={dialogStyles.flex} />
          )}
        </>
      )}
    >
      <View style={dialogStyles.row}>
        {([0, 1] as const).map((index) => {
          const present = getPresentGarmentSlots(outfitStates[index]);
          return (
            <PersonChoices
              key={index}
              name={playerNames[index]}
              figure={(
                <OutfitFigure
                  outfit={outfitStates[index].initial}
                  state={outfitStates[index]}
                  interactiveSlots={[...eligible[index]]}
                  selectedSlot={chosen[index]}
                  previewRemovedSlot={chosen[index]}
                  onSelectSlot={(slot) => choose(index, slot)}
                  compact
                  width={figure.width}
                  height={figure.height}
                />
              )}
            >
              {present.length === 0 && <Text style={dialogStyles.note}>Không còn món nào để bỏ.</Text>}
              {present.map((slot) => (
                <GarmentChoice
                  key={slot}
                  testID={`dual-slot-${index}-${slot}`}
                  slot={slot}
                  allowed={eligible[index].includes(slot)}
                  selected={chosen[index] === slot}
                  onPress={() => choose(index, slot)}
                />
              ))}
            </PersonChoices>
          );
        })}
      </View>
    </GarmentDialogFrame>
  );
};
