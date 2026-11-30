import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Lightbulb, PenLine, Plus, X } from 'lucide-react-native';
import type { CardType } from '@/shared/types';
import {
  PARTNER_CARD_IDEAS,
  PARTNER_CARD_LIMIT,
  PARTNER_CARD_MAX_LENGTH,
  PARTNER_HEATS,
  PARTNER_TYPE_LABELS,
  cardsWrittenBy,
  cleanPartnerText,
  type PartnerCardDraft,
  type PartnerCardHeat,
  type PartnerCardsState,
} from '@/shared/utils/partnerCards';
import { soundEngine } from '@/utils/audio';
import { FONTS } from '@/theme';
import { EventPanel, EventSeal, eventStyles } from './EventTurn';
import { SmallText } from './SmallText';
import { TableButton } from './TableButton';
import { tableText } from './tableStyles';
import { useActionGuard } from './useActionGuard';

interface PartnerCardsWriterProps {
  state: PartnerCardsState;
  names: readonly [string, string];
  reduceMotion: boolean;
  onAdd: (draft: PartnerCardDraft) => void;
  onRemove: (id: string) => void;
  /** The writer is done, or passes. */
  onDone: () => void;
}

const HEATS: readonly PartnerCardHeat[] = ['gentle', 'intimate', 'passionate'];
const TYPES: readonly CardType[] = ['dare', 'truth'];

/** One choice of a two- or three-way switch (Loại lá, Độ nóng). */
const Segment: React.FC<{ label: string; on: boolean; testID: string; onPress: () => void }> = ({ label, on, testID, onPress }) => (
  <Pressable
    testID={testID}
    accessibilityRole="radio"
    accessibilityState={{ checked: on }}
    onPress={onPress}
    style={[styles.segment, on && styles.segmentOn]}
  >
    <Text style={[styles.segmentText, on && styles.segmentTextOn]} numberOfLines={1}>{label}</Text>
  </Pressable>
);

/**
 * Biến tấu, before the first draw: each player in turn writes up to three cards for the other,
 * behind a screen that asks to hand the device over, so neither reads the other's cards.
 * The app's version of the web components/game/PartnerCardsWriter.tsx.
 */
export const PartnerCardsWriter: React.FC<PartnerCardsWriterProps> = ({ state, names, reduceMotion, onAdd, onRemove, onDone }) => {
  const writer = state.writer;
  const recipient = writer === 0 ? 1 : 0;
  const [step, setStep] = useState<'gate' | 'write'>('gate');
  const [type, setType] = useState<CardType>('dare');
  const [heat, setHeat] = useState<PartnerCardHeat>('gentle');
  const [text, setText] = useState('');
  const written = cardsWrittenBy(state, writer);
  const full = written.length >= PARTNER_CARD_LIMIT;
  const guarded = useActionGuard(step, writer, written.length);

  // A new writer starts behind the screen, with an empty box.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- as on the web: the next writer starts from the gate
    setStep('gate');
    setText('');
    setType('dare');
    setHeat('gentle');
  }, [writer]);

  // A card typed but not added yet still counts when the writer is done.
  const finish = () => {
    if (cleanPartnerText(text) && !full) onAdd({ type, heat, text });
    onDone();
  };

  const add = () => {
    if (!cleanPartnerText(text) || full) return;
    soundEngine.playTick();
    onAdd({ type, heat, text });
    setText('');
  };

  if (step === 'gate') {
    return (
      <EventPanel
        key={`gate-${writer}`}
        reduceMotion={reduceMotion}
        footer={(
          <>
            <View style={styles.row}>
              <TableButton testID="partner-skip" label="Bỏ qua" onPress={guarded(onDone)} style={styles.flex} />
              <TableButton testID="partner-start" variant="primary" label={`${names[writer]} bắt đầu viết`} onPress={guarded(() => setStep('write'))} style={styles.flex} />
            </View>
            <SmallText>Bỏ qua lá viết tay không bị phạt. Lá chỉ lưu trên máy này và mất khi ván kết thúc.</SmallText>
          </>
        )}
      >
        <EventSeal icon={PenLine} />
        <Text style={eventStyles.kicker}>Biến tấu · Lá tự viết cho nhau</Text>
        <Text style={[eventStyles.title, { fontSize: 26 }]} accessibilityRole="header">
          {writer === 0 ? `${names[0]} viết cho ${names[1]}` : `Đưa máy cho ${names[1]}`}
        </Text>
        <Text style={tableText.body}>
          {writer === 0
            ? `Tối đa ${PARTNER_CARD_LIMIT} lá. ${names[1]} đừng nhìn nhé: lá sẽ tới đúng lúc trong ván.`
            : `${names[1]} viết tối đa ${PARTNER_CARD_LIMIT} lá cho ${names[0]}. ${names[0]} đừng nhìn nhé.`}
        </Text>
      </EventPanel>
    );
  }

  const ideas = PARTNER_CARD_IDEAS[heat][type];
  return (
    <EventPanel
      key={`write-${writer}`}
      reduceMotion={reduceMotion}
      footer={(
        // "Thêm lá" sits next to "Xong", not under the box: on a landscape phone the box and the
        // ideas fill the panel and a button below them would need a scroll to be found.
        <View style={styles.row}>
          {!full && (
            <TableButton
              testID="partner-add"
              icon={<Plus size={16} color="#fef3c7" />}
              label="Thêm lá"
              detail={`${text.length}/${PARTNER_CARD_MAX_LENGTH}`}
              onPress={guarded(add)}
              disabled={!cleanPartnerText(text)}
            />
          )}
          <TableButton
            testID="partner-done"
            variant="primary"
            label={writer === 0 ? `Xong, đưa máy cho ${names[1]}` : 'Xong, vào bàn'}
            onPress={guarded(finish)}
            style={styles.flex}
          />
        </View>
      )}
    >
      <Text style={eventStyles.kicker} accessibilityRole="header">
        {names[writer]} viết cho {names[recipient]} · {written.length}/{PARTNER_CARD_LIMIT}
      </Text>
      {!full && (
        <View style={styles.form}>
          <View accessibilityRole="radiogroup" accessibilityLabel="Loại lá" style={styles.segments}>
            {TYPES.map((value) => (
              <Segment key={value} testID={`partner-type-${value}`} label={PARTNER_TYPE_LABELS[value]} on={type === value} onPress={() => setType(value)} />
            ))}
          </View>
          <View accessibilityRole="radiogroup" accessibilityLabel="Độ nóng" style={styles.segments}>
            {HEATS.map((value) => (
              <Segment
                key={value}
                testID={`partner-heat-${value}`}
                label={`${PARTNER_HEATS[value].label} ${PARTNER_HEATS[value].stars}★`}
                on={heat === value}
                onPress={() => setHeat(value)}
              />
            ))}
          </View>
          <TextInput
            testID="partner-text"
            accessibilityLabel="Nội dung lá"
            value={text}
            maxLength={PARTNER_CARD_MAX_LENGTH}
            multiline
            onChangeText={setText}
            placeholder={type === 'dare' ? `${names[recipient]} sẽ làm gì?` : `${names[recipient]} sẽ trả lời câu gì?`}
            placeholderTextColor="#8a8a8a"
            style={styles.input}
          />
          <View style={styles.ideas}>
            <Lightbulb size={14} color="#fde68a" />
            {ideas.map((idea) => (
              <Pressable key={idea} testID="partner-idea" accessibilityRole="button" onPress={() => setText(idea)} style={styles.idea}>
                <Text style={styles.ideaText} numberOfLines={1}>{idea}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
      {written.length > 0 && (
        <View style={styles.list} accessibilityLabel="Lá đã viết">
          {written.map((card) => (
            <View key={card.id} style={styles.item}>
              <Text style={styles.itemKind}>{PARTNER_TYPE_LABELS[card.type]} · {PARTNER_HEATS[card.heat].stars}★</Text>
              <Text style={styles.itemText} numberOfLines={1}>{card.text}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Bỏ lá "${card.text}"`}
                onPress={() => onRemove(card.id)}
                hitSlop={6}
                style={styles.remove}
              >
                <X size={16} color="#d4d4d4" />
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </EventPanel>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, alignSelf: 'stretch', maxWidth: 520, width: '100%' },
  flex: { flex: 1 },
  form: { alignSelf: 'stretch', gap: 8, maxWidth: 520, width: '100%' },
  segments: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.3)' },
  segment: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 10, paddingHorizontal: 6 },
  segmentOn: { backgroundColor: 'rgba(244,63,94,0.25)', borderWidth: 1, borderColor: 'rgba(251,113,133,0.6)' },
  segmentText: { fontFamily: FONTS.bodySemiBold, fontSize: 13, color: '#d4d4d4' },
  segmentTextOn: { color: '#fff' },
  input: {
    minHeight: 72,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONTS.bodyRegular,
    fontSize: 15,
    color: '#fff',
    textAlignVertical: 'top',
  },
  ideas: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  idea: {
    maxWidth: '100%',
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  ideaText: { fontFamily: FONTS.bodyMedium, fontSize: 13, color: '#e5e5e5' },
  list: { alignSelf: 'stretch', gap: 6, maxWidth: 520, width: '100%' },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 12,
    paddingVertical: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  itemKind: { fontFamily: FONTS.bodySemiBold, fontSize: 12, color: '#fde68a' },
  itemText: { flex: 1, fontFamily: FONTS.bodyRegular, fontSize: 14, color: '#f5f5f5' },
  remove: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
});
