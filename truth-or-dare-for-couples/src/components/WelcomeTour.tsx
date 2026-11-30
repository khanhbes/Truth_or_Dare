import React, { useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowRight, Heart, X } from 'lucide-react';
import { WELCOME_SLIDES, WELCOME_TEXT, markWelcomeSeen, type WelcomeSlide } from '../data/welcomeGuide';
import { splitEmphasis } from '../data/rulesGuide';
import { DURATION, EASE_OUT, dialogPanelMotion } from '../utils/motionTokens';
import { DEFAULT_OUTFITS } from '../utils/wardrobe';
import { fireHeartConfetti } from '../utils/confetti';
import { soundEngine } from '../utils/audio';
import { OutfitFigure } from './OutfitFigure';
import { useDialogFocus } from './useDialogFocus';
import { BUTTON_PRIMARY, FOCUS_RING } from './game/tableStyles';

const ACCENTS: Record<WelcomeSlide['accent'], { glow: string; ring: string; title: string; strong: string }> = {
  rose: { glow: 'rgba(255,107,157,.30)', ring: 'border-rose-300/35', title: 'text-rose-100', strong: 'text-rose-200' },
  amber: { glow: 'rgba(212,175,55,.28)', ring: 'border-amber-300/35', title: 'text-amber-100', strong: 'text-amber-200' },
  wine: { glow: 'rgba(190,40,70,.34)', ring: 'border-rose-400/35', title: 'text-rose-100', strong: 'text-rose-200' },
  pearl: { glow: 'rgba(255,240,230,.20)', ring: 'border-white/25', title: 'text-white', strong: 'text-amber-100' },
};

/** A swipe longer than this turns the card; shorter ones are taps or slips. */
const SWIPE_PX = 60;

const Emphasis: React.FC<{ text: string; strongClass: string }> = ({ text, strongClass }) => (
  <>
    {splitEmphasis(text).map((part, index) =>
      part.strong ? <strong key={index} className={`font-semibold ${strongClass}`}>{part.text}</strong> : <React.Fragment key={index}>{part.text}</React.Fragment>,
    )}
  </>
);

/**
 * The first time a couple opens the game: four short cards with the two of them on each,
 * blushing a little more from card to card. Any way out (Chơi thôi, Bỏ qua, Esc, Back, a tap
 * beside the panel) remembers it, so it never comes back by itself.
 */
export const WelcomeTour: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const reduceMotion = Boolean(useReducedMotion());
  const [[index, direction], setPage] = useState<[number, number]>([0, 0]);
  const nextRef = useRef<HTMLButtonElement>(null);
  const closing = useRef(false);
  const titleId = useId();
  const textId = useId();
  const slide = WELCOME_SLIDES[index];
  const last = index === WELCOME_SLIDES.length - 1;
  const accent = ACCENTS[slide.accent];

  const close = (celebrate = false) => {
    if (closing.current) return;
    closing.current = true;
    markWelcomeSeen();
    if (celebrate) {
      soundEngine.play('match');
      if (!reduceMotion) fireHeartConfetti();
    }
    onClose();
  };
  const go = (to: number) => {
    if (to < 0 || to >= WELCOME_SLIDES.length || to === index) return;
    setPage([to, to > index ? 1 : -1]);
  };
  const panelRef = useDialogFocus<HTMLDivElement>({ onEscape: () => close(), initialFocusRef: nextRef });

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowRight') { event.preventDefault(); go(index + 1); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); go(index - 1); }
  };

  // A whole `transform` string, so the words slide on the compositor (see motionTokens).
  const slideMotion = reduceMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: DURATION.fast } }
    : {
        initial: { opacity: 0, transform: `translateX(${direction >= 0 ? 48 : -48}px)` },
        animate: { opacity: 1, transform: 'translateX(0px)' },
        transition: { duration: DURATION.base, ease: EASE_OUT },
      };

  return createPortal(
    <div
      className="welcome-tour fixed inset-0 z-[120] grid place-items-center overflow-y-auto bg-black/75 p-3 backdrop-blur-sm sm:p-5"
      onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}
    >
      <motion.div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={textId}
        aria-roledescription={WELCOME_TEXT.label}
        onKeyDown={onKeyDown}
        {...dialogPanelMotion(reduceMotion)}
        className={`welcome-tour__panel relative w-full max-w-md overflow-hidden rounded-[1.75rem] border bg-[#170e13] text-white shadow-[0_24px_80px_rgba(0,0,0,.6)] transition-colors duration-500 ${accent.ring}`}
        style={{ '--welcome-glow': accent.glow } as React.CSSProperties}
      >
        <button
          type="button"
          data-action="welcome-skip"
          onClick={() => close()}
          className={`absolute right-3 top-3 z-10 flex min-h-10 items-center gap-1 rounded-full px-3 text-sm font-semibold text-neutral-200 transition-colors hover:text-white ${FOCUS_RING}`}
        >
          {WELCOME_TEXT.skip} <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <motion.div
          onPanEnd={(_, info) => {
            if (info.offset.x < -SWIPE_PX) go(index + 1);
            else if (info.offset.x > SWIPE_PX) go(index - 1);
          }}
          className="touch-pan-y select-none px-6 pb-2 pt-6 text-center sm:px-8"
        >
          {/* The two stay on stage from card to card; only their blush and the hearts change. */}
          <div className={`welcome-tour__stage ${index === 0 ? 'welcome-tour__stage--hello' : ''}`} aria-hidden="true">
            <span key={index} className="welcome-tour__emoji">{slide.emoji}</span>
            <div className="welcome-tour__figure welcome-tour__figure--left">
              <OutfitFigure outfit={DEFAULT_OUTFITS[0]} mood={slide.mood} compact />
            </div>
            <div className="welcome-tour__figure welcome-tour__figure--right">
              <OutfitFigure outfit={DEFAULT_OUTFITS[1]} mood={slide.mood} compact />
            </div>
            {Array.from({ length: Math.round(slide.mood * 6) }, (_, heart) => (
              <Heart key={heart} className="welcome-tour__heart" style={{ '--heart': heart } as React.CSSProperties} />
            ))}
          </div>
          {/* Only an entrance: waiting for the old words to leave made a turn feel slow. */}
          <motion.div key={index} {...slideMotion} className="welcome-tour__slide">
            <h2 id={titleId} className={`mt-3 font-serif-romantic text-2xl font-bold sm:text-3xl ${accent.title}`}>{slide.title}</h2>
            <p id={textId} className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-neutral-100" aria-live="polite">
              <Emphasis text={slide.text} strongClass={accent.strong} />
            </p>
          </motion.div>
        </motion.div>

        <div className="flex items-center justify-center gap-2 pt-2" role="group" aria-label={WELCOME_TEXT.label}>
          {WELCOME_SLIDES.map((item, dot) => (
            <button
              key={item.title}
              type="button"
              aria-label={WELCOME_TEXT.position(dot, WELCOME_SLIDES.length)}
              aria-current={dot === index ? 'step' : undefined}
              onClick={() => go(dot)}
              className={`grid h-7 w-7 place-items-center rounded-full ${FOCUS_RING}`}
            >
              <span className={`block h-2 rounded-full transition-all duration-300 ${dot === index ? 'w-6 bg-amber-200' : 'w-2 bg-white/30'}`} />
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 px-6 pb-6 pt-3 sm:px-8">
          {index > 0 && (
            <button
              type="button"
              data-action="welcome-back"
              aria-label={WELCOME_TEXT.back}
              onClick={() => go(index - 1)}
              className={`grid h-12 w-12 shrink-0 place-items-center rounded-full border border-white/15 text-neutral-100 transition-colors hover:border-white/35 ${FOCUS_RING}`}
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
          <button
            ref={nextRef}
            type="button"
            data-action={last ? 'welcome-start' : 'welcome-next'}
            onClick={() => (last ? close(true) : go(index + 1))}
            className={BUTTON_PRIMARY}
          >
            {last
              ? <>{WELCOME_TEXT.start} <Heart className="h-4 w-4 fill-rose-500 text-rose-600" aria-hidden="true" /></>
              : <>{WELCOME_TEXT.next} <ArrowRight className="h-4 w-4" aria-hidden="true" /></>}
          </button>
        </div>
      </motion.div>
    </div>,
    document.body,
  );
};
