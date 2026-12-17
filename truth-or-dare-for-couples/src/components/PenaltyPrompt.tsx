import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, Dices, Feather, Shirt, ShieldCheck, SkipForward, ThumbsDown, X } from 'lucide-react';
import { CardType } from '../types';
import { CARD_FEEDBACK_TEXT } from '../utils/cardFeedback';
import { dialogPanelMotion } from '../utils/motionTokens';
import { useDialogFocus } from './useDialogFocus';
import { PENALTY_OFF_TEXT, RIGHT_TO_REFUSE_TEXT, penaltyNoGarmentText, penaltyQuestionText } from '../data/tableCopy';
import { SURPRISE_TEXT } from '../data/surpriseCopy';

interface PenaltyPromptProps {
  playerName: string;
  playerAvatar: string;
  cardType: CardType;
  penaltyEnabled: boolean;
  canRemoveGarment: boolean;
  /** Shown instead of the garment option when the clothing penalty is temporarily locked. */
  lockedReason?: string;
  /** The player still has the free swap for an easier card. */
  canChooseLighter: boolean;
  /** The card is marked "Không hợp với tụi mình" (cardFeedback.ts). */
  notForUs?: boolean;
  /** Omitted, the choice is not offered. */
  onToggleNotForUs?: () => void;
  onReturn: () => void;
  onChooseGarment: () => void;
  onChooseLighter: () => void;
  onContinueWithoutPenalty: () => void;
  /**
   * Quà & bất ngờ: "Quay phạt nhẹ" picks a small playful forfeit and returns its words; the turn
   * ends with `onForfeitDone`, which also pays a forfeit that costs stars. Once spun, the prompt
   * cannot go back to the card. Omitted, the choice is not offered.
   */
  onSpinForfeit?: () => string;
  onForfeitDone?: () => void;
}

// Saying no must be as easy as saying yes: all options share one style and size.
const OPTION_BUTTON = 'flex min-h-[5.75rem] w-full flex-col items-center gap-1 rounded-2xl border border-white/15 bg-white/[0.05] px-3 py-3 text-center transition-colors hover:border-amber-200/60 hover:bg-amber-200/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300';

export const PenaltyPrompt: React.FC<PenaltyPromptProps> = ({
  playerName,
  playerAvatar,
  cardType,
  penaltyEnabled,
  canRemoveGarment,
  lockedReason,
  canChooseLighter,
  notForUs = false,
  onToggleNotForUs,
  onReturn,
  onChooseGarment,
  onChooseLighter,
  onContinueWithoutPenalty,
  onSpinForfeit,
  onForfeitDone,
}) => {
  const firstOptionRef = useRef<HTMLButtonElement>(null);
  const forfeitDoneRef = useRef<HTMLButtonElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const [forfeit, setForfeit] = useState<string | null>(null);
  // Once the forfeit is spun, it is the answer: no going back to the card or spinning again.
  const forfeitSpun = forfeit !== null;
  const back = () => { if (!forfeitSpun) onReturn(); };
  const dialogRef = useDialogFocus<HTMLDivElement>({ onEscape: back, initialFocusRef: firstOptionRef });
  useEffect(() => {
    if (forfeitSpun) forfeitDoneRef.current?.focus();
  }, [forfeitSpun]);

  const canChooseGarment = penaltyEnabled && canRemoveGarment && !lockedReason;
  const canSpinForfeit = Boolean(onSpinForfeit && onForfeitDone);
  const optionCount = 1 + (canChooseGarment ? 1 : 0) + (canChooseLighter ? 1 : 0) + (canSpinForfeit ? 1 : 0);
  const reason = penaltyQuestionText(cardType, playerName);
  const note = !penaltyEnabled
    ? PENALTY_OFF_TEXT
    : lockedReason
      ? lockedReason
      : !canRemoveGarment
        ? penaltyNoGarmentText(playerName)
        : null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: shouldReduceMotion ? 0.08 : 0.2 }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="penalty-title"
      aria-describedby="penalty-description"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) back();
      }}
    >
      <motion.div
        ref={dialogRef}
        tabIndex={-1}
        {...dialogPanelMotion(Boolean(shouldReduceMotion))}
        className={`relative max-h-[calc(100svh-2rem)] w-full overflow-y-auto rounded-3xl border border-rose-400/40 bg-[#160e12]/98 p-5 text-center text-white shadow-[0_26px_80px_rgba(0,0,0,0.75)] sm:p-6 ${canChooseGarment && canChooseLighter ? 'max-w-lg' : 'max-w-md'}`}
      >
        {!forfeitSpun && <button
          type="button"
          onClick={() => onReturn()}
          aria-label="Quay lại lá bài"
          className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full text-neutral-400 transition hover:bg-white/[0.05] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>}

        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-rose-400/45 bg-rose-500/10 text-2xl shadow-[0_0_24px_rgba(255,107,157,0.16)]" aria-hidden="true">
          {playerAvatar}
        </div>
        <h2 id="penalty-title" className="mt-3 font-serif-romantic text-2xl font-bold text-amber-200">
          Bỏ qua lượt này?
        </h2>
        <p id="penalty-description" className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-neutral-200">
          {reason}
        </p>

        {forfeit !== null ? (
          <div className="mt-5 rounded-2xl border border-amber-200/40 bg-amber-200/10 px-4 py-4">
            <p role="status" data-field="forfeit" className="text-base font-semibold text-amber-50">{forfeit}</p>
            <button
              ref={forfeitDoneRef}
              type="button"
              data-action="forfeit-done"
              onClick={() => onForfeitDone?.()}
              className={`${OPTION_BUTTON} mt-3 min-h-[3rem]`}
            >
              <span className="text-sm font-bold">{SURPRISE_TEXT.forfeitDone}</span>
            </button>
          </div>
        ) : (
        <div className={`mt-5 grid gap-2.5 ${optionCount === 4 ? 'grid-cols-2' : optionCount === 3 ? 'grid-cols-2 sm:grid-cols-3' : optionCount === 2 ? 'grid-cols-2' : ''}`}>
          <button
            ref={firstOptionRef}
            type="button"
            data-action="penalty-none"
            onClick={() => onContinueWithoutPenalty()}
            className={OPTION_BUTTON}
          >
            <SkipForward className="h-5 w-5 text-amber-200" aria-hidden="true" />
            <span className="text-sm font-bold">Không phạt</span>
            <span className="text-xs text-neutral-300">Bỏ qua lá này, chuyển lượt</span>
          </button>
          {canChooseGarment && (
            <button
              type="button"
              data-action="penalty-garment"
              onClick={() => onChooseGarment()}
              className={OPTION_BUTTON}
            >
              <Shirt className="h-5 w-5 text-rose-200" aria-hidden="true" />
              <span className="text-sm font-bold">Bỏ một món đồ</span>
              <span className="text-xs text-neutral-300">Chọn món rồi chuyển lượt</span>
            </button>
          )}
          {canChooseLighter && (
            <button
              type="button"
              data-action="penalty-lighter"
              onClick={() => onChooseLighter()}
              className={`${OPTION_BUTTON} ${canChooseGarment && optionCount === 3 ? 'max-sm:col-span-2' : ''}`}
            >
              <Feather className="h-5 w-5 text-emerald-200" aria-hidden="true" />
              <span className="text-sm font-bold">Lá nhẹ hơn</span>
              <span className="text-xs text-neutral-300">Đổi miễn phí, 1 lần mỗi ván</span>
            </button>
          )}
          {canSpinForfeit && (
            <button
              type="button"
              data-action="penalty-forfeit"
              onClick={() => setForfeit(onSpinForfeit?.() ?? null)}
              className={`${OPTION_BUTTON} ${optionCount === 3 ? 'max-sm:col-span-2' : ''}`}
            >
              <Dices className="h-5 w-5 text-violet-200" aria-hidden="true" />
              <span className="text-sm font-bold">{SURPRISE_TEXT.forfeitButton}</span>
              <span className="text-xs text-neutral-300">{SURPRISE_TEXT.forfeitHint}</span>
            </button>
          )}
        </div>
        )}

        {note && <p className="mt-3 text-xs leading-relaxed text-neutral-300">{note}</p>}

        {/* Skipping is often when a couple sees a card is not for them. */}
        {onToggleNotForUs && (
          <div className="mt-3 flex flex-col items-center gap-1">
            <button
              type="button"
              data-action="penalty-not-for-us"
              aria-pressed={notForUs}
              onClick={() => onToggleNotForUs()}
              className={`flex min-h-10 items-center justify-center gap-2 rounded-full border px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${notForUs ? 'border-amber-300/50 bg-amber-300/15 text-amber-100' : 'border-white/15 bg-white/[0.03] text-neutral-200 hover:border-white/35'}`}
            >
              <ThumbsDown className={`h-4 w-4 ${notForUs ? 'text-amber-300' : 'text-neutral-300'}`} aria-hidden="true" />
              {notForUs ? CARD_FEEDBACK_TEXT.not_for_us.done : CARD_FEEDBACK_TEXT.not_for_us.label}
            </button>
            {notForUs && <p className="text-xs text-neutral-300">{CARD_FEEDBACK_TEXT.not_for_us.notice}</p>}
          </div>
        )}

        <p className="mt-4 flex items-center justify-center gap-2 text-xs leading-relaxed text-emerald-200/90">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          {RIGHT_TO_REFUSE_TEXT}
        </p>

        {!forfeitSpun && <button
          type="button"
          onClick={() => onReturn()}
          className="mx-auto mt-2 flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-sm text-neutral-300 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Quay lại lá bài
        </button>}
      </motion.div>
    </motion.div>
  );
};
