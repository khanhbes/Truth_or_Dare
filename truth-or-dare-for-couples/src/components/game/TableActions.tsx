import React from 'react';
import { CheckCircle2, Eye, FastForward, Feather, Layers, Layers2, Shuffle, Sparkles, Timer as TimerIcon, TrendingUp, XCircle } from 'lucide-react';
import { SpellTiles, type SpellTile } from './SpellTiles';
import {
  DIFFICULTY_BOOST_STAR_COST,
  POSITION_FAMILY_STAR_COST,
  POSITION_PAIR_STAR_COST,
  POSITION_REROLL_STAR_COST,
  REROLL_STAR_COST,
} from '../../utils/rewards';
import { BUTTON_PRIMARY, BUTTON_PRIMARY_LUXURY, BUTTON_QUIET, BUTTON_SECONDARY, formatSeconds } from './tableStyles';
import { useHoldToConfirm } from './useHoldToConfirm';
import { SURPRISE_TEXT } from '../../data/surpriseCopy';

interface IdleActions {
  state: 'idle';
  deck: 'standard' | 'position';
  playerName: string;
  /** Extra difficulty for the partner's next turn, from the player's stars; null hides the option. */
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

/** Tăng khó before a draw, or the two paid draws of the Position deck. */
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
    <button
      type="button"
      data-action="complete"
      data-main-action
      data-holding={holding || undefined}
      aria-label="Giữ để khép lại ván chơi"
      className={`${BUTTON_PRIMARY_LUXURY} table-actions__hold`}
      {...holdProps}
    >
      {holding ? 'Giữ thêm chút…' : 'Giữ để khép lại ván'}
    </button>
  );
};

/**
 * Buttons under the card. Always the same place and height, so nothing jumps.
 * Each state has its own key: a reused button would keep the focus while its
 * meaning changes, and a second Space after opening a card would skip it.
 */
export const TableActions: React.FC<TableActionsProps> = (props) => {
  switch (props.state) {
    case 'idle': {
      const luxury = props.deck === 'position';
      return (
        <div key="idle" className="table-actions">
          <div className="table-actions__main">
            <button type="button" data-action="draw" data-main-action onClick={props.onDraw} className={luxury ? BUTTON_PRIMARY_LUXURY : BUTTON_PRIMARY}>
              <Sparkles className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="truncate">{props.playerName} {luxury ? 'rút lá Tư thế' : 'rút bài'}</span>
            </button>
          </div>
          <div className="table-actions__more">
            <SpellTiles tiles={idleTiles(props)} />
          </div>
        </div>
      );
    }
    case 'moving':
      return (
        <div key="moving" className="table-actions">
          <div className="table-actions__main">
            <p role="status" className="font-serif-romantic text-base italic text-amber-100">{props.text}</p>
          </div>
          <div className="table-actions__more">
            <button type="button" data-action="fast-forward" data-main-action onClick={props.onSkip} className={BUTTON_QUIET}>
              <FastForward className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> Mở nhanh
            </button>
          </div>
        </div>
      );
    case 'choose':
      return (
        <div key="choose" className="table-actions">
          <div className="table-actions__main">
            <button type="button" onClick={props.onBack} className={`${BUTTON_SECONDARY} max-w-48`}>Quay lại</button>
          </div>
          <div className="table-actions__more" />
        </div>
      );
    case 'hidden':
      return (
        <div key="hidden" className="table-actions">
          <div className="table-actions__main">
            <button type="button" data-action="reveal" data-main-action onClick={props.onReveal} className={props.luxury ? BUTTON_PRIMARY_LUXURY : BUTTON_PRIMARY}>
              <Eye className="h-5 w-5 shrink-0" aria-hidden="true" /> Xem nội dung
            </button>
          </div>
          <div className="table-actions__more" />
        </div>
      );
    case 'answer': {
      const { reroll } = props;
      const mustStart = props.startSeconds !== null;
      return (
        <div key="answer" className="table-actions">
          <div className="table-actions__main">
            <button type="button" data-action="skip" onClick={props.onSkip} className={BUTTON_SECONDARY}>
              <XCircle className="h-4 w-4 shrink-0 text-neutral-300 max-sm:hidden" aria-hidden="true" />
              <span>{props.skipLabel}</span>
            </button>
            {mustStart ? (
              <button type="button" data-action="start-timer" data-main-action onClick={props.onStart} className={BUTTON_PRIMARY}>
                <TimerIcon className="h-5 w-5 shrink-0" aria-hidden="true" /> Bắt đầu · {formatSeconds(props.startSeconds ?? 0)}
              </button>
            ) : (
              <button type="button" data-action="complete" data-main-action onClick={props.onComplete} className={BUTTON_PRIMARY}>
                <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{props.completeLabel}</span>
              </button>
            )}
          </div>
          <div className="table-actions__more">
            <SpellTiles tiles={answerTiles(props)} note={reroll === null ? props.note : undefined} />
          </div>
        </div>
      );
    }
    case 'position':
      return (
        <div key="position" className="table-actions">
          <div className="table-actions__main">
            <button type="button" data-action="skip" onClick={props.onSkip} className={BUTTON_SECONDARY}>
              <XCircle className="h-4 w-4 shrink-0 text-neutral-300" aria-hidden="true" /> Bỏ qua
            </button>
            <button type="button" data-action="complete" data-main-action onClick={props.onComplete} className={BUTTON_PRIMARY_LUXURY}>
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{props.completeLabel}</span>
            </button>
          </div>
          <div className="table-actions__more">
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
          </div>
        </div>
      );
    case 'final':
      return (
        <div key="final" className="table-actions">
          <div className="table-actions__main">
            <FinishButton onFinish={props.onFinish} />
          </div>
          <div className="table-actions__more">
            <span className="text-xs text-neutral-200">Lá cuối chỉ là gợi ý, không bắt buộc.</span>
          </div>
        </div>
      );
    default:
      return <div className="table-actions" aria-hidden="true" />;
  }
};
