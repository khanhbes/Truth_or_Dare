import React from 'react';
import { Coins } from 'lucide-react';
import { BET_CHOICES } from '../../utils/surprises';
import { SURPRISE_TEXT, fillSurpriseText } from '../../data/surpriseCopy';

interface StarBetProps {
  bettorName: string;
  playerName: string;
  /** The bettor's own wallet. */
  balance: number;
  /** Stars on the bet once placed; null before. */
  placed: number | null;
  onBet: (stars: number) => void;
}

/**
 * Đặt cược, over the foot of the card (GameTable, .table-bet): before a timed Dare starts, the
 * partner may bet 1–3★ of their own that it gets done in time. Not choosing is not betting.
 */
export const StarBet: React.FC<StarBetProps> = ({ bettorName, playerName, balance, placed, onBet }) => (
  <div className="star-bet" role="group" aria-label={fillSurpriseText(SURPRISE_TEXT.betLead, { p: playerName, q: bettorName })}>
    <Coins className="h-4 w-4 shrink-0 text-amber-200" aria-hidden="true" />
    {placed !== null ? (
      <span data-field="bet" className="star-bet__placed">{fillSurpriseText(SURPRISE_TEXT.betPlaced, { q: bettorName, n: placed })}</span>
    ) : (
      <>
        <span className="star-bet__lead">{fillSurpriseText(SURPRISE_TEXT.betLead, { p: playerName, q: bettorName })}</span>
        {BET_CHOICES.map((stars) => (
          <button
            key={stars}
            type="button"
            data-action={`bet-${stars}`}
            disabled={balance < stars}
            onClick={() => onBet(stars)}
            className="star-bet__choice"
          >
            {stars}★
          </button>
        ))}
      </>
    )}
  </div>
);
