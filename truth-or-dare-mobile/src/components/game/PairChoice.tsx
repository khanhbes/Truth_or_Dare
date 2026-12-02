import React from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { Eye, HandHeart } from 'lucide-react-native';
import type { CardItem } from '@/shared/types';
import { LEVEL_INFO } from '@/shared/data/cards';
import { PAIR_PARTNER_DONE_TEXT } from '@/shared/data/tableCopy';
import type { PairSnapshot } from '@/shared/utils/gameSession';
import { deriveDifficultyStars, derivePositionDifficultyStars, getCardDeck } from '@/shared/utils/progression';
import { FONTS } from '@/theme';
import { CardArt } from '../CardFace';
import { TableButton } from './TableButton';
import { getPositionFamilyLabel, tableText } from './tableStyles';
import { SmallText } from './SmallText';

interface PairChoiceProps {
  pair: PairSnapshot;
  /** Face up. Closed at first when only one of the two may look. */
  open: boolean;
  /** Who chooses, and who will do the card. */
  chooserName: string;
  playerName: string;
  reduceMotion: boolean;
  onOpen: () => void;
  onChoose: (index: 0 | 1) => void;
}

const PairCard: React.FC<{ card: CardItem; index: 0 | 1; reduceMotion: boolean; onChoose: () => void }> = ({ card, index, reduceMotion, onChoose }) => {
  const position = getCardDeck(card) === 'position';
  const level = LEVEL_INFO[card.level];
  // Both cards draw their picture in one box of the same size, as on the web (.pair-card).
  const { height: screenHeight } = useWindowDimensions();
  const artHeight = Math.round(Math.min(88, Math.max(52, screenHeight * 0.11)));
  return (
    <Animated.View
      entering={reduceMotion ? FadeIn.duration(80) : FadeInDown.duration(500).delay(index * 80)}
      style={[styles.card, position && styles.cardLuxury]}
    >
      <View style={styles.badges}>
        {position ? (
          <Text style={[styles.badge, styles.family]}>✦ {getPositionFamilyLabel(card)}</Text>
        ) : (
          <>
            <Text style={[styles.badge, card.type === 'truth' ? styles.truth : styles.dare]}>{card.type === 'truth' ? 'Sự thật' : 'Thử thách'}</Text>
            <Text style={[styles.badge, styles.level, { color: level.color }]}>{level.icon} {level.name}</Text>
          </>
        )}
        <Text style={[styles.badge, styles.stars]}>{position ? derivePositionDifficultyStars(card) : deriveDifficultyStars(card)}★</Text>
      </View>
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} persistentScrollbar indicatorStyle="white">
        <CardArt card={card} width={Math.round(artHeight * 1.6)} height={artHeight} />
        <Text style={styles.text}>{card.content}</Text>
        {card.hint ? <Text style={styles.hint}>Gợi ý: {card.hint}</Text> : null}
      </ScrollView>
      <TableButton testID="pair-choose" variant={position ? 'luxury' : 'primary'} label="Chọn lá này" onPress={onChoose} />
    </Animated.View>
  );
};

/** Two cards, one is kept: bought with stars, or picked by the partner in an event turn. */
export const PairChoice: React.FC<PairChoiceProps> = ({ pair, open, chooserName, playerName, reduceMotion, onOpen, onChoose }) => {
  const byPartner = pair.source === 'event';
  const luxury = getCardDeck(pair.options[0].card) === 'position';
  if (!open) {
    return (
      <View style={styles.gate}>
        <View style={styles.seal}><HandHeart size={24} color="#fecdd3" /></View>
        <Text style={[tableText.title, { color: '#fff' }]} accessibilityRole="header">
          {byPartner ? `Đưa máy cho ${chooserName}` : 'Hai lá đang úp'}
        </Text>
        <Text style={tableText.body}>
          {byPartner ? `Chỉ ${chooserName} xem hai lá này. ${playerName} quay mặt đi nhé.` : 'Mở khi cả hai sẵn sàng chọn.'}
        </Text>
        <TableButton
          testID="pair-open"
          variant={luxury ? 'luxury' : 'primary'}
          icon={<Eye size={19} color={luxury ? '#08101f' : '#171717'} />}
          label={byPartner ? `${chooserName} xem hai lá` : 'Mở hai lá'}
          onPress={onOpen}
          style={styles.gateButton}
        />
      </View>
    );
  }
  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Text style={styles.title} accessibilityRole="header">{byPartner ? `${chooserName} chọn lá cho ${playerName}` : 'Chọn 1 trong 2 lá'}</Text>
        <SmallText>{byPartner ? PAIR_PARTNER_DONE_TEXT : 'Lá còn lại trở về bộ bài.'}</SmallText>
      </View>
      <View style={styles.cards}>
        {pair.options.map((option, index) => (
          <PairCard
            key={option.card.id}
            card={option.card}
            index={index as 0 | 1}
            reduceMotion={reduceMotion}
            onChoose={() => onChoose(index as 0 | 1)}
          />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  gate: { alignItems: 'center', justifyContent: 'center', gap: 10, maxWidth: 420, padding: 12 },
  seal: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(253,164,175,0.35)',
    backgroundColor: 'rgba(244,63,94,0.12)',
  },
  gateButton: { alignSelf: 'stretch', marginTop: 4 },
  root: { flex: 1, alignSelf: 'stretch', gap: 8 },
  head: { alignItems: 'center' },
  title: { fontFamily: FONTS.serifBold, fontSize: 20, color: '#fff4d6', textAlign: 'center' },
  cards: { flex: 1, flexDirection: 'row', gap: 10 },
  card: {
    flex: 1,
    gap: 8,
    padding: 10,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(255,107,157,0.45)',
    backgroundColor: '#1a0b11',
  },
  cardLuxury: { borderColor: 'rgba(226,194,117,0.55)', backgroundColor: '#0b1224' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 4 },
  badge: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    overflow: 'hidden',
  },
  family: { borderColor: 'rgba(226,194,117,0.45)', backgroundColor: 'rgba(226,194,117,0.1)', color: '#f7e7b0' },
  truth: { borderColor: 'rgba(96,165,250,0.45)', backgroundColor: 'rgba(23,37,84,0.8)', color: '#bfdbfe' },
  dare: { borderColor: 'rgba(251,113,133,0.45)', backgroundColor: 'rgba(76,5,25,0.8)', color: '#fecdd3' },
  level: { borderColor: 'rgba(255,255,255,0.18)', backgroundColor: 'rgba(0,0,0,0.3)' },
  stars: { borderColor: 'rgba(252,211,77,0.3)', backgroundColor: 'rgba(252,211,77,0.08)', color: '#fde68a' },
  body: { flex: 1 },
  bodyContent: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', gap: 6 },
  text: { fontFamily: FONTS.bodyMedium, fontSize: 14, lineHeight: 20, color: '#fff', textAlign: 'center' },
  hint: { fontFamily: FONTS.bodyRegular, fontStyle: 'italic', fontSize: 12, lineHeight: 17, color: 'rgba(254,205,211,0.95)', textAlign: 'center' },
});
