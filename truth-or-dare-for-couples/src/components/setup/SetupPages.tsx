import React, { useEffect, useId, useRef, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Check,
  ChevronDown,
  ChevronRight,
  Dices,
  EyeOff,
  Flame,
  Gift,
  Hand,
  HeartHandshake,
  Hourglass,
  Layers,
  Lock,
  Pencil,
  PenLine,
  Shirt,
  ShieldCheck,
  Shuffle,
  SkipForward,
  Sparkles,
  Timer,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { CardLevel, ExcludablePositionFamily, GameLength, GameLimits, GameSettings, OutfitConfig, PlayStyle, RemixOptions } from '../../types';
import {
  CONSENT_TEXT,
  CONSENT_TITLE,
  GAME_LENGTH_OPTIONS,
  HAVE_SEX_LOCKED_TEXT,
  KEEP_UNDERWEAR_TEXT,
  KEEP_UNDERWEAR_TITLE,
  PENALTY_CLOTHING_TEXT,
  PENALTY_CLOTHING_TITLE,
  PLAY_METRICS_TEXT,
  PLAY_METRICS_TITLE,
  PLAY_STYLE_OPTIONS,
  PLAY_STYLE_TITLE,
  POSITION_FAMILY_CHOICES,
  PRIVACY_DEFAULT_TEXT,
  PRIVACY_DEFAULT_TITLE,
  PRIVATE_GROUP_TITLE,
  QUICK_HIDE_TEXT,
  QUICK_HIDE_TITLE,
  REMIX_OPTION_TEXT,
  STOP_WORD_TEXT,
  describeGameLength,
  describeLimits,
  describePlayStyle,
  describePrivateGroup,
} from '../../data/gameOptions';
import { DRAW_MODE_OPTIONS, DRAW_MODE_TITLE, GAME_LENGTH_TITLE, SETUP_LEVEL_HINTS, SETUP_TEXT, type SetupStepId } from '../../data/setupGuide';
import { SURPRISE_TEXT } from '../../data/surpriseCopy';
import { LEVEL_INFO } from '../../data/cards';
import { soundEngine } from '../../utils/audio';
import { EXCLUDABLE_POSITION_FAMILIES } from '../../utils/wardrobe';
import { OutfitConfigurator } from '../OutfitConfigurator';

/** The choices of the five pages of Setup; SetupScreen keeps the state and moves between them. */

export const FOCUS_RING = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#140d11]';

export const LEVEL_ORDER: readonly CardLevel[] = ['gentle', 'intimate', 'passionate'];

/** Same colour code as the level badges in game: rose, gold, wine. */
const LEVEL_TONE: Record<CardLevel, { selected: string; check: string; dot: string }> = {
  gentle: {
    selected: 'border-rose-400/70 bg-rose-500/[0.1] shadow-[0_0_22px_rgba(255,107,157,0.12)]',
    check: 'border-rose-400 bg-rose-400 text-neutral-950',
    dot: 'bg-rose-400',
  },
  intimate: {
    selected: 'border-amber-300/70 bg-amber-400/[0.08] shadow-[0_0_22px_rgba(212,175,55,0.12)]',
    check: 'border-amber-300 bg-amber-300 text-neutral-950',
    dot: 'bg-amber-300',
  },
  passionate: {
    selected: 'border-red-500/75 bg-red-700/[0.16] shadow-[0_0_22px_rgba(185,28,28,0.16)]',
    check: 'border-red-500 bg-red-600 text-white',
    dot: 'bg-red-500',
  },
};

const AVATAR_OPTIONS = ['👨‍💼', '👩‍💼', '👑', '💖', '🔥', '🍷', '🌹', '🦋'];

interface AvatarPickerProps {
  value: string;
  onChange: (avatar: string) => void;
  tone: 'rose' | 'amber';
  playerLabel: string;
}

const AvatarPicker: React.FC<AvatarPickerProps> = ({ value, onChange, tone, playerLabel }) => {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const menuId = useId();
  const toneClass = tone === 'rose'
    ? 'bg-rose-950/70 border-rose-500/40 hover:border-rose-300'
    : 'bg-amber-950/70 border-amber-500/40 hover:border-amber-300';

  useEffect(() => {
    if (!isOpen) return;
    const selectedIndex = Math.max(0, AVATAR_OPTIONS.indexOf(value));
    optionRefs.current[selectedIndex]?.focus();
    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
    // Focus the current choice only when the menu opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const choose = (avatar: string) => {
    onChange(avatar);
    setIsOpen(false);
    soundEngine.playTick();
    triggerRef.current?.focus();
  };

  const handleOptionKeyDown = (event: React.KeyboardEvent, index: number) => {
    const moves: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 4, ArrowUp: -4 };
    if (!(event.key in moves)) return;
    event.preventDefault();
    const next = (index + moves[event.key] + AVATAR_OPTIONS.length) % AVATAR_OPTIONS.length;
    optionRefs.current[next]?.focus();
  };

  return (
    <div ref={rootRef} className={`relative ${isOpen ? 'z-50' : 'z-10'}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Biểu tượng của ${playerLabel}: ${value}. Đổi biểu tượng`}
        aria-haspopup="true"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        onClick={() => setIsOpen((open) => !open)}
        className={`flex h-11 min-w-[4.25rem] cursor-pointer items-center justify-between gap-1.5 rounded-xl border px-2.5 text-xl transition-colors ${toneClass} ${FOCUS_RING}`}
      >
        <span className="leading-none">{value}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-white/60 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {isOpen && (
        <div
          id={menuId}
          role="group"
          aria-label="Chọn biểu tượng"
          className="avatar-menu absolute left-0 top-[calc(100%+8px)] grid w-[12.5rem] grid-cols-4 gap-1.5 rounded-2xl border border-white/15 bg-[#171014]/98 p-2.5 shadow-[0_20px_60px_rgba(0,0,0,0.65)] backdrop-blur-xl"
        >
          {AVATAR_OPTIONS.map((avatar, index) => (
            <button
              key={avatar}
              ref={(node) => { optionRefs.current[index] = node; }}
              type="button"
              aria-label={`Chọn ${avatar}`}
              aria-pressed={value === avatar}
              onClick={() => choose(avatar)}
              onKeyDown={(event) => handleOptionKeyDown(event, index)}
              className={`flex aspect-square items-center justify-center rounded-xl text-xl transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/10 ${FOCUS_RING} ${value === avatar ? 'bg-rose-500/20 ring-1 ring-rose-300/70' : 'bg-white/[0.035]'}`}
            >
              {avatar}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

interface SwitchRowProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  tone: string;
  field?: string;
}

/** The whole row toggles the setting, not just the small switch. */
const SwitchRow: React.FC<SwitchRowProps> = ({ icon, title, description, checked, onChange, tone, field }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    data-field={field}
    onClick={() => onChange(!checked)}
    className={`flex w-full items-center gap-3 p-3 text-left transition-colors hover:bg-white/[0.03] ${FOCUS_RING} focus-visible:ring-offset-0`}
  >
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/[0.05]" aria-hidden="true">{icon}</span>
    <span className="min-w-0 flex-1">
      <span className="block text-sm font-medium text-white">{title}</span>
      <span className="mt-0.5 block text-pretty text-[0.8125rem] leading-snug text-neutral-300">{description}</span>
    </span>
    <span className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-300 ${checked ? `${tone} justify-end` : 'justify-start bg-neutral-700'}`} aria-hidden="true">
      <span className="h-5 w-5 rounded-full bg-white shadow-md" />
    </span>
  </button>
);

/* ① Hai người chơi */

export interface SetupPlayer {
  id: 'p1' | 'p2';
  inputId: string;
  /** "Người chơi 1". */
  label: string;
  /** The name, or the label while there is none. */
  display: string;
  dot: string;
  tone: 'rose' | 'amber';
  focus: string;
  avatar: string;
  setAvatar: (avatar: string) => void;
  name: string;
  setName: (name: string) => void;
  onNameBlur: () => void;
  onNameEnter: () => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
  /** Shown once the name was left or a move on was tried. */
  error: string | null;
  garments: number;
}

interface PlayersPageProps {
  players: readonly [SetupPlayer, SetupPlayer];
  outfits: readonly [OutfitConfig, OutfitConfig];
  /** Whose clothes are open, if anyone's: they take the place of the names. */
  editing: 0 | 1 | null;
  onEditOutfit: (who: 0 | 1) => void;
  onOutfitChange: (who: 0 | 1, outfit: OutfitConfig) => void;
  onCloseEditor: () => void;
}

export const PlayersPage: React.FC<PlayersPageProps> = ({ players, outfits, editing, onEditOutfit, onOutfitChange, onCloseEditor }) => {
  const pickRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const outfitRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const lastEditing = useRef(editing);
  // Opening the clothes takes the focus there; "Xong" brings it back to whose clothes they were.
  useEffect(() => {
    const before = lastEditing.current;
    lastEditing.current = editing;
    if (before === editing) return;
    if (editing !== null && before === null) pickRefs.current[editing]?.focus({ preventScroll: true });
    if (editing === null && before !== null) outfitRefs.current[before]?.focus({ preventScroll: true });
  }, [editing]);

  if (editing !== null) {
    return (
      <div className="space-y-2.5">
        <div role="group" aria-label={SETUP_TEXT.editOutfit} className="grid grid-cols-2 gap-1 rounded-xl bg-black/30 p-1">
          {players.map((player, index) => (
            <button
              key={player.id}
              ref={(node) => { pickRefs.current[index] = node; }}
              type="button"
              aria-pressed={editing === index}
              data-action={`outfit-of-${index + 1}`}
              onClick={() => onEditOutfit(index as 0 | 1)}
              className={`flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 text-[0.8125rem] font-semibold transition-colors ${FOCUS_RING} focus-visible:ring-offset-0 ${
                editing === index ? 'bg-rose-500/25 text-white ring-1 ring-rose-400/60' : 'text-neutral-300 hover:text-white'
              }`}
            >
              <span className="truncate">{player.avatar} {player.display}</span>
              <span className="shrink-0 text-xs font-medium opacity-80">{SETUP_TEXT.garments(player.garments)}</span>
            </button>
          ))}
        </div>
        <OutfitConfigurator
          key={editing}
          value={outfits[editing]}
          presentation={editing === 0 ? 'male' : 'female'}
          label={players[editing].display}
          onChange={(next) => onOutfitChange(editing, next)}
        />
        <button
          type="button"
          data-action="outfit-done"
          onClick={onCloseEditor}
          className={`flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 text-sm font-semibold text-neutral-100 transition-colors hover:border-rose-300/40 hover:bg-white/[0.04] ${FOCUS_RING}`}
        >
          <Check className="h-4 w-4 text-rose-300" aria-hidden="true" />
          {SETUP_TEXT.outfitDone}
        </button>
      </div>
    );
  }

  return (
    <div className="grid gap-2.5 sm:grid-cols-2">
      {players.map((player, index) => {
        const errorId = `${player.inputId}-error`;
        return (
          <div key={player.id} className="rounded-xl border border-white/[0.07] bg-black/15 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <label htmlFor={player.inputId} className="flex items-center gap-1.5 text-[0.8125rem] font-semibold text-neutral-100">
                <span className={`h-2 w-2 rounded-full ${player.dot}`} aria-hidden="true" />
                {player.label}
              </label>
              <button
                ref={(node) => { outfitRefs.current[index] = node; }}
                type="button"
                data-action={`edit-outfit-${index + 1}`}
                aria-label={`${SETUP_TEXT.editOutfitOf(player.display)}: ${SETUP_TEXT.garments(player.garments)}`}
                onClick={() => onEditOutfit(index as 0 | 1)}
                className={`-my-1.5 -mr-1.5 inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-rose-200 transition-colors hover:bg-white/[0.05] hover:text-white ${FOCUS_RING}`}
              >
                <Shirt className="h-3.5 w-3.5" aria-hidden="true" />
                {SETUP_TEXT.garments(player.garments)}
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <AvatarPicker value={player.avatar} onChange={player.setAvatar} tone={player.tone} playerLabel={player.label} />
              <input
                ref={player.inputRef}
                id={player.inputId}
                type="text"
                value={player.name}
                onChange={(event) => player.setName(event.target.value)}
                onBlur={player.onNameBlur}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return;
                  event.preventDefault();
                  player.onNameEnter();
                }}
                placeholder={player.id === 'p1' ? 'vd: Anh' : 'vd: Em'}
                maxLength={30}
                autoComplete="off"
                enterKeyHint="next"
                aria-invalid={Boolean(player.error)}
                aria-describedby={player.error ? errorId : undefined}
                className={`setup-name-input input-focus-glow min-h-11 w-full rounded-xl border bg-neutral-950/60 px-3.5 text-base text-white transition-all duration-300 placeholder:text-neutral-400 focus:outline-none ${
                  player.error ? 'border-rose-400/80' : `border-neutral-700/60 ${player.focus}`
                }`}
              />
            </div>
            {player.error && (
              <p id={errorId} className="mt-2 flex items-center gap-1.5 text-xs text-rose-300">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {player.error}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
};

/* ② Độ nóng */

export const LevelsPage: React.FC<{
  levels: readonly CardLevel[];
  /** The level whose tile was tapped as the last one left. */
  notice: CardLevel | null;
  onToggle: (level: CardLevel) => void;
  labelledBy: string;
}> = ({ levels, notice, onToggle, labelledBy }) => (
  <>
    <div role="group" aria-labelledby={labelledBy} className="grid grid-cols-3 gap-2 sm:gap-3">
      {LEVEL_ORDER.map((level) => {
        const info = LEVEL_INFO[level];
        const tone = LEVEL_TONE[level];
        const selected = levels.includes(level);
        return (
          <button
            key={level}
            type="button"
            role="checkbox"
            aria-checked={selected}
            data-field={`level-${level}`}
            onClick={() => onToggle(level)}
            className={`relative flex min-h-[7.25rem] flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-3 text-center transition-colors duration-200 ${FOCUS_RING} ${
              selected ? tone.selected : 'border-white/10 bg-white/[0.02] hover:border-white/25 hover:bg-white/[0.04]'
            } ${notice === level ? 'setup-shake' : ''}`}
          >
            <span className="text-[1.75rem] leading-none" aria-hidden="true">{info.icon}</span>
            <span className="font-serif-romantic text-[0.9375rem] font-bold leading-tight text-white">{info.name}</span>
            <span className={`text-balance text-xs leading-snug ${selected ? 'text-neutral-200' : 'text-neutral-300'}`}>{SETUP_LEVEL_HINTS[level]}</span>
            <span
              className={`absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-md border transition-colors ${selected ? tone.check : 'border-white/30'}`}
              aria-hidden="true"
            >
              {selected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
            </span>
          </button>
        );
      })}
    </div>
    <p className="mt-2 text-center text-[0.8125rem] leading-relaxed text-amber-200" aria-live="polite">{notice ? SETUP_TEXT.keepOneLevel : ''}</p>
  </>
);

/* ③ Giới hạn */

export const LimitsPage: React.FC<{
  limits: GameLimits;
  onToggleFamily: (family: ExcludablePositionFamily) => void;
  onKeepUnderwear: (keep: boolean) => void;
  penaltyClothing: boolean;
  onPenaltyClothing: (on: boolean) => void;
  labelledBy: string;
}> = ({ limits, onToggleFamily, onKeepUnderwear, penaltyClothing, onPenaltyClothing, labelledBy }) => (
  <>
    {/* Open from the start: the part of consent a cautious couple looks for first. */}
    <div role="group" aria-labelledby={labelledBy} className="grid grid-cols-2 gap-2">
      {POSITION_FAMILY_CHOICES.map((choice) => {
        const included = !limits.excludedPositionFamilies.includes(choice.family);
        return (
          <label
            key={choice.family}
            className={`flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 transition-colors ${
              included ? 'border-rose-300/40 bg-rose-500/10' : 'border-white/10 bg-white/[0.02]'
            }`}
          >
            <input
              type="checkbox"
              checked={included}
              data-field={`limit-${choice.family}`}
              onChange={() => onToggleFamily(choice.family)}
              className="h-4.5 w-4.5 shrink-0 accent-rose-500"
            />
            <span className={`min-w-0 text-sm font-semibold ${included ? 'text-white' : 'text-neutral-300 line-through decoration-neutral-500'}`}>
              {choice.label}
            </span>
          </label>
        );
      })}
      <div className="col-span-2 flex min-h-12 items-center gap-3 rounded-xl border border-amber-200/25 bg-amber-200/[0.06] px-3 py-2">
        <Lock className="h-4 w-4 shrink-0 text-amber-200" aria-hidden="true" />
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-white">Have Sex</span>
          <span className="block text-xs text-neutral-300">{HAVE_SEX_LOCKED_TEXT}</span>
        </span>
      </div>
    </div>
    {limits.excludedPositionFamilies.length === EXCLUDABLE_POSITION_FAMILIES.length && (
      <p className="mt-2 text-[0.8125rem] leading-relaxed text-amber-200">{SETUP_TEXT.onlyHaveSex}</p>
    )}
    <div className="mt-3 divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.07] bg-black/15">
      <SwitchRow
        field="limit-keep-underwear"
        icon={<Shirt className="h-4.5 w-4.5 text-rose-300" />}
        title={KEEP_UNDERWEAR_TITLE}
        description={KEEP_UNDERWEAR_TEXT}
        checked={limits.keepUnderwear}
        onChange={onKeepUnderwear}
        tone="bg-rose-500"
      />
      <SwitchRow
        field="toggle-penalty"
        icon={<SkipForward className="h-4.5 w-4.5 text-rose-300" />}
        title={PENALTY_CLOTHING_TITLE}
        description={PENALTY_CLOTHING_TEXT}
        checked={penaltyClothing}
        onChange={onPenaltyClothing}
        tone="bg-rose-500"
      />
    </div>
  </>
);

/* ④ Cách chơi */

const ChoiceGroup: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => {
  const id = useId();
  return (
    <div>
      <p id={id} className="mb-1.5 text-[0.8125rem] font-semibold text-neutral-200">{title}</p>
      <div role="radiogroup" aria-labelledby={id} className="grid grid-cols-2 gap-2">{children}</div>
    </div>
  );
};

const ChoiceCard: React.FC<{ field: string; selected: boolean; onSelect: () => void; icon: LucideIcon; label: string; text: string }> = ({
  field, selected, onSelect, icon: Icon, label, text,
}) => (
  <button
    type="button"
    role="radio"
    aria-checked={selected}
    data-field={field}
    onClick={onSelect}
    className={`flex min-h-[3.75rem] items-start gap-2.5 rounded-xl border p-2.5 text-left transition-colors ${FOCUS_RING} ${
      selected ? 'border-rose-400/70 bg-rose-500/[0.12]' : 'border-white/10 bg-white/[0.02] hover:border-white/25 hover:bg-white/[0.04]'
    }`}
  >
    <span
      className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${selected ? 'bg-rose-500/25 text-rose-100' : 'bg-white/[0.06] text-neutral-300'}`}
      aria-hidden="true"
    >
      <Icon className="h-4 w-4" />
    </span>
    <span className="min-w-0">
      <span className="block text-sm font-semibold leading-snug text-white">{label}</span>
      <span className="mt-0.5 block text-xs leading-snug text-neutral-300">{text}</span>
    </span>
  </button>
);

const STYLE_ICONS: Record<PlayStyle, LucideIcon> = { classic: Layers, remix: Sparkles };
const LENGTH_ICONS: Record<GameLength, LucideIcon> = { standard: Hourglass, short: Timer };
const DRAW_ICONS: Record<GameSettings['drawMode'], LucideIcon> = { random: Shuffle, choose: Hand };

export const StylePage: React.FC<{
  playStyle: PlayStyle;
  onPlayStyle: (style: PlayStyle) => void;
  remix: RemixOptions;
  onRemix: (remix: RemixOptions) => void;
  gameLength: GameLength;
  onGameLength: (length: GameLength) => void;
  drawMode: GameSettings['drawMode'];
  onDrawMode: (mode: GameSettings['drawMode']) => void;
  /** Quà & bất ngờ (utils/surprises.ts), in either play style. */
  surprises: boolean;
  onSurprises: (on: boolean) => void;
}> = ({ playStyle, onPlayStyle, remix, onRemix, gameLength, onGameLength, drawMode, onDrawMode, surprises, onSurprises }) => (
  <div className="space-y-3.5">
    <div>
      <ChoiceGroup title={PLAY_STYLE_TITLE}>
        {PLAY_STYLE_OPTIONS.map((option) => (
          <ChoiceCard
            key={option.value}
            field={`style-${option.value}`}
            selected={playStyle === option.value}
            onSelect={() => onPlayStyle(option.value)}
            icon={STYLE_ICONS[option.value]}
            label={option.label}
            text={option.text}
          />
        ))}
      </ChoiceGroup>
      {/* Biến tấu is a branch with its own extras; Cổ điển stays the default. */}
      {playStyle === 'remix' && (
        <div data-field="remix-options" className="mt-2 divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-amber-300/20 bg-amber-300/[0.03]">
          <SwitchRow
            field="remix-newEvents"
            icon={<Dices className="h-4.5 w-4.5 text-amber-300" />}
            title={REMIX_OPTION_TEXT.newEvents.title}
            description={REMIX_OPTION_TEXT.newEvents.text}
            checked={remix.newEvents}
            onChange={(newEvents) => onRemix({ ...remix, newEvents })}
            tone="bg-amber-500"
          />
          <SwitchRow
            field="remix-partnerCards"
            icon={<PenLine className="h-4.5 w-4.5 text-amber-300" />}
            title={REMIX_OPTION_TEXT.partnerCards.title}
            description={REMIX_OPTION_TEXT.partnerCards.text}
            checked={remix.partnerCards}
            onChange={(partnerCards) => onRemix({ ...remix, partnerCards })}
            tone="bg-amber-500"
          />
        </div>
      )}
      {/* In either play style: surprise and golden cards, gifts, the wheel, chains, bets. */}
      <div className="mt-2 overflow-hidden rounded-xl border border-rose-300/20 bg-rose-300/[0.03]">
        <SwitchRow
          field="surprises"
          icon={<Gift className="h-4.5 w-4.5 text-rose-300" />}
          title={SURPRISE_TEXT.switchLabel}
          description={SURPRISE_TEXT.switchHint}
          checked={surprises}
          onChange={onSurprises}
          tone="bg-rose-500"
        />
      </div>
    </div>
    <ChoiceGroup title={GAME_LENGTH_TITLE}>
      {GAME_LENGTH_OPTIONS.map((option) => (
        <ChoiceCard
          key={option.value}
          field={`length-${option.value}`}
          selected={gameLength === option.value}
          onSelect={() => onGameLength(option.value)}
          icon={LENGTH_ICONS[option.value]}
          label={`${option.label} · ~${option.minutes} phút`}
          text={option.text}
        />
      ))}
    </ChoiceGroup>
    <ChoiceGroup title={DRAW_MODE_TITLE}>
      {DRAW_MODE_OPTIONS.map((option) => (
        <ChoiceCard
          key={option.value}
          field={`draw-${option.value}`}
          selected={drawMode === option.value}
          onSelect={() => onDrawMode(option.value)}
          icon={DRAW_ICONS[option.value]}
          label={option.label}
          text={option.text}
        />
      ))}
    </ChoiceGroup>
  </div>
);

/* ⑤ Sẵn sàng */

const SummaryChip: React.FC<{ step: SetupStepId; what: string; text: string; icon: LucideIcon; field?: string; onOpen: (step: SetupStepId) => void }> = ({
  step, what, text, icon: Icon, field, onOpen,
}) => (
  <li className="min-w-0 max-w-full">
    <button
      type="button"
      data-action={`summary-${step}`}
      aria-label={`${SETUP_TEXT.edit(what)}: ${text}`}
      onClick={() => onOpen(step)}
      className={`inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.04] px-3 text-[0.8125rem] text-neutral-100 transition-colors hover:border-rose-300/40 hover:bg-white/[0.07] ${FOCUS_RING}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0 text-rose-300" aria-hidden="true" />
      <span data-field={field} className="truncate">{text}</span>
      <Pencil className="h-3 w-3 shrink-0 text-neutral-400" aria-hidden="true" />
    </button>
  </li>
);

export interface ReadyPageProps {
  players: readonly [SetupPlayer, SetupPlayer];
  levels: readonly CardLevel[];
  playStyle: PlayStyle;
  remix: RemixOptions;
  gameLength: GameLength;
  limits: GameLimits;
  onOpen: (step: SetupStepId) => void;
  privacyDefault: boolean;
  onPrivacyDefault: (on: boolean) => void;
  quickHide: boolean;
  onQuickHide: (on: boolean) => void;
  sendMetrics: boolean;
  onSendMetrics: (on: boolean) => void;
  showPrivate: boolean;
  onTogglePrivate: () => void;
  consent: boolean;
  onConsent: (on: boolean) => void;
  /** A start was tried without the tick: the box asks for it. */
  attention: boolean;
  consentRef: React.RefObject<HTMLInputElement | null>;
  consentBoxRef: React.RefObject<HTMLLabelElement | null>;
}

export const ReadyPage: React.FC<ReadyPageProps> = ({
  players, levels, playStyle, remix, gameLength, limits, onOpen,
  privacyDefault, onPrivacyDefault, quickHide, onQuickHide, sendMetrics, onSendMetrics, showPrivate, onTogglePrivate,
  consent, onConsent, attention, consentRef, consentBoxRef,
}) => (
  <div className="space-y-3">
    {/* The tick first: it is what this page is for. A last look and the private choices follow. */}
    <label
      ref={consentBoxRef}
      className={`flex cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3 transition ${
        consent
          ? 'border-emerald-400/45 bg-emerald-500/[0.07]'
          : attention
            ? 'setup-attention border-rose-400/80 bg-rose-500/[0.1]'
            : 'border-rose-400/35 bg-rose-500/[0.05] hover:border-rose-400/55'
      }`}
    >
      <input
        ref={consentRef}
        type="checkbox"
        data-field="consent"
        checked={consent}
        onChange={(event) => onConsent(event.target.checked)}
        aria-describedby="setup-consent-text"
        className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-rose-500"
      />
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 text-sm font-semibold text-white">
          <ShieldCheck className="h-4 w-4 text-emerald-300" aria-hidden="true" />
          {CONSENT_TITLE}
        </span>
        <span id="setup-consent-text" className="mt-1 block text-pretty text-[0.8125rem] leading-relaxed text-neutral-200">
          {CONSENT_TEXT}
        </span>
        <span data-field="stop-word" className="mt-1.5 block text-pretty text-xs leading-relaxed text-neutral-300">{STOP_WORD_TEXT}</span>
      </span>
    </label>

    <ul className="flex flex-wrap gap-2" aria-label={SETUP_TEXT.summary}>
      <SummaryChip
        step="players"
        what="người chơi"
        icon={Users}
        text={`${players[0].avatar} ${players[0].display} & ${players[1].avatar} ${players[1].display}`}
        onOpen={onOpen}
      />
      <SummaryChip
        step="levels"
        what="mức độ"
        icon={Flame}
        text={LEVEL_ORDER.filter((level) => levels.includes(level)).map((level) => `${LEVEL_INFO[level].icon} ${LEVEL_INFO[level].name}`).join(', ')}
        onOpen={onOpen}
      />
      <SummaryChip step="style" what="kiểu chơi" icon={Sparkles} field="summary-style" text={describePlayStyle({ playStyle, remix }) || 'Cổ điển'} onOpen={onOpen} />
      <SummaryChip step="style" what="độ dài ván" icon={Hourglass} field="summary-length" text={describeGameLength(gameLength)} onOpen={onOpen} />
      <SummaryChip step="limits" what="giới hạn" icon={HeartHandshake} field="summary-limits" text={describeLimits(limits)} onOpen={onOpen} />
    </ul>

    {/* Choices about this screen and this device, not about the game: folded, with what is on. */}
    <div className="overflow-hidden rounded-xl border border-white/[0.07] bg-black/15">
      <button
        type="button"
        aria-expanded={showPrivate}
        aria-controls="setup-private"
        data-action="toggle-private"
        onClick={onTogglePrivate}
        className={`flex min-h-12 w-full items-center gap-3 p-3 text-left transition-colors hover:bg-white/[0.03] ${FOCUS_RING} focus-visible:ring-offset-0`}
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/[0.05]" aria-hidden="true">
          <Lock className="h-4.5 w-4.5 text-emerald-300" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-white">{PRIVATE_GROUP_TITLE}</span>
          <span data-field="private-summary" className="mt-0.5 block text-[0.8125rem] leading-snug text-neutral-300">
            {describePrivateGroup({ privacyDefault, quickHide, sendMetrics })}
          </span>
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-neutral-300 transition-transform ${showPrivate ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {showPrivate && (
        <div id="setup-private" className="divide-y divide-white/[0.06] border-t border-white/[0.06] bg-black/10">
          <SwitchRow
            field="toggle-privacy"
            icon={<EyeOff className="h-4.5 w-4.5 text-amber-300" />}
            title={PRIVACY_DEFAULT_TITLE}
            description={PRIVACY_DEFAULT_TEXT}
            checked={privacyDefault}
            onChange={onPrivacyDefault}
            tone="bg-amber-500"
          />
          <SwitchRow
            field="toggle-quick-hide"
            icon={<EyeOff className="h-4.5 w-4.5 text-emerald-300" />}
            title={QUICK_HIDE_TITLE}
            description={QUICK_HIDE_TEXT}
            checked={quickHide}
            onChange={onQuickHide}
            tone="bg-emerald-500"
          />
          <SwitchRow
            field="toggle-play-metrics"
            icon={<BarChart3 className="h-4.5 w-4.5 text-sky-300" />}
            title={PLAY_METRICS_TITLE}
            description={PLAY_METRICS_TEXT}
            checked={sendMetrics}
            onChange={onSendMetrics}
            tone="bg-sky-500"
          />
        </div>
      )}
    </div>
  </div>
);
