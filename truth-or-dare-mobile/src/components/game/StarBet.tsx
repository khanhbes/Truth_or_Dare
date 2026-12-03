/**
 * Đặt cược, beside the card above the actions: before a timed Dare starts, the partner may bet 1–3★
 * of their own that it gets done in time. Not choosing is not betting.
 * Same choices and words as the web (truth-or-dare-for-couples/src/components/game/StarBet.tsx).
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Coins } from 'lucide-react-native';
import { BET_CHOICES } from '@/shared/utils/surprises';
import { SURPRISE_TEXT, fillSurpriseText } from '@/shared/data/surpriseCopy';
import { FONTS } from '@/theme';

interface StarBetProps {
  bettorName: string;
  playerName: string;
  /** The bettor's own wallet. */
  balance: number;
  /** Stars on the bet once placed; null before. */
  placed: number | null;
  onBet: (stars: number) => void;
}

export const StarBet: React.FC<StarBetProps> = ({ bettorName, playerName, balance, placed, onBet }) => {
  const lead = fillSurpriseText(SURPRISE_TEXT.betLead, { p: playerName, q: bettorName });
  return (
    <View style={styles.bet} accessibilityLabel={lead}>
      <Coins size={15} color="#fde68a" />
      {placed !== null ? (
        <Text testID="bet-placed" style={styles.placed}>{fillSurpriseText(SURPRISE_TEXT.betPlaced, { q: bettorName, n: placed })}</Text>
      ) : (
        <>
          <Text style={styles.lead} numberOfLines={1}>{lead}</Text>
          {BET_CHOICES.map((stars) => (
            <Pressable
              key={stars}
              testID={`bet-${stars}`}
              accessibilityRole="button"
              accessibilityLabel={`${stars}★`}
              accessibilityState={{ disabled: balance < stars }}
              disabled={balance < stars}
              onPress={() => onBet(stars)}
              hitSlop={4}
              style={({ pressed }) => [styles.choice, balance < stars && styles.choiceOff, pressed && styles.choicePressed]}
            >
              <Text style={styles.choiceText}>{stars}★</Text>
            </Pressable>
          ))}
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  bet: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    maxWidth: '100%',
    gap: 6,
    paddingLeft: 10,
    paddingRight: 4,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(253,230,138,0.35)',
    backgroundColor: 'rgba(20,13,17,0.92)',
  },
  lead: { flexShrink: 1, fontFamily: FONTS.bodyMedium, fontSize: 13, color: '#f5f5f5' },
  placed: { paddingRight: 6, fontFamily: FONTS.bodyBold, fontSize: 13, color: '#fde68a' },
  choice: {
    minWidth: 40,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(253,230,138,0.5)',
    backgroundColor: 'rgba(253,230,138,0.12)',
  },
  choiceOff: { opacity: 0.4 },
  choicePressed: { backgroundColor: 'rgba(253,230,138,0.28)' },
  choiceText: { fontFamily: FONTS.bodyBold, fontSize: 13, color: '#fde68a' },
});
