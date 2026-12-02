import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { Image } from 'expo-image';
import { Eye } from 'lucide-react-native';
import type { CardItem } from '@/shared/types';
import type { FinalChoiceSnapshot } from '@/shared/utils/gameSession';
import { FINAL_FLIP_THREE_STAR_COST, FINAL_FLIP_TWO_STAR_COST } from '@/shared/utils/rewards';
import { FINAL_BLIND_TEXT, finalFlipText } from '@/shared/data/tableCopy';
import { derivePositionDifficultyStars } from '@/shared/utils/progression';
import { DURATION, TABLE_TIMING } from '@/shared/utils/motionTokens';
import { soundEngine } from '@/utils/audio';
import { FONTS } from '@/theme';
import { CardBack } from './CardBack';
import { CardIcon } from './CardIcon';
import { REDUCED_FLIP_MS, flipBackStyle, flipFaceStyle } from './cardFlip';
import { SpellTiles, type SpellTile } from './SpellTiles';
import { TableButton } from './TableButton';
import { finalCardTitle } from './tableStyles';
import { SmallText } from './SmallText';
import { useHoldToConfirm } from './useHoldToConfirm';

interface FinalChoiceProps {
  choice: FinalChoiceSnapshot;
  sharedStarBalance: number;
  /** Price of revealing all three from the current state. */
  flipThreeCost: number;
  reduceMotion: boolean;
  onFlip: (card: CardItem) => void;
  onBuyFlips: (flips: 2 | 3) => void;
  onChoose: (card: CardItem) => void;
}

interface FinalCardProps {
  card: CardItem;
  index: number;
  count: number;
  revealed: boolean;
  /** Holding the face-down card chooses it blindly. */
  blind: boolean;
  canFlip: boolean;
  fate: 'waiting' | 'chosen' | 'left';
  /** How far the chosen card has to slide to the middle of the row. */
  shift: number;
  width: number;
  height: number;
  reduceMotion: boolean;
  onFlip: () => void;
  onChoose: () => void;
}

/** Fills while a finger holds the button, so the hold can be seen. */
export const HoldBar: React.FC<{ holding: boolean }> = ({ holding }) => {
  const progress = useSharedValue(0);
  useEffect(() => {
    if (holding) progress.set(withTiming(1, { duration: TABLE_TIMING.holdToConfirm, easing: Easing.linear }));
    else {
      cancelAnimation(progress);
      progress.set(0);
    }
  }, [holding, progress]);
  const style = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));
  return <Animated.View pointerEvents="none" style={[styles.holdBar, style]} />;
};

const FinalCard: React.FC<FinalCardProps> = ({ card, index, count, revealed, blind, canFlip, fate, shift, width, height, reduceMotion, onFlip, onChoose }) => {
  const waiting = fate === 'waiting';
  const blindHold = useHoldToConfirm(onChoose, waiting && blind);
  const pickHold = useHoldToConfirm(onChoose, waiting && !blind);
  const faceUp = revealed || fate === 'chosen';

  const turn = useSharedValue(faceUp ? 1 : 0);
  useEffect(() => {
    const delay = fate === 'chosen' && !revealed && !reduceMotion ? 250 : 0;
    turn.set(reduceMotion
      ? withTiming(faceUp ? 1 : 0, { duration: REDUCED_FLIP_MS })
      : withDelay(delay, withTiming(faceUp ? 1 : 0, { duration: DURATION.flip * 1000, easing: Easing.inOut(Easing.cubic) })));
  }, [faceUp, fate, revealed, reduceMotion, turn]);
  const backStyle = useAnimatedStyle(() => flipBackStyle(turn.value, reduceMotion));
  const faceStyle = useAnimatedStyle(() => flipFaceStyle(turn.value, reduceMotion));

  // In, then the chosen one slides to the middle and grows; the others fall away.
  const appear = useSharedValue(reduceMotion ? 1 : 0);
  const x = useSharedValue(0);
  const y = useSharedValue(reduceMotion ? 0 : 24);
  const scale = useSharedValue(1);
  const opacity = useSharedValue(reduceMotion ? 0 : 0);
  const tilt = useSharedValue(reduceMotion ? 0 : (index - (count - 1) / 2) * 5);
  useEffect(() => {
    const timing = { duration: (reduceMotion ? DURATION.instant : fate === 'waiting' ? DURATION.slow : 0.6) * 1000, easing: Easing.out(Easing.cubic) };
    const delay = fate === 'waiting' && !reduceMotion ? index * 80 : 0;
    appear.set(1);
    if (fate === 'left') {
      opacity.set(withTiming(0, timing));
      y.set(withTiming(26, timing));
      scale.set(withTiming(0.82, timing));
      x.set(withTiming(0, timing));
    } else if (fate === 'chosen') {
      opacity.set(withTiming(1, timing));
      x.set(withTiming(shift, timing));
      y.set(withTiming(0, timing));
      scale.set(withTiming(1.12, timing));
    } else {
      opacity.set(withDelay(delay, withTiming(1, timing)));
      y.set(withDelay(delay, withTiming(0, timing)));
      tilt.set(withDelay(delay, withTiming(0, timing)));
    }
  }, [fate, shift, index, reduceMotion, appear, opacity, x, y, scale, tilt]);
  const moveStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: x.value }, { translateY: y.value }, { rotate: `${tilt.value}deg` }, { scale: scale.value }],
  }));

  const slotProps = blind ? blindHold.holdProps : { onPress: onFlip };
  return (
    <Animated.View style={[{ width }, moveStyle, fate === 'chosen' && { zIndex: 2 }]}>
      <Pressable
        testID={blind ? 'final-hold' : 'final-flip'}
        accessibilityRole="button"
        accessibilityLabel={revealed
          ? `Lá ${index + 1}: ${finalCardTitle(card)}`
          : blind ? `Lá úp số ${index + 1}, giữ để chọn` : `Lá úp số ${index + 1}`}
        disabled={!waiting || (!blind && !canFlip)}
        {...slotProps}
        style={{ width, height }}
      >
        <Animated.View style={[StyleSheet.absoluteFill, backStyle]}>
          <CardBack
            kind="position"
            label={`Lá ${index + 1}`}
            height={height}
            footer={<Text style={styles.holdText}>{blind ? 'Giữ để chọn' : canFlip ? 'Chạm để lật' : ' '}</Text>}
          />
        </Animated.View>
        <Animated.View style={[styles.front, faceStyle]}>
          {faceUp && (
            <>
              {card.customImage
                ? <Image source={{ uri: card.customImage }} contentFit="contain" style={styles.art} />
                : <CardIcon card={card} size={styles.art.width} color="#f4e8ff" />}
              <Text style={styles.cardTitle} numberOfLines={4}>{finalCardTitle(card)}</Text>
              <Text style={styles.cardStars}>{derivePositionDifficultyStars(card)}★</Text>
            </>
          )}
        </Animated.View>
        {blind && <HoldBar holding={blindHold.holding} />}
      </Pressable>
      {!blind && (
        <View style={styles.pick}>
          {revealed && waiting && (
            <TableButton
              testID="final-choose"
              variant="luxury"
              label="Giữ để chọn"
              accessibilityLabel={`Giữ để chọn lá ${index + 1}`}
              holdProps={pickHold.holdProps}
              overlay={<HoldBar holding={pickHold.holding} />}
            />
          )}
        </View>
      )}
    </Animated.View>
  );
};

/** The last moment of the game: three face-down Have Sex cards, one is chosen. */
export const FinalChoice: React.FC<FinalChoiceProps> = ({
  choice,
  sharedStarBalance,
  flipThreeCost,
  reduceMotion,
  onFlip,
  onBuyFlips,
  onChoose,
}) => {
  const { candidates, flips, revealedIds } = choice;
  const [chosen, setChosen] = useState<{ id: string; shift: number } | null>(null);
  const [area, setArea] = useState({ width: 0, height: 0 });
  const chosenId = chosen?.id ?? null;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onChooseRef = useRef(onChoose);
  useLayoutEffect(() => { onChooseRef.current = onChoose; });
  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  const count = candidates.length;
  const gap = 14;
  const pickRoom = flips > 1 ? 52 : 0;
  const cardHeight = Math.max(120, Math.min(area.height - pickRoom - 8, ((area.width - gap * (count - 1)) / Math.max(1, count)) * (15 / 11)));
  const cardWidth = cardHeight * (11 / 15);

  const choose = (card: CardItem, index: number) => {
    if (chosen) return;
    const shift = ((count - 1) / 2 - index) * (cardWidth + gap);
    setChosen({ id: card.id, shift: Math.round(shift) });
    soundEngine.playCardFlip();
    soundEngine.haptic([40, 50, 40]);
    timerRef.current = setTimeout(() => onChooseRef.current(card), reduceMotion ? 200 : TABLE_TIMING.finalReveal);
  };

  const flipsLeft = Math.max(0, flips - revealedIds.length);
  const title = chosenId
    ? 'Lá cuối của hai bạn'
    : count === 1
      ? 'Lá cuối của hai bạn'
      : flips === 1
        ? `Chọn 1 trong ${count} lá`
        : flips === 2
          ? 'Lật 2 lá rồi chọn 1'
          : `Chọn 1 trong ${count} lá đã lật`;
  const guide = chosenId
    ? 'Cùng xem nhé.'
    : flips === 1
      ? count === 1 ? 'Giữ lá bài để mở.' : FINAL_BLIND_TEXT
      : flips === 2 && flipsLeft > 0
        ? finalFlipText(flipsLeft)
        : 'Giữ nút dưới lá hai bạn muốn.';

  // Seeing the last cards before choosing, paid by the shared wallet (the web's flip tiles).
  const wallet = `Ví chung ${sharedStarBalance}★`;
  const flipTiles: SpellTile[] = [];
  if (flips < 2 && count >= 2) {
    flipTiles.push({
      action: 'flip-two',
      icon: Eye,
      name: 'Lật 2 lá',
      cost: FINAL_FLIP_TWO_STAR_COST,
      balance: sharedStarBalance,
      wallet,
      tone: 'gold',
      status: chosenId ? 'done' : sharedStarBalance >= FINAL_FLIP_TWO_STAR_COST ? 'ready' : 'short',
      label: `Lật 2 lá rồi chọn 1, tốn ${FINAL_FLIP_TWO_STAR_COST} sao của ví chung`,
      onUse: () => onBuyFlips(2),
    });
  }
  if (flips < 3 && count >= 3) {
    const cost = flips === 2 ? flipThreeCost : FINAL_FLIP_THREE_STAR_COST;
    flipTiles.push({
      action: 'flip-three',
      icon: Eye,
      name: flips === 2 ? 'Lật lá còn lại' : 'Lật cả 3 lá',
      cost,
      balance: sharedStarBalance,
      wallet,
      tone: 'lilac',
      status: chosenId ? 'done' : sharedStarBalance >= cost ? 'ready' : 'short',
      label: `Lật ${flips === 2 ? 'lá còn lại' : 'cả 3 lá'}, tốn ${cost} sao của ví chung`,
      onUse: () => onBuyFlips(3),
    });
  }

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Text style={styles.kicker}>Lá cuối · Have Sex</Text>
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        <SmallText accessibilityLiveRegion="polite">{guide}</SmallText>
      </View>
      <View style={styles.area} onLayout={(event) => setArea(event.nativeEvent.layout)}>
        {area.width > 0 && (
          <View style={[styles.row, { gap }]}>
            {candidates.map((card, index) => {
              const revealed = revealedIds.includes(card.id);
              return (
                <FinalCard
                  key={card.id}
                  card={card}
                  index={index}
                  count={count}
                  revealed={revealed}
                  blind={flips === 1}
                  canFlip={!revealed && revealedIds.length < flips}
                  fate={chosenId === null ? 'waiting' : chosenId === card.id ? 'chosen' : 'left'}
                  shift={chosen?.shift ?? 0}
                  width={cardWidth}
                  height={cardHeight}
                  reduceMotion={reduceMotion}
                  onFlip={() => onFlip(card)}
                  onChoose={() => choose(card, index)}
                />
              );
            })}
          </View>
        )}
      </View>
      <View style={[styles.shop, chosenId ? { opacity: 0 } : null]} pointerEvents={chosenId ? 'none' : 'auto'}>
        <SpellTiles tiles={flipTiles} direction="row" />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, alignSelf: 'stretch', gap: 6 },
  head: { alignItems: 'center' },
  kicker: { fontFamily: FONTS.bodySemiBold, fontSize: 12, color: '#f7e7b0' },
  title: { fontFamily: FONTS.serifBold, fontSize: 22, color: '#fff4d6', textAlign: 'center' },
  area: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  front: {
    position: 'absolute', left: 0, right: 0, top: 0, bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 10,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: 'rgba(226,194,117,0.72)',
    backgroundColor: '#120717',
  },
  art: { width: 52, height: 52 },
  cardTitle: { fontFamily: FONTS.serifBold, fontSize: 14, lineHeight: 19, color: '#fff4d6', textAlign: 'center' },
  cardStars: { fontFamily: FONTS.bodyBold, fontSize: 13, color: '#e2c275' },
  holdText: { fontFamily: FONTS.bodySemiBold, fontSize: 12, color: '#f7e7b0' },
  holdBar: { position: 'absolute', left: 0, bottom: 0, height: 4, backgroundColor: '#f7e7b0', borderRadius: 2 },
  pick: { minHeight: 52, justifyContent: 'center', paddingTop: 6 },
  shop: { alignItems: 'center', justifyContent: 'center', minHeight: 46 },
});
