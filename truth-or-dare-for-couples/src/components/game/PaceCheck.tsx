import React, { useEffect, useRef } from 'react';
import { Gauge, Heart } from 'lucide-react';
import type { GamePace } from '../../types';
import { PACE_CHECK_FOOTNOTE, PACE_CHECK_TEXT, PACE_CHECK_TITLE, PACE_OPTIONS } from '../../data/gameOptions';
import { soundEngine } from '../../utils/audio';
import { PACE_CHECK_PERCENT } from '../../utils/progression';
import { EventPanel } from './EventTurn';
import { BUTTON_PRIMARY, BUTTON_SECONDARY } from './tableStyles';

interface PaceCheckProps {
  reduceMotion: boolean;
  onChoose: (pace: GamePace) => void;
}

/** Half way through Tim Hồng, once: how the couple wants the rest of the game to go. */
export const PaceCheck: React.FC<PaceCheckProps> = ({ reduceMotion, onChoose }) => {
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
    soundEngine.play('event');
  }, []);

  return (
    <EventPanel labelledBy="pace-title" reduceMotion={reduceMotion}>
      <span className="table-panel__seal" aria-hidden="true"><Gauge className="h-6 w-6" /></span>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-sm font-semibold text-amber-200">
        <Heart className="h-4 w-4 fill-rose-400/70 text-rose-300" aria-hidden="true" /> Tim Hồng {PACE_CHECK_PERCENT}%
      </p>
      <h2 ref={titleRef} tabIndex={-1} id="pace-title" className="mt-1 font-serif-romantic text-3xl font-bold text-white focus:outline-none">
        {PACE_CHECK_TITLE}
      </h2>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-neutral-200">{PACE_CHECK_TEXT}</p>
      <div className="pace-check__options mt-5 grid gap-2 sm:grid-cols-3">
        {PACE_OPTIONS.map((option) => {
          const steady = option.value === 'steady';
          return (
            <button
              key={option.value}
              type="button"
              data-action={`pace-${option.value}`}
              data-main-action={steady ? '' : undefined}
              onClick={() => onChoose(option.value)}
              className={`${(steady ? BUTTON_PRIMARY : BUTTON_SECONDARY).replace('rounded-full', 'rounded-2xl').replace('gap-2', 'gap-0.5')} pace-check__option min-h-16 flex-col py-2`}
            >
              <span>{option.label}</span>
              <span className={`text-xs font-medium ${steady ? 'text-neutral-800' : 'text-neutral-300'}`}>{option.text}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-neutral-300">{PACE_CHECK_FOOTNOTE}</p>
    </EventPanel>
  );
};
