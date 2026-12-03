import React from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  CircleStop,
  Eye,
  EyeOff,
  Dices,
  Feather,
  Flame,
  Gift,
  HandHeart,
  Heart,
  HeartHandshake,
  Layers,
  MessageCircle,
  Moon,
  Pause,
  RefreshCw,
  Repeat2,
  ScanEye,
  Shirt,
  SkipForward,
  Sparkles,
  Target,
  Undo2,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import {
  RULES_GUIDE_TEXT,
  RULES_SCENE_TEXT,
  splitEmphasis,
  type GuideIcon,
  type GuideTone,
  type ShownGuideBlock,
  type ShownGuideScene,
} from '../../data/rulesGuide';
import { RuleArt } from './ruleIllustrations';

/** The guide's icons by meaning (the welcome uses them too); the app maps the same names to lucide-react-native. */
export const GUIDE_ICONS: Record<GuideIcon, LucideIcon> = {
  layers: Layers,
  refresh: RefreshCw,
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
  users: Users,
  swap: ArrowLeftRight,
  eye: Eye,
  target: Target,
  skip: SkipForward,
  cover: ScanEye,
  flame: Flame,
  gift: Gift,
  message: MessageCircle,
  dice: Dices,
};

/* Full class names, so Tailwind finds them. */

const ICON_TONES: Record<GuideTone, string> = {
  rose: 'bg-rose-500/15 text-rose-200',
  amber: 'bg-amber-400/15 text-amber-200',
  emerald: 'bg-emerald-400/15 text-emerald-200',
  violet: 'bg-violet-400/15 text-violet-200',
  sky: 'bg-sky-400/15 text-sky-200',
  blue: 'bg-blue-400/15 text-blue-200',
  gold: 'bg-amber-300/15 text-amber-100',
  neutral: 'bg-white/10 text-neutral-100',
};

const CHIP_TONES: Record<GuideTone, string> = {
  rose: 'border-rose-400/30 bg-rose-500/[0.08] text-rose-200',
  amber: 'border-amber-300/30 bg-amber-500/[0.08] text-amber-200',
  emerald: 'border-emerald-300/30 bg-emerald-500/[0.08] text-emerald-200',
  violet: 'border-violet-300/30 bg-violet-500/[0.08] text-violet-200',
  sky: 'border-sky-300/30 bg-sky-500/[0.08] text-sky-200',
  blue: 'border-blue-400/30 bg-blue-500/[0.08] text-blue-200',
  gold: 'border-amber-300/30 bg-amber-500/[0.08] text-amber-100',
  neutral: 'border-white/15 bg-white/[0.05] text-neutral-100',
};

const NOTE_TONES: Record<GuideTone, string> = {
  rose: 'border-rose-400/25 bg-rose-500/[0.06] [&>svg]:text-rose-200',
  amber: 'border-amber-400/25 bg-amber-500/[0.06] [&>svg]:text-amber-200',
  emerald: 'border-emerald-400/25 bg-emerald-500/[0.06] [&>svg]:text-emerald-200',
  violet: 'border-violet-400/25 bg-violet-500/[0.06] [&>svg]:text-violet-200',
  sky: 'border-sky-400/25 bg-sky-500/[0.06] [&>svg]:text-sky-200',
  blue: 'border-blue-400/25 bg-blue-500/[0.06] [&>svg]:text-blue-200',
  gold: 'border-amber-300/25 bg-amber-500/[0.06] [&>svg]:text-amber-100',
  neutral: 'border-white/15 bg-white/[0.04] [&>svg]:text-neutral-200',
};

/** Columns of an icon grid on wide screens: one row when it fits, else even rows. */
const TOOL_COLUMNS: Record<number, string> = {
  1: 'sm:grid-cols-1',
  2: 'sm:grid-cols-2',
  3: 'sm:grid-cols-3',
  4: 'sm:grid-cols-4',
  5: 'sm:grid-cols-5',
};
const toolColumns = (count: number) => TOOL_COLUMNS[count] ?? (count % 3 === 0 ? 'sm:grid-cols-3' : 'sm:grid-cols-4');

/** Text with `**bold**` parts. */
const Rich: React.FC<{ text: string }> = ({ text }) => (
  <>
    {splitEmphasis(text).map((part, index) => (part.strong
      ? <strong key={index} className="font-semibold text-white">{part.text}</strong>
      : <React.Fragment key={index}>{part.text}</React.Fragment>))}
  </>
);

/** Small labelled icons in a row: the events of the rules, the fun parts of the welcome. */
export const ChipRow: React.FC<{ chips: readonly { icon: GuideIcon; label: string; tone: GuideTone }[]; className?: string }> = ({
  chips, className = '',
}) => (
  <ul className={`flex flex-wrap gap-1.5 ${className}`}>
    {chips.map((chip) => {
      const Icon = GUIDE_ICONS[chip.icon];
      return (
        <li key={chip.label} className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${CHIP_TONES[chip.tone]}`}>
          <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="font-semibold text-white">{chip.label}</span>
        </li>
      );
    })}
  </ul>
);

/**
 * A picture with its step number, title and one sentence; `linked` draws the line to the next
 * step. Chips go under the words on wide screens, under the picture on phones.
 */
const SceneRow: React.FC<{ block: ShownGuideScene; linked: boolean }> = ({ block, linked }) => {
  const extras = Boolean(block.chips);
  return (
    <article
      className={`rule-step grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-2 max-[347px]:grid-cols-1 sm:grid-rows-[auto_1fr] sm:gap-x-5 ${extras ? 'rule-step--extras' : ''} ${linked ? 'rule-step--linked' : ''}`}
    >
      <div className="sm:row-span-2">
        <RuleArt scene={block.scene} />
      </div>
      <div className="min-w-0 pt-0.5">
        <h3 className="flex items-start gap-2 text-[15px] font-bold leading-snug text-white sm:text-lg">
          {block.step !== undefined && (
            <span className="mt-px grid h-6 w-6 shrink-0 place-items-center rounded-full bg-gold-gradient text-xs font-extrabold text-neutral-950 sm:mt-0.5">
              {block.step}
            </span>
          )}
          <span>{block.title}</span>
        </h3>
        <p className="mt-1 text-sm leading-snug text-neutral-300 sm:text-[15px]"><Rich text={block.text} /></p>
      </div>
      {block.chips && <ChipRow chips={block.chips} className="col-span-2 max-[347px]:col-span-1 sm:col-span-1 sm:col-start-2" />}
    </article>
  );
};

/** One block of the guide. `linked`: a scene followed by another scene of the numbered story. */
export const RuleBlock: React.FC<{ block: ShownGuideBlock; linked?: boolean }> = ({ block, linked = false }) => {
  switch (block.kind) {
    case 'lead':
      return (
        <ul className="flex flex-wrap justify-center gap-1.5">
          {block.text.replace(/\.$/, '').split(' · ').map((part) => (
            <li key={part} className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-medium text-neutral-200 sm:text-sm">{part}</li>
          ))}
        </ul>
      );
    case 'scene':
      return <SceneRow block={block} linked={linked} />;
    case 'tools': {
      // Names only: on phones each one is a short row (icon, then name) instead of a tall tile.
      const named = block.items.every((item) => !item.text);
      return (
        <section>
          <h3 className="mb-2 text-[15px] font-bold text-white sm:text-lg">{block.title}</h3>
          <ul className={`grid grid-cols-2 gap-2 ${toolColumns(block.items.length)}`}>
            {block.items.map((item, index) => {
              const Icon = GUIDE_ICONS[item.icon];
              const alone = block.items.length % 2 === 1 && index === block.items.length - 1;
              return (
                <li
                  key={item.title}
                  className={`flex rounded-2xl border border-white/10 bg-white/[0.03] ${named
                    ? 'items-center gap-2.5 px-3 py-2 text-left sm:flex-col sm:gap-1 sm:px-2 sm:py-3 sm:text-center'
                    : 'flex-col items-center gap-1 px-2 py-3 text-center'} ${alone ? 'col-span-2 sm:col-span-1' : ''}`}
                >
                  <span
                    className={`grid shrink-0 place-items-center rounded-full ${named ? 'h-8 w-8 sm:mb-0.5 sm:h-10 sm:w-10' : 'mb-0.5 h-10 w-10'} ${ICON_TONES[item.tone]}`}
                    aria-hidden="true"
                  >
                    <Icon className={named ? 'h-4 w-4 sm:h-5 sm:w-5' : 'h-5 w-5'} />
                  </span>
                  <span className="text-sm font-bold leading-tight text-white">{item.title}</span>
                  {item.text && <span className="text-xs leading-snug text-neutral-300">{item.text}</span>}
                </li>
              );
            })}
          </ul>
        </section>
      );
    }
    case 'prices':
      return (
        <section className="rounded-3xl border border-amber-300/20 bg-amber-500/[0.04] px-2 py-1 sm:px-3">
          <ul className="divide-y divide-white/[0.06]">
            {block.items.map((item) => {
              const Icon = GUIDE_ICONS[item.icon];
              return (
                <li key={item.title} className="flex items-center gap-3 px-1 py-2.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-amber-400/15 text-amber-200" aria-hidden="true">
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-sm font-bold text-white">{item.title}</span>
                      {item.position && (
                        <span className="rounded-full bg-indigo-400/15 px-2 py-px text-xs font-semibold text-indigo-200">{RULES_SCENE_TEXT.positionBadge}</span>
                      )}
                    </span>
                    {item.text && <span className="block text-xs leading-snug text-neutral-400">{item.text}</span>}
                  </span>
                  <span className="shrink-0 whitespace-nowrap rounded-full border border-amber-300/30 bg-black/30 px-2.5 py-1 text-sm font-extrabold tabular-nums text-amber-100">
                    {item.cost}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      );
    case 'outfits':
      return (
        <section>
          <h3 className="mb-2 text-[15px] font-bold text-white sm:text-lg">{block.title}</h3>
          <ul className="space-y-2">
            {block.people.map((person) => (
              <li key={person.name} className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
                <span className={`mr-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${person.tone === 'rose' ? 'bg-rose-500/20 text-rose-100' : 'bg-amber-400/20 text-amber-100'}`}>
                  {person.name}
                </span>
                {person.outer.map((garment) => (
                  <span key={garment} className="inline-flex items-center gap-1 rounded-full bg-white/[0.07] px-2.5 py-1 text-xs font-semibold text-neutral-100">
                    <Shirt className="h-3 w-3 text-rose-200" aria-hidden="true" />
                    {garment}
                  </span>
                ))}
                <ArrowRight className="mx-0.5 h-4 w-4 text-neutral-400" aria-hidden="true" />
                <span className="sr-only">{RULES_GUIDE_TEXT.then}</span>
                {person.inner.map((garment) => (
                  <span key={garment} className="rounded-full border border-dashed border-white/20 px-2.5 py-1 text-xs font-semibold text-neutral-300">
                    {garment}
                  </span>
                ))}
              </li>
            ))}
          </ul>
        </section>
      );
    case 'note': {
      const Icon = GUIDE_ICONS[block.icon];
      return (
        <p className={`flex items-start gap-2.5 rounded-2xl border px-3.5 py-3 text-sm leading-snug text-neutral-200 ${NOTE_TONES[block.tone]}`}>
          <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span><Rich text={block.text} /></span>
        </p>
      );
    }
    case 'golden':
      return (
        <section className="rounded-3xl border border-[#e2c275]/40 bg-gradient-to-br from-[#e2c275]/[0.13] via-[#e2c275]/[0.04] to-transparent p-4 sm:p-5">
          <h3 className="flex items-center gap-2 font-serif-romantic text-lg font-bold text-[#f7e7b0]">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
            {block.title}
          </h3>
          <ul className="mt-2.5 space-y-2">
            {block.lines.map((line) => (
              <li key={line} className="flex items-start gap-2.5 text-sm leading-snug text-[#fff4d6] sm:text-[15px]">
                <Heart className="mt-0.5 h-4 w-4 shrink-0 fill-[#e2c275]/40 text-[#e2c275]" aria-hidden="true" />
                {line}
              </li>
            ))}
          </ul>
        </section>
      );
    case 'keys':
      return (
        <section className="hidden rounded-2xl border border-white/10 bg-white/[0.02] px-4 py-3 md:block">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-400">{block.title}</h3>
          <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-sm text-neutral-200">
            {block.items.map(({ key, text }) => (
              <div key={key} className="flex items-center gap-2">
                <dt><kbd className="inline-grid min-w-9 place-items-center rounded-lg border border-white/20 bg-white/[0.06] px-2 py-0.5 text-xs font-bold text-white">{key}</kbd></dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        </section>
      );
    default:
      return null;
  }
};
