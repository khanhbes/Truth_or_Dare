import React, { useEffect, useRef, useState } from 'react';
import { Gift, Sparkles } from 'lucide-react';
import { EventPanel } from './EventTurn';
import { BUTTON_PRIMARY, BUTTON_SECONDARY } from './tableStyles';
import { SURPRISE_TEXT, fillSurpriseText } from '../../data/surpriseCopy';

interface GiftBoxProps {
  playerName: string;
  reduceMotion: boolean;
  /** Opens the box: picks and gives the gift (utils/surprises.ts), returns how it is announced. */
  onOpen: () => string;
  onDone: () => void;
  onLater: () => void;
}

/** Hộp quà bất ngờ: before a draw, now and then, a gift for the player whose turn it is. */
export const GiftBox: React.FC<GiftBoxProps> = ({ playerName, reduceMotion, onOpen, onDone, onLater }) => {
  const [gift, setGift] = useState<string | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    titleRef.current?.focus();
  }, []);
  return (
    <EventPanel labelledBy="gift-title" reduceMotion={reduceMotion}>
      <span className={`table-panel__seal gift-box__seal${gift ? ' gift-box__seal--open' : ''}`} aria-hidden="true">
        {gift ? <Sparkles className="h-6 w-6" /> : <Gift className="h-6 w-6" />}
      </span>
      <h2 ref={titleRef} tabIndex={-1} id="gift-title" className="mt-3 font-serif-romantic text-3xl font-bold text-white focus:outline-none">
        {SURPRISE_TEXT.giftTitle}
      </h2>
      {gift ? (
        <p role="status" data-field="gift" className="mx-auto mt-2 max-w-sm text-base font-semibold text-amber-100">{gift}</p>
      ) : (
        <p className="mx-auto mt-2 max-w-sm text-sm text-neutral-200">{fillSurpriseText(SURPRISE_TEXT.giftLead, { p: playerName })}</p>
      )}
      <div className="mt-5 grid gap-2 sm:grid-cols-2">
        {gift ? (
          <button type="button" data-action="gift-take" data-main-action onClick={onDone} className={`${BUTTON_PRIMARY} sm:col-span-2`}>
            {SURPRISE_TEXT.giftTake}
          </button>
        ) : (
          <>
            <button type="button" data-action="gift-later" onClick={onLater} className={BUTTON_SECONDARY}>{SURPRISE_TEXT.giftLater}</button>
            <button type="button" data-action="gift-open" data-main-action onClick={() => setGift(onOpen())} className={BUTTON_PRIMARY}>
              <Gift className="h-5 w-5 shrink-0" aria-hidden="true" /> {SURPRISE_TEXT.giftOpen}
            </button>
          </>
        )}
      </div>
    </EventPanel>
  );
};
