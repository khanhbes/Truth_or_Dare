import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gauge, Heart } from 'lucide-react-native';
import type { GamePace } from '@/shared/types';
import { PACE_CHECK_FOOTNOTE, PACE_CHECK_TEXT, PACE_CHECK_TITLE, PACE_OPTIONS } from '@/shared/data/gameOptions';
import { PACE_CHECK_PERCENT } from '@/shared/utils/progression';
import { soundEngine } from '@/utils/audio';
import { EventPanel, EventSeal, eventStyles } from './EventTurn';
import { SmallText } from './SmallText';
import { TableButton } from './TableButton';
import { tableText } from './tableStyles';

interface PaceCheckProps {
  reduceMotion: boolean;
  onChoose: (pace: GamePace) => void;
}

/** Half way through Tim Hồng, once: how the couple wants the rest of the game to go. */
export const PaceCheck: React.FC<PaceCheckProps> = ({ reduceMotion, onChoose }) => {
  useEffect(() => {
    soundEngine.play('event');
  }, []);

  return (
    <EventPanel
      reduceMotion={reduceMotion}
      footer={(
        <>
          <View style={styles.row}>
            {PACE_OPTIONS.map((option) => (
              <View key={option.value} style={styles.option}>
                <TableButton
                  testID={`pace-${option.value}`}
                  variant={option.value === 'steady' ? 'primary' : 'secondary'}
                  label={option.label}
                  accessibilityHint={option.text}
                  onPress={() => onChoose(option.value)}
                  style={styles.button}
                />
                <SmallText style={styles.caption} numberOfLines={2}>{option.text}</SmallText>
              </View>
            ))}
          </View>
          <SmallText>{PACE_CHECK_FOOTNOTE}</SmallText>
        </>
      )}
    >
      <EventSeal icon={Gauge} />
      <View style={eventStyles.eventLine}>
        <Heart size={14} color="#fda4af" fill="rgba(251,113,133,0.7)" />
        <Text style={eventStyles.kicker}>Tim Hồng {PACE_CHECK_PERCENT}%</Text>
      </View>
      <Text style={[eventStyles.title, { fontSize: 26 }]} accessibilityRole="header">{PACE_CHECK_TITLE}</Text>
      <Text style={tableText.body}>{PACE_CHECK_TEXT}</Text>
    </EventPanel>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, alignSelf: 'stretch', maxWidth: 520, width: '100%' },
  option: { flex: 1, alignItems: 'stretch', gap: 3 },
  button: { alignSelf: 'stretch' },
  caption: { textAlign: 'center' },
});
