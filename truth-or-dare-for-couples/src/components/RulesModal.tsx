import React, { useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { WELCOME_TEXT } from '../data/welcomeGuide';
import {
  Check,
  ChevronRight,
  CircleStop,
  EyeOff,
  Feather,
  Flame,
  HandHeart,
  Heart,
  HeartHandshake,
  Layers,
  MessageCircle,
  Moon,
  Pause,
  RefreshCw,
  Repeat2,
  Shirt,
  Sparkles,
  Star,
  Undo2,
  X,
  Zap,
  Dices,
  ScrollText,
  type LucideIcon,
} from 'lucide-react';
import {
  ALL_GUIDE_FEATURES,
  RULES_GUIDE_TEXT,
  selectGuideTabs,
  splitEmphasis,
  type GuideIcon,
  type GuideTabId,
  type GuideTone,
  type ShownGuideBlock,
} from '../data/rulesGuide';
import { dialogPanelMotion } from '../utils/motionTokens';
import { useDialogFocus } from './useDialogFocus';
import { LegalLinks } from './legal/LegalLinks';

interface RulesModalProps {
  onClose: () => void;
  /** Opened from the table: the button continues the game instead of starting one. */
  inGame?: boolean;
  /** Shows the three steps on the table once more. */
  onShowGuide?: () => void;
  /** Shows the welcome cards once more (from the first screen). */
  onShowWelcome?: () => void;
}

/** The web table has every feature the guide talks about. The text lives in data/rulesGuide.ts. */
const GUIDE_TABS = selectGuideTabs({ platform: 'web', features: new Set(ALL_GUIDE_FEATURES) });

const ICONS: Record<GuideIcon, LucideIcon> = {
  layers: Layers,
  check: Check,
  heart: Heart,
  refresh: RefreshCw,
  message: MessageCircle,
  zap: Zap,
  heartHandshake: HeartHandshake,
  repeat: Repeat2,
  sparkles: Sparkles,
  shirt: Shirt,
  handHeart: HandHeart,
  pause: Pause,
  stop: CircleStop,
  feather: Feather,
  undo: Undo2,
  eyeOff: EyeOff,
  moon: Moon,
  flame: Flame,
  dice: Dices,
  scroll: ScrollText,
};

/* Full class names, so Tailwind finds them. */

const FLOW_TONES: Record<GuideTone, string> = {
  rose: 'bg-rose-500/15 text-rose-200',
  amber: 'bg-amber-400/15 text-amber-200',
  emerald: 'bg-emerald-400/15 text-emerald-200',
  violet: 'bg-violet-400/15 text-violet-200',
  sky: 'bg-sky-400/15 text-sky-200',
  blue: 'bg-blue-400/15 text-blue-200',
  gold: 'bg-amber-300/15 text-amber-100',
  neutral: 'bg-white/10 text-neutral-100',
};

const PANEL_TONES: Record<GuideTone, string> = {
  rose: 'border-rose-400/35 bg-rose-500/[0.08] text-rose-200',
  amber: 'border-amber-300/30 bg-amber-500/[0.07] text-amber-200',
  emerald: 'border-emerald-300/30 bg-emerald-500/[0.07] text-emerald-200',
  violet: 'border-violet-300/30 bg-violet-500/[0.07] text-violet-200',
  sky: 'border-sky-300/30 bg-sky-500/[0.07] text-sky-200',
  blue: 'border-blue-400/35 bg-blue-500/[0.08] text-blue-200',
  gold: 'border-amber-300/30 bg-amber-500/[0.07] text-amber-100',
  neutral: 'border-white/15 bg-white/[0.04] text-neutral-100',
};

const NOTE_TONES: Record<GuideTone, string> = {
  rose: 'border-rose-400/25 bg-rose-500/[0.06] [&>p:first-child]:text-rose-200',
  amber: 'border-amber-400/25 bg-amber-500/[0.06] [&>p:first-child]:text-amber-200',
  violet: 'border-violet-400/25 bg-violet-500/[0.06] [&>p:first-child]:text-violet-200',
  emerald: 'border-emerald-400/25 bg-emerald-500/[0.06] [&>p:first-child]:text-emerald-200',
  sky: 'border-sky-400/25 bg-sky-500/[0.06] [&>p:first-child]:text-sky-200',
  blue: 'border-blue-400/25 bg-blue-500/[0.06] [&>p:first-child]:text-blue-200',
  gold: 'border-amber-300/25 bg-amber-500/[0.06] [&>p:first-child]:text-amber-100',
  neutral: 'border-white/15 bg-white/[0.04] [&>p:first-child]:text-white',
};

const TEXT_TONES: Record<GuideTone, string> = {
  rose: 'text-rose-200',
  amber: 'text-amber-200',
  emerald: 'text-emerald-200',
  violet: 'text-violet-200',
  sky: 'text-sky-200',
  blue: 'text-blue-200',
  gold: 'text-[#f7e7b0]',
  neutral: 'text-neutral-300',
};

const OUTFIT_TONES = {
  rose: 'border-rose-400/30 bg-rose-500/[0.06]',
  amber: 'border-amber-400/30 bg-amber-500/[0.06]',
} as const;

/* ─────────────── Building blocks ───────────────
   Diagrams are plain HTML: their text keeps a readable size on every screen. */

/** Text with `**bold**` parts. */
const Rich: React.FC<{ text: string; strongClassName?: string }> = ({ text, strongClassName }) => (
  <>
    {splitEmphasis(text).map((part, index) => (part.strong
      ? <strong key={index} className={strongClassName}>{part.text}</strong>
      : <React.Fragment key={index}>{part.text}</React.Fragment>))}
  </>
);

const SectionCard: React.FC<{ title: string; description?: string; children: React.ReactNode }> = ({ title, description, children }) => (
  <section className="rounded-3xl border border-white/10 bg-white/[0.025] p-4 sm:p-5">
    <h3 className="text-base font-semibold leading-snug text-white sm:text-lg">{title}</h3>
    {description && <p className="mt-1 text-sm leading-relaxed text-neutral-300">{description}</p>}
    <div className="mt-3">{children}</div>
  </section>
);

const Note: React.FC<{ title: string; tone?: GuideTone; children: React.ReactNode }> = ({ title, tone = 'rose', children }) => (
  <div className={`rounded-2xl border px-4 py-3 ${NOTE_TONES[tone]}`}>
    <p className="text-sm font-semibold">{title}</p>
    <div className="mt-1 text-sm leading-relaxed text-neutral-200">{children}</div>
  </div>
);

const Flow: React.FC<{ steps: Extract<ShownGuideBlock, { kind: 'flow' }>['steps'] }> = ({ steps }) => (
  <ol className={`grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 ${steps.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-4'}`}>
    {steps.map((step, index) => {
      const Icon = ICONS[step.icon];
      return (
        <li key={step.title} className="relative flex items-center gap-3 rounded-2xl border border-white/10 bg-black/25 p-3 sm:flex-col sm:gap-2 sm:py-4 sm:text-center">
          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${FLOW_TONES[step.tone]}`} aria-hidden="true">
            <Icon className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-sm font-bold text-white">{step.title}</span>
            <span className="block text-xs leading-snug text-neutral-300">{step.text}</span>
          </span>
          {index < steps.length - 1 && (
            <ChevronRight className="absolute -right-3 top-1/2 z-10 hidden h-4 w-4 -translate-y-1/2 text-neutral-400 sm:block" aria-hidden="true" />
          )}
        </li>
      );
    })}
  </ol>
);

const Panel: React.FC<{ icon: GuideIcon; title: string; text: string; tone: GuideTone }> = ({ icon, title, text, tone }) => {
  const Icon = ICONS[icon];
  return (
    <div className={`flex items-start gap-3 rounded-2xl border p-4 ${PANEL_TONES[tone]}`}>
      <Icon className="mt-0.5 h-7 w-7 shrink-0" aria-hidden="true" />
      <div>
        <p className="font-serif-romantic text-lg font-bold text-white">{title}</p>
        <p className="mt-0.5 text-sm leading-relaxed text-neutral-200">{text}</p>
      </div>
    </div>
  );
};

/** One block of the guide, drawn the way the tabs looked before they became data. */
const GuideBlockView: React.FC<{ block: ShownGuideBlock }> = ({ block }) => {
  switch (block.kind) {
    case 'section': {
      const card = (
        <SectionCard title={block.title} description={block.description}>
          {block.blocks.map((child, index) => (
            <div key={index} className={index === 0 ? undefined : child.kind === 'gains' ? 'mt-4' : 'mt-3'}>
              <GuideBlockView block={child} />
            </div>
          ))}
        </SectionCard>
      );
      return block.wideOnly ? <div className="hidden md:block">{card}</div> : card;
    }
    case 'flow':
      return <Flow steps={block.steps} />;
    case 'panels':
      return (
        <div className="grid gap-2 sm:grid-cols-2">
          {block.items.map((item) => <Panel key={item.title} icon={item.icon} title={item.title} text={item.text} tone={item.tone} />)}
        </div>
      );
    case 'steps':
      return (
        <ol className="space-y-2">
          {block.items.map((text, index) => (
            <li key={text} className="flex items-start gap-3">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-rose-500/15 text-xs font-bold text-rose-200">{index + 1}</span>
              <span className="text-sm leading-relaxed text-neutral-200">{text}</span>
            </li>
          ))}
        </ol>
      );
    case 'keys':
      return (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm text-neutral-200">
          {block.items.map(({ key, text }) => (
            <div key={key} className="flex items-center gap-3">
              <dt><kbd className="inline-grid min-w-10 place-items-center rounded-lg border border-white/20 bg-white/[0.06] px-2 py-1 text-xs font-bold text-white">{key}</kbd></dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      );
    case 'levels':
      return (
        <div className="space-y-4">
          {block.items.map((level) => (
            <section key={level.name} className="rounded-2xl border p-4 sm:p-5" style={{ backgroundColor: level.background, borderColor: level.border }}>
              <div className="flex items-center gap-3">
                <span className="text-2xl" aria-hidden="true">{level.icon}</span>
                <div>
                  <h3 className="font-serif-romantic text-lg font-bold text-white">{level.name}</h3>
                  <p className="text-xs font-semibold" style={{ color: level.accent }}>{level.meta}</p>
                </div>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-neutral-200">{level.text}</p>
              <ul className="mt-3 space-y-1.5">
                {level.examples.map((example) => (
                  <li key={example} className="rounded-lg bg-black/25 px-3 py-2 text-sm italic text-neutral-200">“{example}”</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      );
    case 'table': {
      const last = block.head.length - 1;
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10">
                {block.head.map((cell, index) => (
                  <th
                    key={cell.text}
                    className={`${index === 0 ? 'py-2 pr-2 text-left' : index === last ? 'py-2 pl-2 text-center' : 'px-2 py-2 text-center'} font-semibold ${cell.tone ? TEXT_TONES[cell.tone] : 'text-neutral-300'}`}
                  >
                    {cell.text}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="tabular-nums text-neutral-200">
              {block.rows.map((row) => (
                <tr key={row[0]} className="border-b border-white/5">
                  {row.map((cell, index) => (
                    <td
                      key={index}
                      className={index === 0 ? 'py-1.5 pr-2 font-semibold text-white' : index === last ? 'py-1.5 pl-2 text-center' : 'px-2 py-1.5 text-center'}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    case 'meter':
      return (
        <div className="flex items-center gap-3">
          <Heart className="h-9 w-9 shrink-0 fill-rose-400/80 text-rose-300" aria-hidden="true" />
          <div className="relative h-5 flex-1 overflow-hidden rounded-full border border-rose-300/25 bg-black/40" role="img" aria-label={block.label}>
            <div className="h-full rounded-full bg-gradient-to-r from-rose-300 to-rose-500" style={{ width: `${block.value}%` }} />
            <span className="absolute inset-0 grid place-items-center text-xs font-bold text-white">{block.value}%</span>
          </div>
        </div>
      );
    case 'gains':
      return block.tone === 'gold' ? (
        <ul className="grid grid-cols-4 gap-1.5 text-center">
          {block.items.map(({ star, gain }) => (
            <li key={star} className="rounded-xl border border-[#e2c275]/25 bg-black/25 py-2">
              <span className="block text-sm font-bold text-[#f7e7b0]">{star}★</span>
              <span className="block text-sm font-bold text-white">+{gain}%</span>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="grid grid-cols-5 gap-1.5 text-center">
          {block.items.map(({ star, gain }) => (
            <li key={star} className="rounded-xl border border-white/10 bg-black/25 py-2">
              <span className="block text-sm font-bold text-amber-200">{star}★</span>
              <span className="block text-sm font-bold text-white">+{gain}%</span>
            </li>
          ))}
        </ul>
      );
    case 'callout':
      return block.tone === 'gold' ? (
        <p className="rounded-xl bg-[#e2c275]/[0.08] px-3 py-2 text-sm text-[#fff4d6]"><Rich text={block.text} /></p>
      ) : (
        <p className="rounded-xl bg-amber-500/[0.1] px-3 py-2 text-sm text-amber-100"><Rich text={block.text} /></p>
      );
    case 'note': {
      const Icon = block.icon ? ICONS[block.icon] : null;
      return (
        <Note title={block.title} tone={block.tone}>
          {Icon ? (
            <span className="flex items-start gap-2">
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${TEXT_TONES[block.tone ?? 'rose']}`} aria-hidden="true" />
              <span><Rich text={block.text} strongClassName="text-white" /></span>
            </span>
          ) : <Rich text={block.text} strongClassName="text-white" />}
        </Note>
      );
    }
    case 'notes':
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          {block.items.map((item) => (
            <Note key={item.title} title={item.title} tone={item.tone}><Rich text={item.text} strongClassName="text-white" /></Note>
          ))}
        </div>
      );
    case 'starTiles':
      return (
        <div className="grid grid-cols-3 gap-2 text-center">
          {block.stars.map((star) => (
            <div key={star} className="rounded-xl border border-amber-300/20 bg-black/25 py-3">
              <Star className="mx-auto h-5 w-5 fill-amber-300/30 text-amber-300" aria-hidden="true" />
              <p className="mt-1 text-sm text-neutral-200"><Rich text={RULES_GUIDE_TEXT.starTile(star)} strongClassName="text-amber-200" /></p>
            </div>
          ))}
        </div>
      );
    case 'outfits':
      return (
        <div className="grid gap-2 sm:grid-cols-2">
          {block.people.map((person) => (
            <div key={person.name} className={`rounded-2xl border p-4 ${OUTFIT_TONES[person.tone]}`}>
              <p className="text-sm font-bold text-white">{person.name}</p>
              <ul className="mt-2 space-y-1.5">
                {person.slots.map(({ slot, after }) => (
                  <li key={slot} className="flex items-center justify-between gap-2 rounded-lg bg-black/25 px-3 py-2 text-sm text-neutral-100">
                    <span className="flex items-center gap-2"><Shirt className="h-4 w-4 text-rose-200" aria-hidden="true" />{slot}</span>
                    <span className={`text-xs font-semibold ${after ? 'text-amber-200' : 'text-emerald-200'}`}>{after || RULES_GUIDE_TEXT.removeFirst}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      );
    case 'terms':
      return (
        <ul className="space-y-1.5">
          {block.items.map(({ term, text }) => (
            <li key={term} className="rounded-xl bg-black/20 px-3 py-2 text-sm">
              <span className={`font-semibold ${block.tone === 'gold' ? 'text-[#f7e7b0]' : 'text-white'}`}>{term}.</span> <span className="text-neutral-200">{text}</span>
            </li>
          ))}
        </ul>
      );
    case 'facts':
      return (
        <ul className="space-y-2">
          {block.items.map(({ title, text }) => (
            <li key={title} className="rounded-2xl border border-white/10 bg-black/20 p-3">
              <p className="text-sm font-semibold text-white">{title}</p>
              <p className="mt-0.5 text-sm leading-relaxed text-neutral-200">{text}</p>
            </li>
          ))}
        </ul>
      );
    case 'iconList':
      return (
        <ul className="space-y-1.5 text-sm text-neutral-200">
          {block.items.map(({ icon, tone, text }) => {
            const Icon = ICONS[icon];
            return (
              <li key={text} className="flex items-center gap-3 rounded-xl bg-black/20 px-3 py-2">
                <Icon className={`h-4 w-4 shrink-0 ${TEXT_TONES[tone]}`} aria-hidden="true" />{text}
              </li>
            );
          })}
        </ul>
      );
    default:
      return null;
  }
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

        {/* Phones: two rows of three, so every tab is in view without sideways scrolling. */}
        <nav className="shrink-0 border-b border-white/[0.08]" aria-label="Mục lục luật chơi">
          <div className="flex gap-0.5 overflow-x-auto px-3 py-2 sm:justify-center max-sm:grid max-sm:grid-cols-3 max-sm:gap-1 max-sm:overflow-visible">
            {GUIDE_TABS.map((guideTab) => (
              <button
                key={guideTab.id}
                type="button"
                onClick={() => handleTabChange(guideTab.id)}
                className={`flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 max-sm:min-h-11 max-sm:flex-col max-sm:justify-center max-sm:gap-0.5 max-sm:px-1 max-sm:py-1 max-sm:text-xs max-sm:leading-tight ${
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
              <div className="space-y-4">
                {tab.blocks.map((block, index) => <GuideBlockView key={index} block={block} />)}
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
