import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CheckCircle2, Eye, FastForward, Feather, Layers, Layers2, Shuffle, Sparkles, Timer as TimerIcon, TrendingUp, XCircle } from 'lucide-react-native';
import {
  DIFFICULTY_BOOST_STAR_COST,
  POSITION_FAMILY_STAR_COST,
  POSITION_PAIR_STAR_COST,
  POSITION_REROLL_STAR_COST,
  REROLL_STAR_COST,
} from '@/shared/utils/rewards';
import { FONTS } from '@/theme';
import { HoldBar } from './FinalChoice';
import { TableButton } from './TableButton';
import { formatSeconds, useSmallPrint } from './tableStyles';
import { useHoldToConfirm } from './useHoldToConfirm';

interface IdleActions {
  state: 'idle';
  deck: 'standard' | 'position';
  playerName: string;
  /** Extra difficulty for the partner's next turn; null hides the option. */
  boost: { targetName: string; pending: boolean; affordable: boolean } | null;
  /** The shared wallet, for the paid draws of the Position deck; null hides them. */
  sharedBalance: number | null;
  onDraw: () => void;
  onBoost: () => void;
  onPair: () => void;
  onFamily: () => void;
}

interface AnswerActions {
  state: 'answer';
  /** A timed dare must be started before it can be completed. */
  startSeconds: number | null;
  skipLabel: string;
  completeLabel: string;
  /** null: the card cannot be swapped (a card the couple wrote); `note` says why. */
  reroll: { playerName: string; balance: number; used: boolean } | null;
  note?: string;
  /** The free swap for an easier card, once per player and game. */
  lighter: boolean;
  onSkip: () => void;
  onStart: () => void;
  onComplete: () => void;
  onReroll: () => void;
  onLighter: () => void;
}

interface PositionActions {
  state: 'position';
  completeLabel: string;
  /** Paid by the shared wallet, once per card. */
  reroll: { balance: number; used: boolean } | null;
  onSkip: () => void;
  onComplete: () => void;
  onReroll: () => void;
}

type TableActionsProps =
  | IdleActions
  | { state: 'moving'; text: string; onSkip: () => void }
  | { state: 'choose'; onBack: () => void }
  | { state: 'hidden'; luxury: boolean; onReveal: () => void }
  | AnswerActions
  | PositionActions
  | { state: 'final'; onFinish: () => void }
  | { state: 'none' };

const DARK = '#171717';
const NAVY = '#08101f';
const LIGHT = '#e5e5e5';

const Note: React.FC<{ icon?: React.ReactNode; text: string }> = ({ icon, text }) => {
  const small = useSmallPrint();
  return (
    <View style={styles.note}>
      {icon}
      <Text style={[styles.noteText, small(12)]}>{text}</Text>
    </View>
  );
};

/** Ends the game, so it is held a moment, like the choice of the last card: a stray tap does nothing. */
const FinishButton: React.FC<{ onFinish: () => void }> = ({ onFinish }) => {
  const { holding, holdProps } = useHoldToConfirm(onFinish);
  return (
    <TableButton
      testID="complete"
      variant="luxury"
      label={holding ? 'Giữ thêm chút…' : 'Giữ để khép lại ván'}
      accessibilityLabel="Giữ để khép lại ván chơi"
      holdProps={holdProps}
      overlay={<HoldBar holding={holding} />}
      style={styles.main}
    />
  );
};

/**
 * The buttons beside the card, in one column: the main choice at the top, quieter
 * extras below. Always the same place, so nothing jumps.
 */
export const TableActions: React.FC<TableActionsProps> = (props) => {
  switch (props.state) {
    case 'idle': {
      const luxury = props.deck === 'position';
      return (
        <View style={styles.column}>
          <TableButton
            testID="draw"
            variant={luxury ? 'luxury' : 'primary'}
            icon={<Sparkles size={19} color={luxury ? NAVY : DARK} />}
            label={`${props.playerName} ${luxury ? 'rút lá Tư thế' : 'rút bài'}`}
            onPress={props.onDraw}
            style={styles.main}
          />
          <View style={styles.more}>
            {props.boost && (
              <TableButton
                testID="boost"
                variant="quiet"
                disabled={props.boost.pending || !props.boost.affordable}
                icon={<TrendingUp size={14} color="#fed7aa" />}
                label={props.boost.pending
                  ? `Đã đặt tăng khó cho ${props.boost.targetName}`
                  : `Tăng khó ${props.boost.targetName} · ${DIFFICULTY_BOOST_STAR_COST}★`}
                accessibilityLabel={`Tăng khó ${props.boost.targetName}: lượt kế tiếp khó hơn một bậc, tốn ${DIFFICULTY_BOOST_STAR_COST} sao`}
                onPress={props.onBoost}
              />
            )}
            {props.sharedBalance !== null && (props.sharedBalance < POSITION_PAIR_STAR_COST ? (
              <Note
                icon={<Layers2 size={14} color="#d4d4d4" />}
                text={`Rút 2 chọn 1 cần ${POSITION_PAIR_STAR_COST}★ · ví chung ${props.sharedBalance}★`}
              />
            ) : (
              <>
                <TableButton
                  testID="pair"
                  variant="quiet"
                  icon={<Layers2 size={14} color="#ead2ff" />}
                  label={`Rút 2 chọn 1 · ${POSITION_PAIR_STAR_COST}★`}
                  accessibilityLabel={`Rút 2 chọn 1: mở hai lá rồi giữ một, tốn ${POSITION_PAIR_STAR_COST} sao của ví chung`}
                  onPress={props.onPair}
                />
                {props.sharedBalance >= POSITION_FAMILY_STAR_COST && (
                  <TableButton
                    testID="family-open"
                    variant="quiet"
                    icon={<Layers size={14} color="#f7e7b0" />}
                    label={`Chọn nhóm · ${POSITION_FAMILY_STAR_COST}★`}
                    accessibilityLabel={`Chọn nhóm tư thế cho lá kế tiếp, tốn ${POSITION_FAMILY_STAR_COST} sao của ví chung`}
                    onPress={props.onFamily}
                  />
                )}
              </>
            ))}
          </View>
        </View>
      );
    }
    case 'moving':
      return (
        <View style={styles.column}>
          <Text accessibilityLiveRegion="polite" style={styles.moving}>{props.text}</Text>
          <View style={styles.more}>
            <TableButton testID="fast-forward" variant="quiet" icon={<FastForward size={14} color={LIGHT} />} label="Mở nhanh" onPress={props.onSkip} />
          </View>
        </View>
      );
    case 'choose':
      return (
        <View style={styles.column}>
          <TableButton testID="choose-back" label="Quay lại" onPress={props.onBack} style={styles.main} />
        </View>
      );
    case 'hidden':
      return (
        <View style={styles.column}>
          <TableButton
            testID="reveal"
            variant={props.luxury ? 'luxury' : 'primary'}
            icon={<Eye size={19} color={props.luxury ? NAVY : DARK} />}
            label="Xem nội dung"
            onPress={props.onReveal}
            style={styles.main}
          />
        </View>
      );
    case 'answer': {
      const { reroll } = props;
      const mustStart = props.startSeconds !== null;
      return (
        <View style={styles.column}>
          {mustStart ? (
            <TableButton
              testID="start-timer"
              variant="primary"
              icon={<TimerIcon size={19} color={DARK} />}
              label={`Bắt đầu · ${formatSeconds(props.startSeconds ?? 0)}`}
              onPress={props.onStart}
              style={styles.main}
            />
          ) : (
            <TableButton
              testID="complete"
              variant="primary"
              icon={<CheckCircle2 size={19} color={DARK} />}
              label={props.completeLabel}
              onPress={props.onComplete}
              style={styles.main}
            />
          )}
          <TableButton testID="skip" icon={<XCircle size={16} color="#d4d4d4" />} label={props.skipLabel} onPress={props.onSkip} />
          <View style={styles.more}>
            {props.lighter && (
              <TableButton
                testID="lighter"
                variant="quiet"
                icon={<Feather size={14} color="#a7f3d0" />}
                label="Lá nhẹ hơn"
                accessibilityLabel="Lá nhẹ hơn: đổi miễn phí, mỗi người một lần trong ván"
                onPress={props.onLighter}
              />
            )}
            {reroll === null ? (
              props.note ? <Note text={props.note} /> : null
            ) : reroll.used ? (
              <Note text="Đã đổi bài trong lượt này" />
            ) : reroll.balance < REROLL_STAR_COST ? (
              <Note
                icon={<Shuffle size={14} color="#d4d4d4" />}
                text={`Đổi lá cần ${REROLL_STAR_COST}★ · ${reroll.playerName} có ${reroll.balance}★`}
              />
            ) : (
              <TableButton
                testID="reroll"
                variant="quiet"
                icon={<Shuffle size={14} color={LIGHT} />}
                label={`Đổi lá khác · ${REROLL_STAR_COST}★ của ${reroll.playerName}`}
                accessibilityLabel={`Đổi lá khác, tốn ${REROLL_STAR_COST} sao của ${reroll.playerName}`}
                onPress={props.onReroll}
              />
            )}
          </View>
        </View>
      );
    }
    case 'position':
      return (
        <View style={styles.column}>
          <TableButton
            testID="complete"
            variant="luxury"
            icon={<CheckCircle2 size={19} color={NAVY} />}
            label={props.completeLabel}
            onPress={props.onComplete}
            style={styles.main}
          />
          <TableButton testID="skip" icon={<XCircle size={16} color="#d4d4d4" />} label="Bỏ qua" onPress={props.onSkip} />
          <View style={styles.more}>
            <Note text="Bỏ qua không bị phạt" />
            {props.reroll && !props.reroll.used && props.reroll.balance >= POSITION_REROLL_STAR_COST && (
              <TableButton
                testID="reroll"
                variant="quiet"
                icon={<Shuffle size={14} color={LIGHT} />}
                label={`Đổi lá khác · ${POSITION_REROLL_STAR_COST}★ ví chung`}
                accessibilityLabel={`Đổi lá khác, tốn ${POSITION_REROLL_STAR_COST} sao của ví chung`}
                onPress={props.onReroll}
              />
            )}
          </View>
        </View>
      );
    case 'final':
      return (
        <View style={styles.column}>
          <FinishButton onFinish={props.onFinish} />
          <View style={styles.more}>
            <Note text="Lá cuối chỉ là gợi ý, không bắt buộc." />
          </View>
        </View>
      );
    default:
      return <View style={styles.column} />;
  }
};

const styles = StyleSheet.create({
  column: { flex: 1, justifyContent: 'center', gap: 8 },
  main: { minHeight: 54 },
  more: { gap: 6, alignItems: 'stretch', marginTop: 2 },
  note: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 4 },
  noteText: { fontFamily: FONTS.bodyRegular, fontSize: 12, lineHeight: 16, color: '#d4d4d4', textAlign: 'center', flexShrink: 1 },
  moving: { fontFamily: FONTS.serifItalic, fontSize: 16, color: '#fde68a', textAlign: 'center' },
});
