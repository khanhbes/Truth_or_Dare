import React, { useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Check, X } from 'lucide-react';
import { WELCOME_TEXT } from '../data/welcomeGuide';
import {
  ALL_GUIDE_FEATURES,
  RULES_GUIDE_TEXT,
  selectGuideTabs,
  type GuideTabId,
  type ShownGuideBlock,
} from '../data/rulesGuide';
import { dialogPanelMotion } from '../utils/motionTokens';
import { useDialogFocus } from './useDialogFocus';
import { LegalLinks } from './legal/LegalLinks';
import { RuleBlock } from './rules/RuleBlocks';

interface RulesModalProps {
  onClose: () => void;
  /** Opened from the table: the button continues the game instead of starting one. */
  inGame?: boolean;
  /** Shows the three steps on the table once more. */
  onShowGuide?: () => void;
  /** Shows the welcome cards once more (from the first screen). */
  onShowWelcome?: () => void;
}

/**
 * The web table has every feature the guide talks about. The words live in data/rulesGuide.ts,
 * the moving pictures in components/rules.
 */
const GUIDE_TABS = selectGuideTabs({ platform: 'web', features: new Set(ALL_GUIDE_FEATURES) });

/** A step of the numbered story that the next block continues: a line joins their pictures. */
const isLinked = (blocks: readonly ShownGuideBlock[], index: number) => {
  const block = blocks[index];
  const next = blocks[index + 1];
  return block.kind === 'scene' && block.step !== undefined && next?.kind === 'scene' && next.step !== undefined;
};

/* ─────────────── Dialog ─────────────── */

export const RulesModal: React.FC<RulesModalProps> = ({ onClose, inGame = false, onShowGuide, onShowWelcome }) => {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const panelRef = useDialogFocus<HTMLDivElement>({ onEscape: onClose, initialFocusRef: closeButtonRef });
  const [activeTab, setActiveTab] = useState<GuideTabId>('overview');
  const tab = GUIDE_TABS.find((candidate) => candidate.id === activeTab) ?? GUIDE_TABS[0];

  const handleTabChange = (tabId: GuideTabId) => {
    setActiveTab(tabId);
    contentRef.current?.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto bg-black/85 p-3 backdrop-blur-md sm:items-center sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-title"
      aria-describedby="rules-description"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <motion.div
        ref={panelRef}
        tabIndex={-1}
        {...dialogPanelMotion(Boolean(reduceMotion))}
        className="relative my-auto flex max-h-[calc(100svh-1.5rem)] w-full max-w-3xl sm:max-h-[calc(100svh-2.5rem)] flex-col overflow-hidden rounded-[28px] border border-rose-400/25 bg-[#120c0f]/[0.98] text-left text-white shadow-[0_28px_90px_rgba(0,0,0,0.72)]"
      >
        <header className="z-10 flex shrink-0 items-start justify-between gap-4 border-b border-white/10 px-5 py-4 sm:px-7">
          <div className="min-w-0">
            <h2 id="rules-title" className="font-serif-romantic text-2xl font-bold text-white sm:text-3xl">{RULES_GUIDE_TEXT.title}</h2>
            <p id="rules-description" className="mt-1 text-sm text-neutral-300">{RULES_GUIDE_TEXT.subtitle}</p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label={RULES_GUIDE_TEXT.close}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-neutral-200 transition hover:border-rose-400/40 hover:bg-rose-500/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        {/* Phones: the four tabs in one row, the icon above the word. */}
        <nav className="shrink-0 border-b border-white/[0.08]" aria-label="Mục lục luật chơi">
          <div className="flex gap-1 overflow-x-auto px-3 py-2 sm:justify-center max-sm:grid max-sm:grid-cols-4 max-sm:overflow-visible">
            {GUIDE_TABS.map((guideTab) => (
              <button
                key={guideTab.id}
                type="button"
                onClick={() => handleTabChange(guideTab.id)}
                className={`flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 max-sm:min-h-11 max-sm:flex-col max-sm:justify-center max-sm:gap-0.5 max-sm:px-1 max-sm:py-1 max-sm:text-xs max-sm:leading-tight ${
                  activeTab === guideTab.id ? 'bg-rose-500/20 text-rose-50' : 'text-neutral-300 hover:bg-white/[0.05] hover:text-white'
                }`}
                aria-pressed={activeTab === guideTab.id}
              >
                <span aria-hidden="true" className="max-sm:text-base">{guideTab.icon}</span>
                <span className="whitespace-nowrap max-sm:whitespace-normal max-sm:text-center">{guideTab.label}</span>
              </button>
            ))}
          </div>
        </nav>

        <div ref={contentRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-7 sm:py-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={tab.id}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'translateY(8px)' }}
              animate={reduceMotion ? { opacity: 1 } : { opacity: 1, transform: 'translateY(0px)' }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'translateY(-6px)' }}
              transition={{ duration: reduceMotion ? 0.08 : 0.18, ease: 'easeOut' }}
            >
              <div className={tab.numbered ? 'space-y-3' : 'space-y-5'}>
                {tab.blocks.map((block, index) => (
                  <div key={index} className="rule-enter" style={{ '--i': index } as React.CSSProperties}>
                    <RuleBlock block={block} linked={isLinked(tab.blocks, index)} />
                  </div>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
          <LegalLinks className="mt-6 border-t border-white/10 pt-3" />
        </div>

        <footer className="flex shrink-0 flex-wrap items-center justify-center gap-2 border-t border-white/10 px-5 py-3 sm:flex-nowrap sm:px-7">
          {onShowGuide && (
            <button
              type="button"
              data-action="show-guide"
              onClick={onShowGuide}
              className="min-h-12 w-full rounded-full border border-white/20 bg-white/[0.05] px-5 text-sm font-semibold text-neutral-100 transition-colors hover:border-white/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 sm:max-w-60"
            >
              {RULES_GUIDE_TEXT.showTableGuide}
            </button>
          )}
          {onShowWelcome && (
            <button
              type="button"
              data-action="show-welcome"
              onClick={onShowWelcome}
              className="min-h-12 w-full rounded-full border border-white/20 bg-white/[0.05] px-5 text-sm font-semibold text-neutral-100 transition-colors hover:border-white/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 sm:max-w-60"
            >
              {WELCOME_TEXT.replay}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-12 w-full max-w-sm items-center justify-center gap-2 rounded-full bg-gold-gradient px-5 text-sm font-bold text-neutral-950 shadow-[0_0_24px_rgba(212,175,55,0.24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>{inGame ? RULES_GUIDE_TEXT.doneInGame : RULES_GUIDE_TEXT.done}</span>
          </button>
        </footer>
      </motion.div>
    </motion.div>
  );
};
