import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { HelpCircle, Zap } from 'lucide-react-native';
import type { CardType } from '@/shared/types';
import { FONTS } from '@/theme';
import { tableText } from './tableStyles';

interface ChooseTypeProps {
  playerName: string;
  /** Why Truth cannot be chosen now; null when it can. */
  truthLockedReason: string | null;
  dareAvailable: boolean;
  reduceMotion: boolean;
  onChoose: (type: CardType) => void;
}

/** "Tự chọn" mode: the player picks Truth or Dare before drawing. */
export const ChooseType: React.FC<ChooseTypeProps> = ({ playerName, truthLockedReason, dareAvailable, reduceMotion, onChoose }) => (
  <Animated.View entering={reduceMotion ? FadeIn.duration(80) : FadeInDown.duration(280)} style={styles.root}>
    <Text style={tableText.title} accessibilityRole="header">{playerName} chọn gì?</Text>
    <View style={styles.options}>
      <Pressable
        testID="choose-truth"
        accessibilityRole="button"
        accessibilityState={{ disabled: Boolean(truthLockedReason) }}
        disabled={Boolean(truthLockedReason)}
        onPress={() => onChoose('truth')}
        style={({ pressed }) => [styles.option, styles.truth, pressed && styles.pressed, truthLockedReason ? styles.disabled : null]}
      >
        <HelpCircle size={32} color="#bfdbfe" />
        <Text style={styles.name}>Sự thật</Text>
        <Text style={[styles.note, { color: '#dbeafe' }]}>{truthLockedReason ?? 'Trả lời thành thật'}</Text>
      </Pressable>
      <Pressable
        testID="choose-dare"
        accessibilityRole="button"
        accessibilityState={{ disabled: !dareAvailable }}
        disabled={!dareAvailable}
        onPress={() => onChoose('dare')}
        style={({ pressed }) => [styles.option, styles.dare, pressed && styles.pressed, !dareAvailable && styles.disabled]}
      >
        <Zap size={32} color="#fecdd3" />
        <Text style={styles.name}>Thử thách</Text>
        <Text style={[styles.note, { color: '#ffe4e6' }]}>{dareAvailable ? 'Thực hiện hành động' : 'Không còn lá phù hợp'}</Text>
      </Pressable>
    </View>
  </Animated.View>
);

const styles = StyleSheet.create({
  root: {
    position: 'absolute', left: 0, right: 0, top: 0, bottom: 0,
    justifyContent: 'center',
    gap: 12,
    padding: 8,
    backgroundColor: 'rgba(18,9,15,0.94)',
    borderRadius: 16,
  },
  options: { gap: 10, flexShrink: 1 },
  option: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  truth: { borderColor: 'rgba(147,197,253,0.55)', backgroundColor: 'rgba(30,58,138,0.35)' },
  dare: { borderColor: 'rgba(253,164,175,0.55)', backgroundColor: 'rgba(136,19,55,0.35)' },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.4 },
  name: { fontFamily: FONTS.serifBold, fontSize: 18, color: '#fff' },
  note: { fontFamily: FONTS.bodyRegular, fontSize: 12, lineHeight: 16, textAlign: 'center' },
});
