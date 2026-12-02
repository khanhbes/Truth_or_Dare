import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Flame } from 'lucide-react-native';
import { FONTS } from '@/theme';

export type DeckKind = 'standard' | 'position';

interface CardBackProps {
  kind: DeckKind;
  label?: string;
  seal?: React.ReactNode;
  footer?: React.ReactNode;
  /** A card of the collection that is not opened yet. */
  locked?: boolean;
  /** Height of the card, so the lettering scales with it. */
  height?: number;
}

/** The one card back: on the deck, while shuffling, behind every card and for locked cards. */
export const CardBack: React.FC<CardBackProps> = ({ kind, label, seal, footer, locked = false, height = 300 }) => {
  const standard = kind === 'standard';
  // As on the web (.card-back__brand): never under 12.
  const brandSize = Math.max(12, height * 0.027);
  const brand = [styles.brand, { fontSize: brandSize, color: standard ? '#d9b84a' : '#f7e7b0' }];
  return (
    <View
      style={[
        styles.card,
        standard ? styles.standard : styles.position,
        locked && { borderColor: standard ? 'rgba(212,175,55,0.34)' : 'rgba(226,194,117,0.34)' },
      ]}
    >
      <View style={[styles.frame, { margin: height * 0.034 }, !standard && styles.positionFrame]}>
        <Text style={brand} numberOfLines={1}>{label ?? (standard ? 'Truth or Dare' : 'Luxury journey')}</Text>
        <View style={[styles.seal, { width: height * 0.2, height: height * 0.2, borderRadius: height * 0.1 }, !standard && styles.positionSeal]}>
          {seal ?? (standard
            ? <Flame size={height * 0.09} color="#d9b84a" />
            : <Text style={{ color: '#f7e7b0', fontSize: height * 0.08 }}>✦</Text>)}
        </View>
        {footer ?? <Text style={[brand, standard && { color: '#ff8bb4' }]} numberOfLines={1}>{standard ? 'Cặp đôi' : 'Tư thế'}</Text>}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: { flex: 1, borderRadius: 16, overflow: 'hidden' },
  standard: { borderWidth: 3, borderColor: '#d4af37', backgroundColor: '#1a080d' },
  position: { borderWidth: 2, borderColor: 'rgba(226,194,117,0.72)', backgroundColor: '#0c1530' },
  frame: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(212,175,55,0.5)',
    borderRadius: 11,
  },
  positionFrame: { borderColor: 'rgba(247,231,176,0.38)' },
  brand: { fontFamily: FONTS.serifBold, letterSpacing: 2, textTransform: 'uppercase', textAlign: 'center' },
  seal: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(212,175,55,0.45)',
    backgroundColor: 'rgba(212,175,55,0.08)',
  },
  positionSeal: { borderColor: 'rgba(247,231,176,0.4)', backgroundColor: 'rgba(226,194,117,0.08)' },
});
