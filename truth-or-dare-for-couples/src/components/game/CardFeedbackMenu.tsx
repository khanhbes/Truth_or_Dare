import React, { useEffect, useId, useRef, useState } from 'react';
import { AlertTriangle, MoreHorizontal, ThumbsDown } from 'lucide-react';
import { CARD_FEEDBACK_TEXT, type CardFeedbackKind } from '../../utils/cardFeedback';
import { FOCUS_RING } from './tableStyles';

const KIND_ICON = { not_for_us: ThumbsDown, broken: AlertTriangle } as const;
const KINDS: readonly CardFeedbackKind[] = ['not_for_us', 'broken'];

interface CardFeedbackMenuProps {
  /** What the couple said about this card before, if anything. */
  value: CardFeedbackKind | null;
  /** Pressing the marked choice again takes it back (cardFeedback.toggleCardFeedback). */
  onChoose: (kind: CardFeedbackKind) => void;
}

/** "⋯" on an open card: "Không hợp với tụi mình" or "Lá này có lỗi". */
export const CardFeedbackMenu: React.FC<CardFeedbackMenuProps> = ({ value, onChoose }) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const firstRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    firstRef.current?.focus();
    const closeOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };
  const MarkIcon = value ? KIND_ICON[value] : MoreHorizontal;

  return (
    <div
      ref={rootRef}
      className="relative"
      onKeyDown={(event) => {
        if (!open || event.key !== 'Escape') return;
        // Escape closes this list, not the dialog or the game around it.
        event.stopPropagation();
        close();
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        data-action="card-feedback"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={value ? `Góp ý về lá này (${CARD_FEEDBACK_TEXT[value].done.toLowerCase()})` : 'Góp ý về lá này'}
        onClick={() => setOpen((current) => !current)}
        // Taller than its line: the negative margins keep the line as it was.
        className={`-my-2 grid h-9 w-9 shrink-0 place-items-center rounded-full transition-colors hover:bg-white/10 ${FOCUS_RING}`}
      >
        <MarkIcon className={`h-5 w-5 ${value ? 'text-amber-300' : 'text-neutral-300'}`} aria-hidden="true" />
      </button>
      {open && (
        <div
          id={menuId}
          role="group"
          aria-label="Góp ý về lá này"
          className="absolute right-0 top-full z-20 mt-3 flex w-60 max-w-[calc(100cqw-2rem)] flex-col gap-1 rounded-2xl border border-white/15 bg-[#1b1116] p-1.5 text-left shadow-[0_18px_40px_rgba(0,0,0,0.55)]"
        >
          {KINDS.map((kind, index) => {
            const Icon = KIND_ICON[kind];
            const pressed = value === kind;
            return (
              <button
                key={kind}
                ref={index === 0 ? firstRef : undefined}
                type="button"
                data-action={`feedback-${kind}`}
                aria-pressed={pressed}
                onClick={() => {
                  onChoose(kind);
                  close();
                }}
                className={`flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-left text-sm transition-colors ${FOCUS_RING} ${pressed ? 'bg-amber-300/15 text-amber-100' : 'text-neutral-100 hover:bg-white/[0.07]'}`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${pressed ? 'text-amber-300' : 'text-neutral-300'}`} aria-hidden="true" />
                <span className="min-w-0 flex-1">{pressed ? `${CARD_FEEDBACK_TEXT[kind].done} · bấm để bỏ` : CARD_FEEDBACK_TEXT[kind].label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
