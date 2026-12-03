/**
 * Hộp quà bất ngờ: before a draw, now and then, a gift for the player whose turn it is.
 * Same steps and words as the web (truth-or-dare-for-couples/src/components/game/GiftBox.tsx).
 */
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { Gift, Sparkles } from 'lucide-react-native';
import { SURPRISE_TEXT, fillSurpriseText } from '@/shared/data/surpriseCopy';
import { soundEngine } from '@/utils/audio';
import { FONTS } from '@/theme';
import { EventPanel, eventStyles } from './EventTurn';
import { TableButton } from './TableButton';
import { tableText } from './tableStyles';
import { useActionGuard } from './useActionGuard';

interface GiftBoxProps {
  playerName: string;
  reduceMotion: boolean;
  /** Opens the box: picks and gives the gift (utils/surprises.ts), returns how it is announced. */
  onOpen: () => string;
  onDone: () => void;
  onLater: () => void;
}

export const GiftBox: React.FC<GiftBoxProps> = ({ playerName, reduceMotion, onOpen, onDone, onLater }) => {
  const [gift, setGift] = useState<string | null>(null);
  const guarded = useActionGuard(gift === null);
  const sway = useSharedValue(0);

  useEffect(() => {
    soundEngine.play('event');
  }, []);

  // The closed box sways a little, as on the web; still when motion is reduced or once it is open.
  useEffect(() => {
    if (reduceMotion || gift !== null) {
      sway.set(withTiming(0, { duration: 120 }));
      return;
    }
    sway.set(withRepeat(withSequence(
      withTiming(-7, { duration: 260, easing: Easing.inOut(Easing.sin) }),
      withTiming(7, { duration: 520, easing: Easing.inOut(Easing.sin) }),
      withTiming(0, { duration: 260, easing: Easing.inOut(Easing.sin) }),
      withTiming(0, { duration: 900 }),
    ), -1));
  }, [reduceMotion, gift, sway]);
  const swayStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${sway.get()}deg` }] }));

  return (
    <EventPanel
      reduceMotion={reduceMotion}
      footer={gift !== null ? (
        <TableButton testID="gift-take" variant="primary" label={SURPRISE_TEXT.giftTake} onPress={guarded(onDone)} style={styles.wide} />
      ) : (
        <View style={styles.row}>
          <TableButton testID="gift-later" label={SURPRISE_TEXT.giftLater} onPress={guarded(onLater)} style={styles.flex} />
          <TableButton
            testID="gift-open"
            variant="primary"
            icon={<Gift size={18} color="#171717" />}
            label={SURPRISE_TEXT.giftOpen}
            onPress={guarded(() => setGift(onOpen()))}
            style={styles.flex}
          />
        </View>
      )}
    >
      <Animated.View style={[styles.seal, gift !== null && styles.sealOpen, swayStyle]}>
        {gift !== null ? <Sparkles size={24} color="#fde68a" /> : <Gift size={24} color="#fecdd3" />}
      </Animated.View>
      <Text style={[eventStyles.title, { fontSize: 26 }]} accessibilityRole="header">{SURPRISE_TEXT.giftTitle}</Text>
      {gift !== null ? (
        <Text testID="gift-text" style={styles.gift} accessibilityLiveRegion="polite">{gift}</Text>
      ) : (
        <Text style={tableText.body}>{fillSurpriseText(SURPRISE_TEXT.giftLead, { p: playerName })}</Text>
      )}
    </EventPanel>
  );
};

const styles = StyleSheet.create({
  seal: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(253,164,175,0.35)',
    backgroundColor: 'rgba(244,63,94,0.12)',
  },
  sealOpen: { borderColor: 'rgba(253,230,138,0.6)', backgroundColor: 'rgba(253,230,138,0.14)' },
  gift: { fontFamily: FONTS.bodySemiBold, fontSize: 16, lineHeight: 22, color: '#fef3c7', textAlign: 'center' },
  row: { flexDirection: 'row', gap: 8, alignSelf: 'stretch', maxWidth: 440, width: '100%' },
  flex: { flex: 1 },
  wide: { alignSelf: 'stretch', maxWidth: 440, width: '100%' },
});

