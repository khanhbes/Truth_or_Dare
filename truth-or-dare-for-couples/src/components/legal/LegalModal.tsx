import React, { useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';
import { PRIVACY_POLICY, TERMS_OF_USE, type LegalDocument } from '../../data/legalText';
import { dialogPanelMotion } from '../../utils/motionTokens';
import { useDialogFocus } from '../useDialogFocus';
import { LegalDocumentView } from './LegalDocumentView';

interface LegalModalProps {
  initial: LegalDocument['id'];
  onClose: () => void;
}

/** Privacy policy and terms over whatever is open, so a running game is never left. */
export const LegalModal: React.FC<LegalModalProps> = ({ initial, onClose }) => {
  const [shown, setShown] = useState<LegalDocument['id']>(initial);
  const closeRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const panelRef = useDialogFocus<HTMLDivElement>({ onEscape: onClose, initialFocusRef: closeRef });
  const shouldReduceMotion = useReducedMotion();
  const titleId = useId();
  const document = shown === 'privacy' ? PRIVACY_POLICY : TERMS_OF_USE;
  const other = shown === 'privacy' ? TERMS_OF_USE : PRIVACY_POLICY;

  const switchTo = (id: LegalDocument['id']) => {
    setShown(id);
    scrollRef.current?.scrollTo({ top: 0 });
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[140] grid place-items-center bg-black/75 p-4 backdrop-blur-sm"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <motion.div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        {...dialogPanelMotion(Boolean(shouldReduceMotion))}
        className="relative flex max-h-[calc(100svh-2rem)] w-full max-w-lg flex-col rounded-3xl border border-rose-500/25 bg-[#160b13] text-white shadow-2xl"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full border border-white/10 bg-white/5 text-neutral-300 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
        <div ref={scrollRef} className="overflow-y-auto overscroll-contain px-5 pb-4 pt-5 sm:px-7 sm:pt-6">
          <div className="pr-10">
            <LegalDocumentView key={document.id} document={document} titleLevel="h2" titleId={titleId} />
          </div>
        </div>
        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-white/10 px-5 py-3 sm:px-7">
          <button
            type="button"
            onClick={() => switchTo(other.id)}
            className="min-h-11 rounded-full px-2 text-sm font-semibold text-rose-200 underline-offset-4 hover:underline"
          >
            Xem {other.title.toLowerCase()}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-full bg-gold-gradient px-6 text-sm font-bold text-neutral-950"
          >
            Đã hiểu
          </button>
        </footer>
      </motion.div>
    </div>,
    globalThis.document.body,
  );
};
