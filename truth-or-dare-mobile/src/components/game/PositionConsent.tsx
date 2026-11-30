import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { CheckCircle2 } from 'lucide-react-native';
import type { OutfitState, Player } from '@/shared/types';
import { getPresentGarmentSlots } from '@/shared/utils/wardrobe';
import { FONTS } from '@/theme';
import { TableButton } from './TableButton';
import { tableText } from './tableStyles';

interface PositionConsentProps {
  players: readonly [Player, Player];
  outfitStates: readonly [OutfitState, OutfitState];
  /** Who still has a garment to take off before the deck opens. */
  nextToPrepare: string | null;
  reduceMotion: boolean;
  onPrepare: () => void;
  onFinish: () => void;
  onEnter: () => void;
}

/** Both agree again before the Position deck opens. */
export const PositionConsent: React.FC<PositionConsentProps> = ({
  players,
  outfitStates,
  nextToPrepare,
  reduceMotion,
  onPrepare,
  onFinish,
  onEnter,
}) => (
  <Animated.View entering={reduceMotion ? FadeIn.duration(80) : FadeInDown.duration(500)} style={styles.root}>
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.intro}>
        <Text style={styles.seal}>✦</Text>
        <Text style={styles.kicker}>Tim Hồng đã đầy</Text>
        <Text style={styles.title} accessibilityRole="header">Bộ Tư thế đã mở</Text>
        <Text style={tableText.body}>
          Chỉ tiếp tục nếu cả hai vẫn tự nguyện. Mỗi lá đều có thể bỏ qua, đổi ý hoặc dừng mà không bị phạt.
        </Text>
      </View>
      <View style={styles.side}>
        <View style={styles.box}>
          {nextToPrepare ? (
            <>
              <View style={styles.counts}>
                {players.map((player, index) => (
                  <Text key={index} style={styles.count}>
                    {player.name}: <Text style={styles.countStrong}>còn {getPresentGarmentSlots(outfitStates[index]).length} món</Text>
                  </Text>
                ))}
              </View>
              <TableButton testID="prepare" label={`Chọn món tiếp theo của ${nextToPrepare}`} onPress={onPrepare} style={styles.prepare} />
            </>
          ) : (
            <View style={styles.ready} accessibilityLiveRegion="polite">
              <CheckCircle2 size={16} color="#a7f3d0" />
              <Text style={styles.readyText}>Cả hai đã sẵn sàng</Text>
            </View>
          )}
        </View>
        {/* One above the other: side by side they are too narrow for their words on a phone. */}
        <View style={styles.buttons}>
          <TableButton testID="agree" variant="luxury" label="Cả hai đồng ý" disabled={nextToPrepare !== null} onPress={onEnter} />
          <TableButton testID="consent-finish" label="Kết thúc tại đây" onPress={onFinish} />
        </View>
        <Text style={styles.stop}>Nghe “Dừng” là dừng ngay.</Text>
      </View>
    </ScrollView>
  </Animated.View>
);

const styles = StyleSheet.create({
  root: { flex: 1, alignSelf: 'stretch' },
  content: { flexGrow: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 8 },
  intro: { flexBasis: 240, flexGrow: 1, maxWidth: 360, alignItems: 'center', gap: 4 },
  side: { flexBasis: 240, flexGrow: 1, maxWidth: 360, gap: 10 },
  seal: { fontSize: 22, color: '#f7e7b0' },
  kicker: { fontFamily: FONTS.bodySemiBold, fontSize: 13, color: '#f7e7b0' },
  title: { fontFamily: FONTS.serifBold, fontSize: 26, color: '#fff4d6', textAlign: 'center' },
  box: { padding: 10, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', backgroundColor: 'rgba(0,0,0,0.25)', gap: 8 },
  counts: { flexDirection: 'row', justifyContent: 'space-around', gap: 8 },
  count: { fontFamily: FONTS.bodyRegular, fontSize: 13, color: '#e2e8f0' },
  countStrong: { fontFamily: FONTS.bodySemiBold, color: '#fff' },
  prepare: { borderColor: 'rgba(226,194,117,0.4)', backgroundColor: 'rgba(226,194,117,0.1)' },
  ready: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 32 },
  readyText: { fontFamily: FONTS.bodySemiBold, fontSize: 14, color: '#a7f3d0' },
  buttons: { gap: 8 },
  stop: { fontFamily: FONTS.bodyMedium, fontSize: 13, color: 'rgba(247,231,176,0.9)', textAlign: 'center' },
});
