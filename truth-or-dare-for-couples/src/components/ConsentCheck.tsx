import React, { forwardRef, useId } from 'react';
import { ShieldCheck } from 'lucide-react';
import { CONSENT_TEXT, CONSENT_TITLE } from '../data/gameOptions';

interface ConsentCheckProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Pressed start without it: the box lights up. */
  attention?: boolean;
  compact?: boolean;
}

/** The 18+ and consent tick for playing again without Setup. Asked before every game. */
export const ConsentCheck = forwardRef<HTMLInputElement, ConsentCheckProps>(({ checked, onChange, attention = false, compact = false }, ref) => {
  const textId = useId();
  return (
    <label
      data-action="replay-consent"
      className={`flex cursor-pointer items-start gap-3 rounded-2xl border text-left transition-colors ${compact ? 'p-3' : 'p-3.5'} ${
        attention
          ? 'setup-attention border-rose-400/80 bg-rose-500/[0.1]'
          : 'border-rose-400/35 bg-rose-500/[0.05] hover:border-rose-400/55'
      }`}
    >
      <input
        ref={ref}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        aria-describedby={textId}
        className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-rose-500"
      />
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 text-sm font-semibold text-white">
          <ShieldCheck className="h-4 w-4 text-emerald-300" aria-hidden="true" />
          {CONSENT_TITLE}
        </span>
        <span id={textId} className={`mt-1 block text-pretty leading-relaxed text-neutral-200 ${compact ? 'text-xs' : 'text-[0.8125rem]'}`}>
          {CONSENT_TEXT}
        </span>
      </span>
    </label>
  );
});
ConsentCheck.displayName = 'ConsentCheck';
