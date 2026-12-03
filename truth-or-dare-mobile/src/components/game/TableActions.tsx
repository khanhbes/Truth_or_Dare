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
import { SURPRISE_TEXT } from '@/shared/data/surpriseCopy';
import { HoldBar } from './FinalChoice';
import { SpellTiles, type SpellTile } from './SpellTiles';
import { TableButton } from './TableButton';
import { formatSeconds, useSmallPrint } from './tableStyles';
import { useHoldToConfirm } from './useHoldToConfirm';

interface IdleActions {
  state: 'idle';
  deck: 'standard' | 'position';
  playerName: string;
  /** Extra difficulty for the partner's next turn, paid by the player's wallet; null hides the option. */
  boost: { targetName: string; pending: boolean; balance: number } | null;
  /** The shared wallet, for the paid draws of the Position deck; null hides them. */
  sharedBalance: number | null;
  /** Quà & bất ngờ: a gift makes the next "Rút 2 chọn 1" free. */
  freePair?: boolean;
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
  reroll: { playerName: string; balance: number; used: boolean; free?: boolean } | null;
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
  /** Paid by the shared wallet, once per card; `free`: a gift pays it. */
  reroll: { balance: number; used: boolean; free?: boolean } | null;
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

/** Tăng khó before a draw, or the two paid draws of the Position deck (the web's idleTiles). */
const idleTiles = (props: IdleActions): SpellTile[] => {
  if (props.deck === 'position') {
    if (props.sharedBalance === null) return [];
    const wallet = `Ví chung ${props.sharedBalance}★`;
    return [
      props.freePair ? {
        action: 'pair',
        icon: Layers2,
        name: 'Rút 2 chọn 1',
        cost: 0,
        wallet: SURPRISE_TEXT.freeTile,
        tone: 'lilac',
        status: 'ready',
        label: 'Rút 2 chọn 1: mở hai lá rồi giữ một, miễn phí nhờ quà',
        onUse: props.onPair,
      } : {
        action: 'pair',
        icon: Layers2,
        name: 'Rút 2 chọn 1',
        cost: POSITION_PAIR_STAR_COST,
        balance: props.sharedBalance,
        wallet,
        tone: 'lilac',
        status: props.sharedBalance >= POSITION_PAIR_STAR_COST ? 'ready' : 'short',
        label: `Rút 2 chọn 1: mở hai lá rồi giữ một, tốn ${POSITION_PAIR_STAR_COST} sao của ví chung`,
        onUse: props.onPair,
      },
      {
        action: 'family-open',
        icon: Layers,
        name: 'Chọn nhóm',
        cost: POSITION_FAMILY_STAR_COST,
        balance: props.sharedBalance,
        wallet,
        tone: 'gold',
        status: props.sharedBalance >= POSITION_FAMILY_STAR_COST ? 'ready' : 'short',
        label: `Chọn nhóm tư thế cho lá kế tiếp, tốn ${POSITION_FAMILY_STAR_COST} sao của ví chung`,
        onUse: props.onFamily,
      },
    ];
  }
  if (!props.boost) return [];
  const { boost } = props;
  return [{
    action: 'boost',
    icon: TrendingUp,
    name: `Tăng khó ${boost.targetName}`,
    cost: DIFFICULTY_BOOST_STAR_COST,
    balance: boost.balance,
    wallet: `Ví ${boost.balance}★`,
    tone: 'orange',
    status: boost.pending ? 'done' : boost.balance >= DIFFICULTY_BOOST_STAR_COST ? 'ready' : 'short',
    doneText: 'Đã đặt cho lượt sau',
    label: `Tăng khó ${boost.targetName}: lượt kế tiếp khó hơn một bậc, tốn ${DIFFICULTY_BOOST_STAR_COST} sao của ${props.playerName}`,
    onUse: props.onBoost,
  }];
};

/** Lá nhẹ hơn (free, once per player and game) and Đổi lá (the player's stars). */
const answerTiles = (props: AnswerActions): SpellTile[] => {
  const tiles: SpellTile[] = [];
  if (props.lighter) {
    tiles.push({
      action: 'lighter',
      icon: Feather,
      name: 'Lá nhẹ hơn',
      cost: 0,
      wallet: 'Miễn phí · 1 lần',
      tone: 'green',
      status: 'ready',
      label: 'Lá nhẹ hơn: đổi miễn phí, mỗi người một lần trong ván',
      onUse: props.onLighter,
    });
  }
  const { reroll } = props;
  if (reroll) {
    tiles.push(reroll.free ? {
      action: 'reroll',
      icon: Shuffle,
      name: 'Đổi lá',
      cost: 0,
      wallet: SURPRISE_TEXT.freeTile,
      tone: 'violet',
      status: reroll.used ? 'done' : 'ready',
      doneText: 'Đã đổi lượt này',
      label: `Đổi lá khác, miễn phí nhờ quà của ${reroll.playerName}`,
      onUse: props.onReroll,
    } : {
      action: 'reroll',
      icon: Shuffle,
      name: 'Đổi lá',
      cost: REROLL_STAR_COST,
      balance: reroll.balance,
      wallet: `Ví ${reroll.balance}★`,
      tone: 'violet',
      status: reroll.used ? 'done' : reroll.balance >= REROLL_STAR_COST ? 'ready' : 'short',
      doneText: 'Đã đổi lượt này',
      label: `Đổi lá khác, tốn ${REROLL_STAR_COST} sao của ${reroll.playerName}`,
      onUse: props.onReroll,
    });
  }
  return tiles;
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
            <SpellTiles tiles={idleTiles(props)} />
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
            <SpellTiles tiles={answerTiles(props)} note={reroll === null ? props.note : undefined} />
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
            <SpellTiles
              tiles={props.reroll ? [{
                action: 'reroll',
                icon: Shuffle,
                name: 'Đổi lá',
                cost: props.reroll.free ? 0 : POSITION_REROLL_STAR_COST,
                balance: props.reroll.free ? undefined : props.reroll.balance,
                wallet: props.reroll.free ? SURPRISE_TEXT.freeTile : `Ví chung ${props.reroll.balance}★`,
                tone: 'violet',
                status: props.reroll.used ? 'done' : props.reroll.free || props.reroll.balance >= POSITION_REROLL_STAR_COST ? 'ready' : 'short',
                doneText: 'Đã đổi lượt này',
                label: `Đổi lá Tư thế khác, tốn ${POSITION_REROLL_STAR_COST} sao của ví chung`,
                onUse: props.onReroll,
              }] : []}
              note="Bỏ qua không bị phạt"
            />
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
