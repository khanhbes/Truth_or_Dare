import React, { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import type { LegalDocument } from '../../data/legalText';
import { LegalModal } from './LegalModal';

/** "Quyền riêng tư · Điều khoản", each opening the text in a dialog. */
export const LegalLinks: React.FC<{ className?: string }> = ({ className = '' }) => {
  const [open, setOpen] = useState<LegalDocument['id'] | null>(null);
  const link = 'min-h-10 rounded px-1 font-medium text-neutral-300 underline-offset-4 transition-colors hover:text-white hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/70';
  return (
    <p className={`flex items-center justify-center gap-1 text-xs ${className}`}>
      <button type="button" className={link} onClick={() => setOpen('privacy')}>Quyền riêng tư</button>
      <span aria-hidden="true" className="text-neutral-500">·</span>
      <button type="button" className={link} onClick={() => setOpen('terms')}>Điều khoản</button>
      <AnimatePresence>
        {open && <LegalModal key="legal" initial={open} onClose={() => setOpen(null)} />}
      </AnimatePresence>
    </p>
  );
};
