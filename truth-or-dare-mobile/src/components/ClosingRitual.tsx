/**
 * After the last card: rest, the favourite moment of each player, a note for the other.
 * Every step can be skipped. Same steps and words as the web's ClosingRitual.
 */
import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { ArrowLeft, ArrowRight, BookHeart, Heart, MoonStar, Play, Square } from 'lucide-react-native';
import type { Player, PlayerIndex } from '@/shared/types';
import { JOURNAL_NOTE_MAX, type GameHighlight } from '@/shared/utils/gameJournal';
import { soundEngine } from '@/utils/audio';
import { AppModal } from '@/components/AppModal';
import { TableButton } from '@/components/game/TableButton';
import { useActionGuard } from '@/components/game/useActionGuard';
import { FONTS } from '@/theme';

export interface ClosingResult {
  moments: [string | null, string | null];
  notes: [string, string];
}

interface ClosingRitualProps {
  players: readonly [Player, Player];
  highlights: readonly GameHighlight[];
  /** Changes when the Back button asks for the step before; before the first one comes the summary. */
  backRequestId: number;
  /** What the couple keeps in the journal; null when they keep nothing. */
  onFinish: (result: ClosingResult | null) => void;
  reduceMotion: boolean;
}

const WHOLE_EVENING = 'Cả buổi tối';
const BREATH_SECONDS = 60;
/** Four seconds in, four seconds out. */
const BREATH_HALF = 4;

const KIND_LABELS: Record<GameHighlight['kind'], string> = {
  truth: 'Sự thật',
  dare: 'Thử thách',
  clothing: 'Trang phục',
  position: 'Tư thế',
  final: 'Lá cuối',
};

/** A minute of breathing together. Nothing moves with reduced motion; the words lead instead. */
const Breathing: React.FC<{ reduceMotion: boolean }> = ({ reduceMotion }) => {
  const [elapsed, setElapsed] = useState<number | null>(null);
  const running = elapsed !== null && elapsed < BREATH_SECONDS;
  useEffect(() => {
    if (!running) return;
    const timeout = setTimeout(() => setElapsed((value) => (value === null ? value : value + 1)), 1000);
    return () => clearTimeout(timeout);
  }, [running, elapsed]);
  const breathingIn = running && Math.floor(elapsed / BREATH_HALF) % 2 === 0;
  const size = useSharedValue(1);
  useEffect(() => {
    size.set(withTiming(breathingIn && !reduceMotion ? 1.28 : 1, { duration: BREATH_HALF * 1000, easing: Easing.inOut(Easing.sin) }));
  }, [breathingIn, reduceMotion, size]);
  const circle = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));

  return (
    <View style={styles.breath}>
      <Animated.View style={[styles.breathCircle, circle]}>
        <Heart size={34} color="#ffe4e6" fill="rgba(253,164,175,0.6)" />
      </Animated.View>
      <Text style={styles.breathText} accessibilityLiveRegion="polite">
        {running ? (breathingIn ? 'Hít vào thật chậm…' : 'Thở ra…') : elapsed === null ? '' : 'Ôm nhau thêm chút nữa nhé.'}
      </Text>
      <TableButton
        testID="closing-breath"
        icon={running ? <Square size={13} color="#f5f5f5" /> : <Play size={15} color="#f5f5f5" />}
        label={running ? `Dừng · còn ${BREATH_SECONDS - elapsed}s` : elapsed === null ? 'Thở cùng nhau 1 phút' : 'Thêm 1 phút'}
        onPress={() => setElapsed(running ? null : 0)}
      />
    </View>
  );
};

type Step = 'rest' | 'moment-0' | 'moment-1' | 'notes';
const STEPS: readonly Step[] = ['rest', 'moment-0', 'moment-1', 'notes'];

export const ClosingRitual: React.FC<ClosingRitualProps> = ({ players, highlights, backRequestId, onFinish, reduceMotion }) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [moments, setMoments] = useState<ClosingResult['moments']>([null, null]);
  const [notes, setNotes] = useState<ClosingResult['notes']>(['', '']);
  const step = STEPS[stepIndex];
  const guarded = useActionGuard(stepIndex);

  useEffect(() => {
    soundEngine.setMusicHeat(0);
    soundEngine.play('closing');
  }, []);

  const go = (by: 1 | -1) => {
    soundEngine.playTick();
    setStepIndex((index) => Math.max(0, Math.min(STEPS.length - 1, index + by)));
  };
  const next = guarded(() => go(1));
  const previous = guarded(() => go(-1));

  const handledBackRef = useRef(backRequestId);
  useEffect(() => {
    if (backRequestId === handledBackRef.current) return;
    handledBackRef.current = backRequestId;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- as on the web: one step per press of Back
    if (stepIndex > 0) go(-1);
    else onFinish(null);
    // Once for each press.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backRequestId]);

  const pickMoment = (who: PlayerIndex, text: string) => {
    soundEngine.playTick();
    setMoments((current) => (who === 0
      ? [current[0] === text ? null : text, current[1]]
      : [current[0], current[1] === text ? null : text]));
  };
  const writeNote = (who: PlayerIndex, text: string) =>
    setNotes((current) => (who === 0 ? [text, current[1]] : [current[0], text]));

  const renderMoment = (who: PlayerIndex) => {
    const options = [{ id: 'evening', label: 'Không chỉ một lá', text: WHOLE_EVENING }, ...highlights.map((item) => ({
      id: item.id,
      label: `${KIND_LABELS[item.kind]} · lượt ${item.round}`,
      text: item.text,
    }))];
    return (
      <>
        <Text style={styles.title} accessibilityRole="header">{players[who].avatar} {players[who].name} thích nhất lúc nào?</Text>
        <Text style={styles.lead}>Kể cho nhau nghe, rồi chọn một khoảnh khắc để nhớ.</Text>
        <View style={styles.moments}>
          {options.map((option) => {
            const selected = moments[who] === option.text;
            return (
              <Pressable
                key={option.id}
                testID="closing-moment"
                accessibilityRole="button"
                aria-selected={selected}
                onPress={() => pickMoment(who, option.text)}
                style={[styles.moment, selected && styles.momentSelected]}
              >
                <Text style={styles.momentLabel}>{option.label}</Text>
                <Text style={styles.momentText} numberOfLines={4}>{option.text}</Text>
              </Pressable>
            );
          })}
        </View>
      </>
    );
  };

  const actions = step === 'notes'
    ? (
      <View style={styles.actions}>
        <TableButton testID="closing-discard" label="Không lưu" onPress={guarded(() => onFinish(null))} style={styles.flex} />
        <TableButton testID="closing-save" variant="primary" label="Lưu vào nhật ký" onPress={guarded(() => onFinish({ moments, notes }))} style={styles.flex} />
      </View>
    )
    : (
      <View style={styles.actions}>
        <TableButton
          testID="closing-next"
          variant="primary"
          label={step === 'rest' ? 'Tiếp' : moments[step === 'moment-0' ? 0 : 1] ? 'Tiếp' : 'Bỏ qua bước này'}
          icon={<ArrowRight size={16} color="#171717" />}
          onPress={next}
          style={styles.flex}
        />
      </View>
    );

  return (
    // Back goes one step back; before the first step, to the summary. While this modal is open,
    // Android hands Back to onRequestClose and not to the screen's BackHandler.
    <AppModal
      visible
      onRequestClose={() => (stepIndex > 0 ? go(-1) : onFinish(null))}
      backdropColor="rgba(12,6,9,0.98)"
      contentContainerStyle={styles.area}
    >
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.panel}>
        <View style={styles.top}>
          <View style={styles.topLeft}>
            {stepIndex > 0 && (
              <Pressable testID="closing-back" accessibilityRole="button" accessibilityLabel="Bước trước" onPress={previous} style={styles.back}>
                <ArrowLeft size={20} color="#e5e5e5" />
              </Pressable>
            )}
            <Text style={styles.count}>Khép lại · {step === 'rest' ? 1 : step === 'notes' ? 3 : 2}/3</Text>
          </View>
          <Pressable testID="closing-skip" accessibilityRole="button" onPress={() => onFinish(null)} style={styles.skip}>
            <Text style={styles.skipText}>Xem tổng kết</Text>
          </Pressable>
        </View>
        <Animated.View key={step} entering={reduceMotion ? FadeIn.duration(80) : FadeInDown.duration(280)} style={styles.step}>
          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {step === 'rest' && (
              <>
                <View style={styles.seal}><MoonStar size={22} color="#ffe4e6" /></View>
                <Text style={styles.title} accessibilityRole="header">Nghỉ một chút, ôm nhau nhé</Text>
                <Text style={styles.lead}>Ván đã khép lại. Nằm sát vào nhau, uống chút nước, hỏi nhau thấy thế nào.</Text>
                <Breathing reduceMotion={reduceMotion} />
              </>
            )}
            {step === 'moment-0' && renderMoment(0)}
            {step === 'moment-1' && renderMoment(1)}
            {step === 'notes' && (
              <>
                <View style={styles.seal}><BookHeart size={22} color="#ffe4e6" /></View>
                <Text style={styles.title} accessibilityRole="header">Nhắn cho nhau một câu</Text>
                <Text style={styles.lead}>Một lời cảm ơn, một điều muốn lặp lại. Để trống cũng được.</Text>
                <View style={styles.notes}>
                  {([0, 1] as const).map((who) => (
                    <View key={who} style={styles.note}>
                      <Text style={styles.noteLabel}>{players[who].name} nhắn {players[who === 0 ? 1 : 0].name}</Text>
                      <TextInput
                        testID={`closing-note-${who}`}
                        value={notes[who]}
                        maxLength={JOURNAL_NOTE_MAX}
                        multiline
                        onChangeText={(text) => writeNote(who, text)}
                        placeholder="Viết vài chữ…"
                        placeholderTextColor="#8a8a8a"
                        style={styles.noteInput}
                      />
                      <Text style={styles.noteCount}>{notes[who].length}/{JOURNAL_NOTE_MAX}</Text>
                    </View>
                  ))}
                </View>
                <Text style={styles.small}>Nhật ký chỉ nằm trên máy này, không gửi lên mạng. Xóa được bất cứ lúc nào ở trang đầu.</Text>
              </>
            )}
          </ScrollView>
          {actions}
        </Animated.View>
      </KeyboardAvoidingView>
    </AppModal>
  );
};

const styles = StyleSheet.create({
  area: { alignItems: 'stretch', justifyContent: 'center' },
  panel: { flex: 1, width: '100%', maxWidth: 760, alignSelf: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  topLeft: { flexDirection: 'row', alignItems: 'center' },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -10 },
  count: { fontFamily: FONTS.bodySemiBold, fontSize: 12, color: '#ffe4e6' },
  skip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 10 },
  skipText: { fontFamily: FONTS.bodySemiBold, fontSize: 14, color: '#e5e5e5' },
  step: { flex: 1, gap: 8 },
  body: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 6 },
  seal: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(253,164,175,0.35)',
    backgroundColor: 'rgba(244,63,94,0.12)',
  },
  title: { fontFamily: FONTS.serifBold, fontSize: 24, color: '#fff', textAlign: 'center' },
  lead: { fontFamily: FONTS.bodyRegular, fontSize: 14, lineHeight: 21, color: '#e5e5e5', textAlign: 'center', maxWidth: 520 },
  breath: { alignItems: 'center', gap: 8, marginTop: 6 },
  breathCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(244,63,94,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(253,164,175,0.35)',
  },
  breathText: { fontFamily: FONTS.bodySemiBold, fontSize: 15, color: '#fff1f2', minHeight: 22 },
  moments: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', alignSelf: 'stretch' },
  moment: {
    flexBasis: 200,
    flexGrow: 1,
    maxWidth: 340,
    gap: 3,
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  momentSelected: { borderColor: 'rgba(253,230,138,0.75)', backgroundColor: 'rgba(253,230,138,0.1)' },
  momentLabel: { fontFamily: FONTS.bodySemiBold, fontSize: 12, color: '#fde68a' },
  momentText: { fontFamily: FONTS.bodyRegular, fontSize: 14, lineHeight: 19, color: '#fafafa' },
  notes: { flexDirection: 'row', gap: 10, alignSelf: 'stretch' },
  note: { flex: 1 },
  noteLabel: { fontFamily: FONTS.bodySemiBold, fontSize: 14, color: '#fff', marginBottom: 4 },
  noteInput: {
    minHeight: 74,
    maxHeight: 110,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    backgroundColor: 'rgba(0,0,0,0.3)',
    color: '#fff',
    fontFamily: FONTS.bodyRegular,
    fontSize: 15,
    textAlignVertical: 'top',
  },
  noteCount: { fontFamily: FONTS.bodyRegular, fontSize: 12, color: '#d4d4d4', textAlign: 'right', marginTop: 2 },
  small: { fontFamily: FONTS.bodyRegular, fontSize: 12, lineHeight: 17, color: '#d4d4d4', textAlign: 'center' },
  actions: { flexDirection: 'row', gap: 8, paddingTop: 4 },
  flex: { flex: 1 },
});
