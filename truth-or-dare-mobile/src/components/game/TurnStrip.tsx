import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';
import type { Player } from '@/shared/types';
import { TABLE_TIMING } from '@/shared/utils/motionTokens';
import { FONTS } from '@/theme';

interface TurnStripProps {
  player: Player;
  round: number;
  /** Goes away at once when the next draw starts. */
  visible: boolean;
  reduceMotion: boolean;
}

/** "Đến lượt…": a short beat between two turns. */
export const TurnStrip: React.FC<TurnStripProps> = ({ player, round, visible, reduceMotion }) => {
  const [shownRound, setShownRound] = useState<number | null>(null);
  const previousRound = useRef(round);
  useEffect(() => {
    if (previousRound.current === round) return;
    previousRound.current = round;
    setShownRound(round);
    const timeout = setTimeout(() => setShownRound(null), TABLE_TIMING.turnStrip);
    return () => clearTimeout(timeout);
  }, [round]);

  if (!visible || shownRound !== round) return null;
  return (
    <View pointerEvents="none" style={styles.wrap} importantForAccessibility="no-hide-descendants">
      <Animated.View
        key={round}
        entering={reduceMotion ? FadeIn.duration(80) : ZoomIn.duration(280).delay(140)}
        exiting={FadeOut.duration(180)}
        style={styles.strip}
      >
        <Text style={styles.avatar}>{player.avatar}</Text>
        <Text style={styles.text} numberOfLines={1}>
          Đến lượt <Text style={styles.name}>{player.name}</Text>
        </Text>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(253,230,138,0.35)',
    backgroundColor: 'rgba(20,13,17,0.94)',
    maxWidth: '96%',
  },
  avatar: { fontSize: 22 },
  text: { fontFamily: FONTS.bodySemiBold, fontSize: 15, color: '#fff', flexShrink: 1 },
  name: { fontFamily: FONTS.serifBold, color: '#fde68a' },
});
