import React from 'react';
import { Check, Flame, Heart, HeartHandshake, Sparkles, Users, type LucideIcon } from 'lucide-react';
import { SETUP_STEPS, SETUP_TEXT, type SetupStepId } from '../../data/setupGuide';
import { FOCUS_RING } from './SetupPages';

const STEP_ICONS: Record<SetupStepId, LucideIcon> = {
  players: Users,
  levels: Flame,
  limits: HeartHandshake,
  style: Sparkles,
  ready: Heart,
};

/**
 * The five steps of Setup, as a bar above the page: an icon and a short name each, a tick on the
 * ones already gone through. Any step can be opened from here (SetupScreen still asks for the
 * names before leaving the first one). Under 360px only the current step keeps its name.
 */
export const SetupSteps: React.FC<{ current: number; furthest: number; onOpen: (index: number) => void }> = ({ current, furthest, onOpen }) => (
  <nav aria-label={SETUP_TEXT.steps} className="mx-auto mb-3 w-full max-w-xl">
    <div className="relative">
      <span className="setup-steps__track" aria-hidden="true">
        <span className="setup-steps__fill" style={{ '--progress': current / (SETUP_STEPS.length - 1) } as React.CSSProperties} />
      </span>
      <ol className="relative grid grid-cols-5">
        {SETUP_STEPS.map((step, index) => {
          const Icon = STEP_ICONS[step.id];
          const isCurrent = index === current;
          const done = !isCurrent && index < furthest;
          return (
            <li key={step.id} className="flex justify-center">
              <button
                type="button"
                data-action={`setup-step-${step.id}`}
                aria-current={isCurrent ? 'step' : undefined}
                aria-label={`${SETUP_TEXT.position(index, SETUP_STEPS.length)}: ${step.label}`}
                onClick={() => onOpen(index)}
                data-no-hover
                className={`setup-steps__button group flex min-h-11 w-full flex-col items-center gap-1 rounded-xl px-0.5 pb-1 ${FOCUS_RING} focus-visible:ring-offset-0`}
              >
                <span
                  className={`relative grid h-[2.15rem] w-[2.15rem] place-items-center rounded-full border transition-colors duration-300 ${
                    isCurrent
                      ? 'border-amber-200 bg-gold-gradient text-neutral-950 shadow-[0_0_16px_rgba(212,175,55,0.45)]'
                      : done
                        ? 'border-rose-300/60 bg-[#2a1520] text-rose-100 group-hover:border-rose-200'
                        : 'border-white/15 bg-[#1b1016] text-neutral-300 group-hover:border-white/35 group-hover:text-white'
                  }`}
                  aria-hidden="true"
                >
                  <Icon className="h-4 w-4" />
                  {done && (
                    <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-emerald-400 text-neutral-950">
                      <Check className="h-2.5 w-2.5 stroke-[3.5]" />
                    </span>
                  )}
                </span>
                <span
                  className={`setup-steps__label max-w-full truncate text-xs leading-tight ${
                    isCurrent ? 'font-semibold text-amber-100' : 'text-neutral-300 group-hover:text-white max-[359px]:sr-only'
                  }`}
                  aria-hidden="true"
                >
                  {step.label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  </nav>
);
