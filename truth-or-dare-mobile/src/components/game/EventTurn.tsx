import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { Check, Dices, EyeOff, Heart, HeartHandshake, Repeat2, ScrollText, Sparkles, type LucideIcon } from 'lucide-react-native';
import type { Player } from '@/shared/types';
import type { MatchQuestion } from '@/shared/data/eventQuestions';
import type { DiceRoll } from '@/shared/data/eventDice';
import type { TableRule } from '@/shared/data/tableRules';
import {
  BLINDFOLD_STAR_REWARD,
  DICE_STAR_REWARD,
  DOUBLE_MULTIPLIER,
  MATCH_QUESTION_COUNT,
  MATCH_STAR_REWARD,
  RULE_STAR_REWARD,
  RULE_TURNS,
  countMatches,
  fillNames,
  type DueGameEvent,
} from '@/shared/utils/gameEvents';
import { soundEngine } from '@/utils/audio';
import { FONTS } from '@/theme';
import { TableButton } from './TableButton';
import { tableText } from './tableStyles';
import { SmallText } from './SmallText';
import { useActionGuard } from './useActionGuard';

interface EventTurnProps {
  event: DueGameEvent;
  /** The player whose turn it is, then the partner. */
  player: Player;
  partner: Player;
  /** Names in seat order, for the answers of a question. */
  seatNames: readonly [string, string];
  /** Questions of a running "Đoán ý" turn; null before it starts. */
  questions: readonly MatchQuestion[] | null;
  /** What the dice said in a running "Xúc xắc" turn; null before they are rolled. */
  dice: DiceRoll | null;
  /** Nobody may read over the shoulder after the table was hidden. */
  concealed: boolean;
  reduceMotion: boolean;
  onAccept: () => void;
  onRefuse: () => void;
  onMatchDone: (matches: number) => void;
  /** "Xúc xắc" finished: done (stars) or skipped. */
  onDiceDone: (done: boolean) => void;
}

const INTRO: Record<DueGameEvent['kind'], { icon: LucideIcon; title: string; action: string }> = {
  match: { icon: HeartHandshake, title: 'Đoán ý nhau', action: 'Bắt đầu' },
  swap: { icon: Repeat2, title: 'Đổi vai', action: 'Đổi vai' },
  double: { icon: Sparkles, title: 'Nhân đôi Tim Hồng', action: 'Nhận cơ hội' },
  blindfold: { icon: EyeOff, title: 'Bịt mắt', action: 'Nhận thử thách' },
  dice: { icon: Dices, title: 'Xúc xắc', action: 'Lắc xúc xắc' },
  rule: { icon: ScrollText, title: 'Luật tạm thời', action: 'Rút luật' },
};

const introText = (event: DueGameEvent, player: string, partner: string): string => {
  if (event.kind === 'match') {
    return `${MATCH_QUESTION_COUNT} câu hỏi, mỗi người bí mật chọn một đáp án. Mỗi câu chọn giống nhau, cả hai được +${MATCH_STAR_REWARD}★.`;
  }
  if (event.kind === 'swap') return `${partner} xem trước hai lá và chọn lá nào ${player} sẽ làm.`;
  if (event.kind === 'blindfold') return `Lá kế tiếp của ${player}: ${player} nhắm mắt, ${partner} đọc to lá bài. Làm xong được +${BLINDFOLD_STAR_REWARD}★.`;
  if (event.kind === 'dice') return `Lắc ra một hành động, một chỗ và số giây. ${player} làm cho ${partner}, xong được +${DICE_STAR_REWARD}★.`;
  if (event.kind === 'rule') return `Một luật nhỏ cho ${RULE_TURNS} lượt tới. Giữ được thì mỗi người +${RULE_STAR_REWARD}★.`;
  return `Lá hoàn thành kế tiếp cho gấp ${DOUBLE_MULTIPLIER === 2 ? 'đôi' : DOUBLE_MULTIPLIER} % Tim Hồng.`;
};

/** The text scrolls when the screen is low; the footer (the main buttons) always stays on screen. */
export const EventPanel: React.FC<{ reduceMotion: boolean; footer?: React.ReactNode; children: React.ReactNode }> = ({ reduceMotion, footer, children }) => (
  <Animated.View entering={reduceMotion ? FadeIn.duration(80) : FadeInDown.duration(500)} style={styles.panel}>
    <ScrollView style={styles.panelScroll} contentContainerStyle={styles.panelContent} persistentScrollbar indicatorStyle="white">
      {children}
    </ScrollView>
    {footer ? <View style={styles.panelFooter}>{footer}</View> : null}
  </Animated.View>
);

export const EventSeal: React.FC<{ icon: LucideIcon }> = ({ icon: Icon }) => (
  <View style={styles.seal}><Icon size={22} color="#fecdd3" /></View>
);

type MatchStage = { who: 0 | 1; step: 'gate' } | { who: 0 | 1; step: 'answer' } | { step: 'result' };

/** Both answer the same questions in secret on one device, then compare. */
const MatchTurn: React.FC<{
  questions: readonly MatchQuestion[];
  names: readonly [string, string];
  seatNames: readonly [string, string];
  concealed: boolean;
  reduceMotion: boolean;
  onDone: (matches: number) => void;
}> = ({ questions, names, seatNames, concealed, reduceMotion, onDone }) => {
  const [stage, setStage] = useState<MatchStage>({ who: 0, step: 'gate' });
  const [answers, setAnswers] = useState<[number[], number[]]>([[], []]);
  const who = stage.step === 'result' ? 0 : stage.who;
  const questionIndex = answers[who].length;
  const guarded = useActionGuard(stage, questionIndex);

  // Hidden in the middle of an answer: the same person starts again from the gate, answers kept.
  useEffect(() => {
    if (!concealed) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- as on the web: hiding sends the answer back to its gate
    setStage((current) => (current.step === 'answer' ? { who: current.who, step: 'gate' } : current));
  }, [concealed]);

  const matches = countMatches(answers[0], answers[1]);
  useEffect(() => {
    if (stage.step === 'result' && matches > 0) soundEngine.play('match');
    // Once, when the answers are turned over.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage.step]);

  const answer = (choice: number) => {
    if (stage.step !== 'answer') return;
    soundEngine.playTick();
    const mine = [...answers[stage.who], choice];
    setAnswers(stage.who === 0 ? [mine, answers[1]] : [answers[0], mine]);
    if (mine.length < questions.length) return;
    setStage(stage.who === 0 ? { who: 1, step: 'gate' } : { step: 'result' });
  };

  if (stage.step === 'result') {
    return (
      <EventPanel
        key="result"
        reduceMotion={reduceMotion}
        footer={(
          <>
            <Text style={tableText.body}>
              {matches > 0 ? `Cả hai được +${matches * MATCH_STAR_REWARD}★ mỗi người.` : 'Hỏi nhau xem vì sao nhé, rồi chơi tiếp.'}
            </Text>
            <TableButton testID="event-done" variant="primary" label="Chơi tiếp" onPress={guarded(() => onDone(matches))} style={styles.wide} />
          </>
        )}
      >
        <Text style={styles.kicker}>Đoán ý nhau</Text>
        <Text style={styles.title} accessibilityRole="header">
          {matches === questions.length ? 'Đúng là hiểu nhau!' : matches > 0 ? `Trùng ${matches}/${questions.length} câu` : 'Lần này mỗi người một ý'}
        </Text>
        <View style={styles.results}>
          {questions.map((question, index) => {
            const same = answers[0][index] === answers[1][index];
            return (
              <View key={question.id} style={[styles.result, same && styles.resultSame]}>
                <View style={styles.resultHead}>
                  <Text style={styles.resultQuestion}>{fillNames(question.text, seatNames)}</Text>
                  {same && (
                    <View style={styles.same}>
                      <Check size={14} color="#a7f3d0" />
                      <Text style={styles.sameText}>Trùng</Text>
                    </View>
                  )}
                </View>
                <View style={styles.resultAnswers}>
                  {names.map((name, player) => (
                    <View key={player} style={styles.resultAnswer}>
                      <Text style={styles.answerWho} numberOfLines={1}>{name} chọn</Text>
                      <Text style={styles.answerText}>{fillNames(question.options[answers[player][index]] ?? '', seatNames)}</Text>
                    </View>
                  ))}
                </View>
              </View>
            );
          })}
        </View>
      </EventPanel>
    );
  }

  const name = names[stage.who];
  const other = names[stage.who === 0 ? 1 : 0];
  if (stage.step === 'gate') {
    return (
      <EventPanel
        key={`gate-${stage.who}`}
        reduceMotion={reduceMotion}
        footer={(
          <TableButton
            testID="match-ready"
            variant="primary"
            label={`${name} sẵn sàng`}
            onPress={guarded(() => setStage({ who: stage.who, step: 'answer' }))}
            style={styles.wide}
          />
        )}
      >
        <EventSeal icon={EyeOff} />
        <Text style={styles.title} accessibilityRole="header">{stage.who === 0 ? `${name} trả lời trước` : `Đưa máy cho ${name}`}</Text>
        <Text style={tableText.body}>
          {stage.who === 0
            ? `${other} nhìn đi chỗ khác một chút nhé.`
            : `Đáp án của ${other} đã được giữ kín. Chọn điều ${name} nghĩ ${other} cũng sẽ chọn.`}
        </Text>
      </EventPanel>
    );
  }

  const question = questions[Math.min(questionIndex, questions.length - 1)];
  return (
    <EventPanel key={`question-${stage.who}-${question.id}`} reduceMotion={reduceMotion}>
      <Text style={styles.kicker}>{name} · câu {questionIndex + 1}/{questions.length}</Text>
      <Text style={styles.title} accessibilityRole="header">{fillNames(question.text, seatNames)}</Text>
      <View style={styles.options}>
        {question.options.map((option, index) => (
          <Pressable
            key={option}
            testID="match-answer"
            accessibilityRole="button"
            onPress={guarded(() => answer(index))}
            style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
          >
            <Text style={styles.optionText}>{fillNames(option, seatNames)}</Text>
          </Pressable>
        ))}
      </View>
    </EventPanel>
  );
};

/** "Xúc xắc": what the dice said, a countdown, then done or skipped. */
const DiceTurn: React.FC<{
  roll: DiceRoll;
  player: string;
  partner: string;
  reduceMotion: boolean;
  onDone: (done: boolean) => void;
}> = ({ roll, player, partner, reduceMotion, onDone }) => {
  /** Seconds left; null until "Bắt đầu". */
  const [left, setLeft] = useState<number | null>(null);
  const guarded = useActionGuard(left === null);
  useEffect(() => {
    soundEngine.play('match');
  }, []);
  useEffect(() => {
    if (left === null || left <= 0) return undefined;
    const tick = setTimeout(() => setLeft((value) => (value === null ? null : value - 1)), 1000);
    return () => clearTimeout(tick);
  }, [left]);
  useEffect(() => {
    if (left === 0) soundEngine.playTimerAlarm(1500);
  }, [left]);
  useEffect(() => () => soundEngine.stopTimerAlarm(), []);

  return (
    <EventPanel
      key="dice"
      reduceMotion={reduceMotion}
      footer={(
        <>
          <View style={styles.row}>
            <TableButton testID="dice-skip" label="Bỏ qua" onPress={guarded(() => onDone(false))} style={styles.flex} />
            {left === null ? (
              <TableButton testID="dice-start" variant="primary" label={`Bắt đầu · ${roll.seconds} giây`} onPress={guarded(() => setLeft(roll.seconds))} style={styles.flex} />
            ) : (
              <TableButton testID="dice-done" variant="primary" label={`Xong · +${DICE_STAR_REWARD}★`} onPress={guarded(() => onDone(true))} style={styles.flex} />
            )}
          </View>
          <SmallText>Không hợp thì bỏ qua, không bị phạt.</SmallText>
        </>
      )}
    >
      <EventSeal icon={Dices} />
      <Text style={styles.kicker}>Xúc xắc · {player} làm cho {partner}</Text>
      <Text style={[styles.title, { fontSize: 26 }]} accessibilityRole="header">{roll.action} {roll.place}</Text>
      <Text style={styles.countdown} accessibilityLiveRegion="polite">
        {left === null ? `${roll.seconds} giây` : left > 0 ? `Còn ${left} giây` : 'Hết giờ'}
      </Text>
    </EventPanel>
  );
};

/** The table rule ran its turns: did the couple keep it? Kept, both earn stars. */
export const RuleCheck: React.FC<{
  rule: TableRule;
  reduceMotion: boolean;
  onAnswer: (kept: boolean) => void;
}> = ({ rule, reduceMotion, onAnswer }) => {
  const guarded = useActionGuard(rule.id);
  useEffect(() => {
    soundEngine.play('event');
  }, []);
  return (
    <EventPanel
      key={`rule-${rule.id}`}
      reduceMotion={reduceMotion}
      footer={(
        <View style={styles.row}>
          <TableButton testID="rule-broken" label="Chưa giữ được" onPress={guarded(() => onAnswer(false))} style={styles.flex} />
          <TableButton testID="rule-kept" variant="primary" label={`Giữ được · +${RULE_STAR_REWARD}★`} onPress={guarded(() => onAnswer(true))} style={styles.flex} />
        </View>
      )}
    >
      <EventSeal icon={ScrollText} />
      <Text style={styles.kicker}>Hết {RULE_TURNS} lượt của luật</Text>
      <Text style={[styles.title, { fontSize: 26 }]} accessibilityRole="header">Giữ được luật chứ?</Text>
      <Text style={tableText.body}>“{rule.text}”. Cả hai cùng giữ được thì mỗi người +{RULE_STAR_REWARD}★.</Text>
    </EventPanel>
  );
};

/** An event turn: what it is, and the choice to play it or not. */
export const EventTurn: React.FC<EventTurnProps> = ({
  event,
  player,
  partner,
  seatNames,
  questions,
  dice,
  concealed,
  reduceMotion,
  onAccept,
  onRefuse,
  onMatchDone,
  onDiceDone,
}) => {
  const running = (event.kind === 'match' && questions !== null) || (event.kind === 'dice' && dice !== null);
  useEffect(() => {
    if (running) return;
    soundEngine.play('event');
    // Once for each event that comes up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.index]);

  if (running && event.kind === 'dice' && dice) {
    return <DiceTurn roll={dice} player={player.name} partner={partner.name} reduceMotion={reduceMotion} onDone={onDiceDone} />;
  }
  if (running && questions) {
    return (
      <MatchTurn
        questions={questions}
        names={[player.name, partner.name]}
        seatNames={seatNames}
        concealed={concealed}
        reduceMotion={reduceMotion}
        onDone={onMatchDone}
      />
    );
  }

  const intro = INTRO[event.kind];
  return (
    <EventPanel
      key="intro"
      reduceMotion={reduceMotion}
      footer={(
        <>
          <View style={styles.row}>
            <TableButton testID="event-skip" label="Bỏ qua" onPress={onRefuse} style={styles.flex} />
            <TableButton testID="event-start" variant="primary" label={intro.action} onPress={onAccept} style={styles.flex} />
          </View>
          <SmallText>Bỏ qua sự kiện không bị phạt, ván vẫn tiếp tục như thường.</SmallText>
        </>
      )}
    >
      <EventSeal icon={intro.icon} />
      <View style={styles.eventLine}>
        <Heart size={14} color="#fda4af" fill="rgba(251,113,133,0.7)" />
        <Text style={styles.kicker}>Lượt sự kiện · Tim Hồng {event.milestone}%</Text>
      </View>
      <Text style={[styles.title, { fontSize: 26 }]} accessibilityRole="header">{intro.title}</Text>
      <Text style={tableText.body}>{introText(event, player.name, partner.name)}</Text>
    </EventPanel>
  );
};

/** Shared with the pace check-in (PaceCheck), which sits in the same panel. */
export const eventStyles = StyleSheet.create({
  eventLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  kicker: { fontFamily: FONTS.bodySemiBold, fontSize: 13, color: '#fde68a', textAlign: 'center' },
  title: { fontFamily: FONTS.serifBold, fontSize: 21, color: '#fff', textAlign: 'center' },
});

const styles = StyleSheet.create({
  panel: {
    flex: 1,
    alignSelf: 'stretch',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(253,164,175,0.25)',
    backgroundColor: 'rgba(26,11,17,0.92)',
  },
  panelScroll: { flex: 1 },
  panelContent: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 14 },
  panelFooter: { alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingTop: 4, paddingBottom: 12 },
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
  ...eventStyles,
  row: { flexDirection: 'row', gap: 8, alignSelf: 'stretch', maxWidth: 440, width: '100%' },
  flex: { flex: 1 },
  wide: { alignSelf: 'stretch', maxWidth: 440, width: '100%' },
  countdown: { fontFamily: FONTS.bodySemiBold, fontSize: 15, color: '#ffe4e6', fontVariant: ['tabular-nums'] },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignSelf: 'stretch', justifyContent: 'center' },
  option: {
    flexBasis: '46%',
    flexGrow: 1,
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  optionPressed: { borderColor: 'rgba(253,230,138,0.6)', backgroundColor: 'rgba(253,230,138,0.1)' },
  optionText: { fontFamily: FONTS.bodySemiBold, fontSize: 15, color: '#fafafa', textAlign: 'center' },
  results: { alignSelf: 'stretch', gap: 8 },
  result: { padding: 10, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', backgroundColor: 'rgba(255,255,255,0.04)' },
  resultSame: { borderColor: 'rgba(110,231,183,0.4)', backgroundColor: 'rgba(52,211,153,0.08)' },
  resultHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  resultQuestion: { fontFamily: FONTS.bodySemiBold, fontSize: 14, color: '#fff', flex: 1 },
  same: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  sameText: { fontFamily: FONTS.bodySemiBold, fontSize: 12, color: '#a7f3d0' },
  resultAnswers: { flexDirection: 'row', gap: 8, marginTop: 6 },
  resultAnswer: { flex: 1 },
  answerWho: { fontFamily: FONTS.bodyRegular, fontSize: 12, color: '#d4d4d4' },
  answerText: { fontFamily: FONTS.bodyMedium, fontSize: 14, color: '#fff1f2' },
});
