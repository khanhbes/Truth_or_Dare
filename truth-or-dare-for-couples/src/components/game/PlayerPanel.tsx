import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Star } from 'lucide-react';
import type { OutfitState, Player, PlayerRewardState } from '../../types';
import { getOutfitStage, getPresentGarmentSlots } from '../../utils/wardrobe';
import { KEEP_UNDERWEAR_TITLE } from '../../data/gameOptions';
import { EASE_OUT } from '../../utils/motionTokens';
import { OutfitFigure } from '../OutfitFigure';

interface PlayerPanelProps {
  player: Player;
  outfitState: OutfitState;
  rewardState: PlayerRewardState;
  hasPendingDifficultyBoost: boolean;
  active: boolean;
  mobile?: boolean;
  /** 0–1 warmth of the moment, shown as blush, smile and hearts. */
  mood?: number;
  /** A garment of this player is coming off right now. */
  spotlit?: boolean;
}

const OUTFIT_STAGE_COPY = {
  dressed: 'Đang mặc đồ',
  underwear_only: 'Chỉ còn đồ lót',
  empty: 'Hết đồ đã chọn',
} as const;

type StarGain = { id: number; amount: number } | null;

/** The wallet's last change, for 1.5 seconds. */
const useStarGain = (value: number): StarGain => {
  const previous = useRef(value);
  const [gain, setGain] = useState<StarGain>(null);
  useEffect(() => {
    const amount = value - previous.current;
    previous.current = value;
    if (amount === 0) return undefined;
    const id = Date.now();
    setGain({ id, amount });
    const timeout = window.setTimeout(() => setGain((current) => (current?.id === id ? null : current)), 1500);
    return () => window.clearTimeout(timeout);
  }, [value]);
  return gain;
};

/**
 * "Ví sao", and for a moment "+2★" when stars arrive or "−8★" when they are spent, in the same
 * place: the change never needs room the panel does not have. Beside the number it was cut off on
 * 390px phones and in narrow panels; rising, it covered the words above it.
 */
const WalletCaption: React.FC<{ gain: StarGain }> = ({ gain }) => {
  const reduceMotion = useReducedMotion();
  return (
    <span className="player-panel__wallet-caption" data-gain={gain ? '' : undefined}>
      <span className="player-panel__wallet-word">Ví sao</span>
      <AnimatePresence>
        {gain && (
          <motion.span
            key={gain.id}
            aria-hidden="true"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'translateY(3px)' }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, transform: 'translateY(0px)' }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: EASE_OUT }}
            className={`player-panel__wallet-gain ${gain.amount > 0 ? 'text-amber-200' : 'text-rose-300'}`}
          >
            {gain.amount > 0 ? `+${gain.amount}` : `−${-gain.amount}`}★
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
};

/** The balance pops when stars arrive. */
const StarBalance: React.FC<{ value: number; gain: StarGain }> = ({ value, gain }) => {
  const reduceMotion = useReducedMotion();
  return (
    <motion.span
      // A new element for each gain: only then does the pop play.
      key={gain?.id ?? 'still'}
      initial={reduceMotion || !gain || gain.amount < 0 ? false : { transform: 'scale(1.28)' }}
      animate={{ transform: 'scale(1)' }}
      transition={{ duration: 0.4, ease: EASE_OUT }}
      className="inline-flex items-center gap-1"
    >
      <Star className="h-3.5 w-3.5 fill-amber-300/25" aria-hidden="true" />{value}
    </motion.span>
  );
};

/** One player's figure, name and wallet beside the card. */
export const PlayerPanel: React.FC<PlayerPanelProps> = React.memo(({
  player,
  outfitState,
  rewardState,
  hasPendingDifficultyBoost,
  active,
  mobile = false,
  mood = 0,
  spotlit = false,
}) => {
  const stage = getOutfitStage(outfitState);
  const count = getPresentGarmentSlots(outfitState).length;
  // Underwear the couple chose to keep on stays on: "Giữ đồ lót", not "Hết đồ".
  const keptOn = stage === 'empty' && Boolean(outfitState.keptGarments?.length);
  const stageCopy = keptOn ? KEEP_UNDERWEAR_TITLE : OUTFIT_STAGE_COPY[stage];
  const stageTone = keptOn || stage === 'underwear_only' ? 'text-amber-200' : stage === 'empty' ? 'text-neutral-300' : 'text-rose-200';
  const gain = useStarGain(rewardState.starBalance);

  return (
    <aside
      className={`player-panel ${mobile ? 'player-panel--mobile' : 'player-panel--side'} ${spotlit ? 'is-spotlit' : ''}`}
      data-active={active || undefined}
      aria-label={`${player.name}: ${stageCopy}, còn ${count} món, ví ${rewardState.starBalance} sao, hoàn thành ${player.completedCount} lá${active ? ', đang tới lượt' : ''}${hasPendingDifficultyBoost ? ', đang bị tăng khó' : ''}`}
    >
      {hasPendingDifficultyBoost && <span className="player-panel__boost">Tăng khó</span>}
      <OutfitFigure
        outfit={outfitState.initial}
        state={outfitState}
        active={active}
        mood={mood}
        compact
        ariaLabel={`Hình trang phục hiện tại của ${player.name}`}
      />
      <div className="player-panel__info">
        <div className="player-panel__name">
          <span className="player-panel__avatar" aria-hidden="true">{player.avatar}</span>
          <span className="truncate">{player.name}</span>
        </div>
        <div className={`player-panel__stage ${stageTone}`}>
          {stageCopy}
          {count > 0 && <>{' '}<span className="player-panel__count">{count} món</span></>}
        </div>
        {mobile ? (
          <div className="player-panel__wallet"><WalletCaption gain={gain} /> <StarBalance value={rewardState.starBalance} gain={gain} /></div>
        ) : (
          <dl className="player-panel__stats">
            <div>
              <dt><WalletCaption gain={gain} /></dt>
              <dd className="text-amber-200"><StarBalance value={rewardState.starBalance} gain={gain} /></dd>
            </div>
            <div>
              <dt>Hoàn thành</dt>
              <dd>{player.completedCount} lá</dd>
            </div>
          </dl>
        )}
      </div>
    </aside>
  );
});
PlayerPanel.displayName = 'PlayerPanel';
