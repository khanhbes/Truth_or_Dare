import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  BookOpen,
  Ellipsis,
  EyeOff,
  Flag,
  Flame,
  Heart,
  HelpCircle,
  Info,
  Moon,
  Music,
  Pause,
  ShieldCheck,
  Star,
  Vibrate,
  VibrateOff,
  Volume2,
  VolumeX,
  type LucideIcon,
} from 'lucide-react';
import type { JourneyPhase, Player, PlayerIndex } from '../../types';
import {
  DIFFICULTY_STARS,
  POSITION_DIFFICULTY_STARS,
  type JourneyDrawProbabilities,
  type LuxuryDrawProbabilities,
} from '../../utils/progression';
import { DURATION, EASE_OUT } from '../../utils/motionTokens';
import { FOCUS_RING } from './tableStyles';
import { SURPRISE_TEXT, fillSurpriseText } from '../../data/surpriseCopy';
import { toggleDarkRoom, useDarkRoom } from '../../utils/darkRoom';
import {
  describeProgressHint,
  HEAT_HELP_TEXT,
  POSITION_HEAT_HELP_TEXT,
  STAR_EARN_TEXT,
  STAR_HELP_TITLE,
  STAR_USES,
} from '../../data/gameOptions';

interface GameHeaderProps {
  player: Player;
  playerIndex: PlayerIndex;
  round: number;
  targetRounds: number | null;
  journeyPhase: JourneyPhase;
  intimacyPercent: number;
  luxuryPercent: number;
  /** Garments both still wear: at 100% Tim Hồng, what is left before the Position deck. */
  garmentsLeft: number;
  heatLevel: number;
  /** True while the odds belong to the card already on the table. */
  oddsAreForOpenCard: boolean;
  drawProbabilities: JourneyDrawProbabilities;
  luxuryProbabilities: LuxuryDrawProbabilities | null;
  difficultyBoostActive: boolean;
  /** The next completed card counts double. */
  doubleNext: boolean;
  /** Biến tấu: the next card is done blindfolded. */
  blindfoldNext?: boolean;
  /** Biến tấu: the table rule in force, shown in place of the hint under Tim Hồng. */
  tableRule?: { text: string; turnsLeft: number } | null;
  /** Quà & bất ngờ: cards done in a row (Chuỗi lửa); shown from two on. */
  streak?: number;
  locked: boolean;
  isMuted: boolean;
  isMusicOn: boolean;
  /** null: this device does not vibrate. */
  hapticsOn: boolean | null;
  coupleName?: string;
  reduceMotion: boolean;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onToggleHaptics: () => void;
  onOpenRules: () => void;
  onOpenCollection: () => void;
  onOpenSummary: () => void;
  onOpenAccount?: () => void;
  /** One tap and nothing of the game is visible any more. */
  /** Missing when the couple did not turn the Ẩn nhanh button on. */
  onHide?: () => void;
  onPause: () => void;
  onEnd: () => void;
}

interface MenuItem {
  label: string;
  icon: LucideIcon;
  tone: string;
  /** Sound switches work while the cards are moving. */
  always?: boolean;
  /** Set apart at the end of the menu. */
  last?: boolean;
  action: string;
  onSelect: () => void;
}

const chance = (value: number) => `${Math.round(value * 100)}%`;

const ICON_BUTTON = `game-tip relative grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.03] text-neutral-200 transition-colors hover:border-white/30 hover:bg-white/[0.08] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 lg:h-10 lg:w-10 ${FOCUS_RING}`;

/** Closes a popover on an outside press or Escape. */
const useDismiss = (open: boolean, close: () => void) => {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) closeRef.current();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeRef.current();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);
  return ref;
};

/** Turn, journey progress, heat and tools in one bar. */
export const GameHeader: React.FC<GameHeaderProps> = ({
  player,
  playerIndex,
  round,
  targetRounds,
  journeyPhase,
  intimacyPercent,
  luxuryPercent,
  garmentsLeft,
  heatLevel,
  oddsAreForOpenCard,
  drawProbabilities,
  luxuryProbabilities,
  difficultyBoostActive,
  doubleNext,
  blindfoldNext = false,
  tableRule = null,
  streak = 0,
  locked,
  isMuted,
  isMusicOn,
  hapticsOn,
  coupleName,
  reduceMotion,
  onToggleMute,
  onToggleMusic,
  onToggleHaptics,
  onOpenRules,
  onOpenCollection,
  onOpenSummary,
  onOpenAccount,
  onHide,
  onPause,
  onEnd,
}) => {
  const [showOdds, setShowOdds] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const oddsRef = useDismiss(showOdds, () => setShowOdds(false));
  const menuRef = useDismiss(showMenu, () => setShowMenu(false));

  const standard = journeyPhase === 'standard' || journeyPhase === 'position_consent';
  // While the couple decides about the Position deck, the next card is already one of its cards.
  const standardOdds = journeyPhase === 'standard';
  const percent = standard ? intimacyPercent : luxuryPercent;
  const previousRef = useRef({ percent, standard });
  const [gain, setGain] = useState<{ id: number; amount: number } | null>(null);
  useEffect(() => {
    const previous = previousRef.current;
    previousRef.current = { percent, standard };
    const amount = percent - previous.percent;
    if (amount <= 0 || previous.standard !== standard) {
      // The old label's timer was cancelled with the last effect: take it away here.
      setGain(null);
      return;
    }
    const id = Date.now();
    setGain({ id, amount });
    const timeout = window.setTimeout(() => setGain((current) => (current?.id === id ? null : current)), 1600);
    return () => window.clearTimeout(timeout);
  }, [percent, standard]);

  const progressHint = describeProgressHint(
    !standard ? 'position' : journeyPhase === 'position_consent' ? 'consent' : 'standard',
    percent,
    garmentsLeft,
  );
  // "Bịt mắt" and "×2" for the next card: they take the place of the hint.
  const nextCardChips = [
    blindfoldNext && standard ? (
      <span key="blindfold" className="shrink-0 whitespace-nowrap rounded-full bg-amber-300/20 px-2 py-0.5 text-xs font-bold text-amber-100" title="Lá kế tiếp làm khi bịt mắt">
        Bịt mắt lá kế
      </span>
    ) : null,
    doubleNext && standardOdds ? (
      <span key="double" className="shrink-0 whitespace-nowrap rounded-full bg-amber-300/20 px-2 py-0.5 text-xs font-bold text-amber-100" title="Lá hoàn thành kế tiếp cho gấp đôi % Tim Hồng">
        ×2 lá kế
      </span>
    ) : null,
  ].filter(Boolean);
  const finalChance = luxuryProbabilities?.finalCardChance ?? 0;
  const darkRoom = useDarkRoom();
  // Everything but sound, Ẩn nhanh and pause lives here, with words, on every screen size.
  const menuItems: MenuItem[] = [
    { label: isMusicOn ? 'Tắt nhạc nền' : 'Bật nhạc nền', icon: Music, tone: isMusicOn ? 'text-amber-200' : 'text-neutral-300', always: true, action: 'menu-music', onSelect: onToggleMusic },
    ...(hapticsOn === null
      ? []
      : [{ label: hapticsOn ? 'Tắt rung' : 'Bật rung', icon: hapticsOn ? Vibrate : VibrateOff, tone: hapticsOn ? 'text-amber-200' : 'text-neutral-300', always: true, action: 'menu-haptics', onSelect: onToggleHaptics }]),
    { label: darkRoom ? 'Tắt phòng tối' : 'Phòng tối', icon: Moon, tone: darkRoom ? 'text-amber-200' : 'text-neutral-300', always: true, action: 'menu-dark-room', onSelect: toggleDarkRoom },
    { label: 'Cách chơi', icon: HelpCircle, tone: 'text-rose-200', action: 'menu-rules', onSelect: onOpenRules },
    { label: 'Bộ sưu tập', icon: BookOpen, tone: 'text-amber-200', action: 'menu-collection', onSelect: onOpenCollection },
    { label: 'Thống kê ván', icon: BarChart3, tone: 'text-rose-200', action: 'menu-summary', onSelect: onOpenSummary },
    ...(onOpenAccount
      ? [{ label: coupleName ? `Tài khoản · ${coupleName}` : 'Tài khoản', icon: ShieldCheck, tone: 'text-emerald-300', action: 'menu-account', onSelect: onOpenAccount }]
      : []),
    { label: 'Kết thúc ván', icon: Flag, tone: 'text-neutral-200', last: true, action: 'menu-end', onSelect: onEnd },
  ];

  return (
    <header className="game-header">
      <div className="game-header__turn">
        <span className="game-header__avatar" data-player={playerIndex} aria-hidden="true">{player.avatar}</span>
        <div className="min-w-0">
          <p className="game-header__name truncate font-serif-romantic text-lg font-bold leading-tight text-white">{player.name}</p>
          {/* One line: on a 360px phone "· 🔥 12" wrapped and pushed the card down. */}
          <p className="truncate text-xs text-neutral-300">
            Lượt {round}{targetRounds ? ` / ${targetRounds}` : ''}
            {/* Chuỗi lửa (utils/surprises.ts): cards done in a row, from two on. */}
            {streak >= 2 && (
              <span data-field="streak" className="game-header__streak" title={fillSurpriseText(SURPRISE_TEXT.streakLabel, { n: streak })}>
                {' · '}{fillSurpriseText(SURPRISE_TEXT.streakChip, { n: streak })}
              </span>
            )}
          </p>
        </div>
      </div>

      <section className="game-header__progress" aria-label="Hành trình thân mật hai giai đoạn">
        <div className="flex items-center justify-between gap-3">
          <p className="flex min-w-0 items-center gap-2 text-sm font-semibold text-neutral-100">
            <span
              key={gain?.id ?? 'heart'}
              className={`relative grid h-5 w-5 shrink-0 place-items-center ${gain ? 'game-header__beat' : ''}`}
              aria-hidden="true"
            >
              <Heart className={`h-5 w-5 ${standard ? 'fill-rose-500/80 text-rose-300' : 'fill-[#d7b1ff]/40 text-[#f0d7ff]'}`} />
            </span>
            <span className="game-header__label shrink-0">{standard ? 'Tim Hồng' : 'Bộ Tư thế'}</span>
            {tableRule && standard ? (
              <span data-field="table-rule" title={`Luật: ${tableRule.text}`} className="game-header__rule min-w-0 truncate text-xs font-semibold text-amber-100">
                Luật: {tableRule.text}
              </span>
            ) : nextCardChips.length > 0 ? (
              // What the next card brings says more than the hint, and there is no room for both.
              <span className="flex min-w-0 items-center gap-1.5">{nextCardChips}</span>
            ) : (
              <span data-field="progress-hint" className="min-w-0 truncate text-xs font-normal text-neutral-300">
                {progressHint}
              </span>
            )}
          </p>
          <span className="relative shrink-0">
            <AnimatePresence>
              {gain && (
                <motion.span
                  key={gain.id}
                  initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'translateX(6px) scale(0.8)' }}
                  animate={{ opacity: 1, transform: 'translateX(0px) scale(1)' }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: DURATION.slow, ease: EASE_OUT }}
                  // Solid, with a ring of the header's colour: on a phone it sits over the end of the
                  // hint for a moment and covers it cleanly instead of mixing with its letters.
                  className={`pointer-events-none absolute right-full top-0.5 mr-2 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-black shadow-[0_0_0_4px_rgb(24,18,21)] ${standard ? 'bg-[#5a202b] text-rose-50' : 'bg-[#483a50] text-[#f4e8ff]'}`}
                  aria-hidden="true"
                >
                  +{gain.amount}%
                </motion.span>
              )}
            </AnimatePresence>
            {tableRule && standard && (
              <span className="mr-2 whitespace-nowrap rounded-full bg-amber-300/20 px-2 py-0.5 text-xs font-bold text-amber-100" title={`Luật: ${tableRule.text}`}>
                <span className="game-header__rule-left">còn </span>{tableRule.turnsLeft} lượt
              </span>
            )}
            {tableRule && standard && nextCardChips.length > 0 && (
              <span className="mr-2 inline-flex items-center gap-1.5">{nextCardChips}</span>
            )}
            <strong className={`text-lg font-bold tabular-nums ${standard ? 'text-rose-100' : 'text-[#f1d6ff]'}`}>{percent}%</strong>
          </span>
        </div>
        <div className="relative mt-1 h-2.5 overflow-hidden rounded-full border border-white/10 bg-black/40">
          {/* The full-width bars slide in from the left: no layout on the way. */}
          <div
            role="progressbar"
            aria-label={`Tim Hồng ${intimacyPercent} phần trăm`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={intimacyPercent}
            className={`game-header__fill progress-shimmer bg-[#f9a8d4] shadow-[0_0_14px_rgba(249,168,212,.45)] ${standard ? '' : 'opacity-25'}`}
            style={{ transform: `translateX(${intimacyPercent - 100}%)` }}
          />
          {!standard && (
            <div
              role="progressbar"
              aria-label={`Bộ Tư thế ${luxuryPercent} phần trăm`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={luxuryPercent}
              className="game-header__fill luxury-heart-fill bg-[linear-gradient(90deg,#e8a48c,#d7b1ff,#f4e8ff,#cda95c)] shadow-[0_0_20px_rgba(215,177,255,.5)]"
              style={{ transform: `translateX(${luxuryPercent - 100}%)` }}
            />
          )}
        </div>
      </section>

      <div ref={oddsRef} className="game-header__heat">
        {/* One control: the heat meter opens the draw odds. The Position deck starts its own scale (6★–10★), in its own colour. */}
        <button
          type="button"
          onClick={() => setShowOdds((value) => !value)}
          aria-expanded={showOdds}
          aria-controls="game-odds"
          aria-label={`Độ nóng ${standard ? '' : 'Bộ Tư thế '}${heatLevel} trên 5${!standard ? `, Have Sex ${chance(finalChance)}` : difficultyBoostActive ? ', đang tăng khó' : ''}. Xem tỉ lệ rút bài`}
          className={`game-header__heat-button -mx-2 -my-1 rounded-xl px-2 py-1 text-left transition-colors hover:bg-white/[0.06] ${FOCUS_RING}`}
        >
          <span className="flex items-center gap-2" aria-hidden="true">
            <Flame className={`h-4 w-4 ${standard ? 'text-amber-300' : 'text-[#d7b1ff]'}`} aria-hidden="true" />
            <span className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((pip) => (
                <span
                  key={pip}
                  className={`h-1.5 w-3.5 rounded-full ${pip > heatLevel ? 'bg-white/15' : standard ? 'bg-gradient-to-r from-amber-300 to-rose-400' : 'bg-gradient-to-r from-[#d7b1ff] to-[#f0c7a0]'}`}
                />
              ))}
            </span>
          </span>
          <span className="game-header__heat-label mt-1 flex items-center gap-1 whitespace-nowrap text-xs text-neutral-300" aria-hidden="true">
            <Info className="h-3 w-3 shrink-0" aria-hidden="true" />
            {!standard
              ? <>Have Sex <strong className="text-[#f4e8ff]">{chance(finalChance)}</strong></>
              : difficultyBoostActive ? <strong className="text-orange-200">Tăng khó +1</strong> : 'Độ nóng'}
          </span>
        </button>
        <AnimatePresence>
          {showOdds && (
            <motion.div
              id="game-odds"
              role="region"
              aria-label="Tỉ lệ rút bài"
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'translateY(-6px) scale(0.98)' }}
              animate={{ opacity: 1, transform: 'translateY(0px) scale(1)' }}
              exit={{ opacity: 0 }}
              transition={{ duration: DURATION.fast }}
              className="game-header__odds"
            >
              <p className="text-sm font-semibold text-white">Độ nóng</p>
              <p className="mt-1 text-pretty text-xs leading-relaxed text-neutral-300">{standard ? HEAT_HELP_TEXT : POSITION_HEAT_HELP_TEXT}</p>
              <p className="mt-3 text-sm font-semibold text-white">{oddsAreForOpenCard ? 'Tỉ lệ lúc rút lá này' : 'Tỉ lệ của lá kế tiếp'}</p>
              {standardOdds && (
                <dl className="mt-3 grid grid-cols-2 gap-2 text-center">
                  <div className="rounded-xl bg-blue-500/10 py-2"><dt className="text-xs text-blue-200">Sự thật</dt><dd className="text-lg font-bold text-blue-100">{chance(drawProbabilities.types.truth)}</dd></div>
                  <div className="rounded-xl bg-rose-500/10 py-2"><dt className="text-xs text-rose-200">Thử thách</dt><dd className="text-lg font-bold text-rose-100">{chance(drawProbabilities.types.dare)}</dd></div>
                </dl>
              )}
              <dl className="mt-3 grid grid-cols-5 gap-1 text-center">
                {standardOdds
                  ? DIFFICULTY_STARS.map((star) => (
                    <div key={star} className={drawProbabilities.stars[star] <= 0 ? 'opacity-70' : ''}>
                      <dt className="text-xs text-neutral-300">{star}★</dt>
                      <dd className="text-sm font-bold text-amber-200">{chance(drawProbabilities.stars[star])}</dd>
                    </div>
                  ))
                  : POSITION_DIFFICULTY_STARS.map((star) => (
                    <div key={star} className={(luxuryProbabilities?.stars[star] ?? 0) <= 0 ? 'opacity-70' : ''}>
                      <dt className="text-xs text-neutral-300">{star}★</dt>
                      <dd className="text-sm font-bold text-[#ead2ff]">{chance(luxuryProbabilities?.stars[star] ?? 0)}</dd>
                    </div>
                  ))}
              </dl>
              <div data-field="star-help" className="mt-3 border-t border-white/10 pt-3">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-white">
                  <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" aria-hidden="true" />
                  {STAR_HELP_TITLE}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-neutral-300">{STAR_EARN_TEXT}</p>
                <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-neutral-200">
                  {STAR_USES.map((use) => <li key={use} className="flex gap-1.5"><span className="text-amber-300" aria-hidden="true">·</span>{use}</li>)}
                </ul>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="game-header__tools">
        <button type="button" onClick={onToggleMute} aria-label={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'} data-tip={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'} className={ICON_BUTTON}>
          {isMuted ? <VolumeX className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4 text-amber-200" aria-hidden="true" />}
        </button>
        <span className="mx-0.5 hidden h-6 w-px bg-white/12 sm:block" aria-hidden="true" />
        <span data-guide="safety" className="flex items-center gap-[.35rem]">
          {onHide && (
            <button type="button" data-action="hide" onClick={onHide} aria-label="Ẩn nhanh" data-tip="Ẩn nhanh · H" className={ICON_BUTTON}>
              <EyeOff className="h-4 w-4 text-emerald-200" aria-hidden="true" />
            </button>
          )}
          <button type="button" data-action="pause" onClick={onPause} disabled={locked} aria-label="Tạm dừng" data-tip="Tạm dừng · P" className={ICON_BUTTON}>
            <Pause className="h-4 w-4 text-sky-200" aria-hidden="true" />
          </button>
        </span>
        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setShowMenu((open) => !open)}
            aria-expanded={showMenu}
            aria-haspopup="menu"
            aria-label="Thêm: nhạc, phòng tối, luật chơi, thống kê, kết thúc ván"
            data-action="menu"
            className={`flex h-11 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 text-sm font-semibold text-neutral-100 transition-colors hover:border-white/30 hover:bg-white/[0.08] lg:h-10 ${FOCUS_RING}`}
          >
            <Ellipsis className="h-4 w-4" aria-hidden="true" /> <span className="game-header__more-label">Thêm</span>
          </button>
          <AnimatePresence>
            {showMenu && (
              <motion.div
                role="menu"
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'translateY(-6px) scale(0.97)' }}
                animate={{ opacity: 1, transform: 'translateY(0px) scale(1)' }}
                exit={{ opacity: 0 }}
                transition={{ duration: DURATION.fast }}
                className="absolute right-0 top-[calc(100%+8px)] z-[60] w-56 overflow-hidden rounded-2xl border border-white/12 bg-[#171014] p-1.5 shadow-[0_20px_60px_rgba(0,0,0,0.6)]"
              >
                {menuItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.action}
                      type="button"
                      role="menuitem"
                      data-action={item.action}
                      disabled={locked && !item.always}
                      onClick={() => {
                        setShowMenu(false);
                        item.onSelect();
                      }}
                      className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm text-neutral-100 hover:bg-white/[0.06] disabled:opacity-40 ${item.last ? 'mt-1 border-t border-white/10 pt-1 hover:bg-rose-500/10' : ''} ${FOCUS_RING}`}
                    >
                      <Icon className={`h-4 w-4 shrink-0 ${item.tone}`} aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
};
