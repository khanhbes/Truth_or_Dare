/**
 * The garment comes off in the middle of the screen, as on phones on the web
 * (truth-or-dare-for-couples/src/components/game/RemovalStage.tsx): the figure comes from its
 * small panel, the garment falls (OutfitFigure plays it when the outfit changes), then it goes
 * back. A tap ends it at once. Not shown with reduced motion: the scene is skipped then.
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, ZoomIn, ZoomOut } from 'react-native-reanimated';
import type { OutfitState, Player } from '@/shared/types';
import { OutfitFigure } from '@/components/OutfitFigure';
import { FONTS } from '@/theme';

interface RemovalStageProps {
  /** The player or the two players a garment comes off. */
  figures: readonly { player: Player; outfit: OutfitState }[];
  /** What is said once the garment is off ("Anh đã bỏ áo, còn 3 món."); null while only the light is on. */
  caption: string | null;
  onSkip: () => void;
}

export const RemovalStage: React.FC<RemovalStageProps> = ({ figures, caption, onSkip }) => {
  const { width, height } = useWindowDimensions();
  // The figure takes most of the height, and two of them share the width.
  const figureHeight = Math.round(Math.min(height * (figures.length > 1 ? 0.6 : 0.66), 420));
  const figureWidth = Math.round(Math.min(figureHeight * 0.62, (width - 48) / figures.length));
  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(260)}
      style={[StyleSheet.absoluteFill, styles.backdrop]}
      testID="removal-stage"
    >
      <Pressable style={styles.fill} onPress={onSkip} accessibilityRole="button" accessibilityLabel="Bỏ qua cảnh cởi đồ">
        <Animated.View
          entering={ZoomIn.duration(340).easing(Easing.bezier(0.22, 1, 0.36, 1))}
          exiting={ZoomOut.duration(260)}
          style={styles.figures}
        >
          {figures.map(({ player, outfit }) => (
            <View key={player.name} style={styles.figure}>
              <OutfitFigure
                outfit={outfit.initial}
                state={outfit}
                active
                ariaLabel={`Hình trang phục của ${player.name}`}
                width={figureWidth}
                height={figureHeight}
              />
              <Text style={styles.name}>{player.name}</Text>
            </View>
          ))}
        </Animated.View>
        <Text style={[styles.caption, !caption && styles.captionHidden]} importantForAccessibility="no">
          {caption ?? ' '}
        </Text>
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  backdrop: { zIndex: 45, backgroundColor: 'rgba(12,5,9,0.86)' },
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12 },
  figures: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 16 },
  figure: { alignItems: 'center', gap: 4 },
  name: { color: '#fff4dc', fontFamily: FONTS.serifBold, fontSize: 18 },
  caption: { minHeight: 20, color: '#fde7b0', fontFamily: FONTS.bodySemiBold, fontSize: 15, textAlign: 'center' },
  captionHidden: { opacity: 0 },
});
