import React, { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  BookHeart,
  BookOpen,
  Code2,
  Heart,
  HelpCircle,
  LogIn,
  Play,
  ShieldCheck,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameSettings, OutfitConfig, Player } from '../types';
import { describeSetup, REPLAY_TEXT } from '../data/gameOptions';
import { HOME_HIGHLIGHTS, HOME_TEXT } from '../data/homeGuide';
import { RULES_GUIDE_TEXT, type GuideTone } from '../data/rulesGuide';
import { ConsentCheck } from './ConsentCheck';
import { soundEngine } from '../utils/audio';
import { EASE_OUT } from '../utils/motionTokens';
import { DEFAULT_OUTFITS } from '../utils/wardrobe';
import type { SavedGameSession } from '../utils/gameSession';
import { AdminModeButton } from './AdminModeButton';
import { ConfirmDialog } from './ConfirmDialog';
import { GUIDE_ICONS } from './rules/RuleBlocks';
import { IntroStage } from './intro/IntroStage';

interface IntroScreenProps {
  mode: 'player' | 'developer';
  coupleName?: string;
  unlockedCount?: number;
  onOpenLogin?: () => void;
  onOpenAccountModal?: () => void;
  onStart: () => void;
  onOpenCollection: () => void;
  onOpenRules: () => void;
  /** An unfinished game kept on this device. */
  savedGame?: SavedGameSession | null;
  onResume?: () => void;
  onDiscardSavedGame?: () => void;
  /** Evenings the couple kept on this device. */
  journalCount?: number;
  onOpenJournal?: () => void;
  /** The last setup, once a game was started from Setup: offers playing again without it. */
  lastSetup?: { player1: Player; player2: Player; settings: GameSettings } | null;
  onQuickStart?: () => void;
  /** The clothes of the two on the stage: those of their last Setup. */
  outfits?: readonly [OutfitConfig, OutfitConfig];
  /** A dialog covers the screen: the stage stops. */
  covered?: boolean;
}

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200';
/** The buttons of the header: one look for all of them. */
const PILL = `flex min-h-11 items-center gap-2 rounded-full border px-3 text-sm transition-colors ${FOCUS}`;
const PILL_PLAIN = `${PILL} border-white/15 bg-white/[0.04] text-neutral-100 hover:border-white/35`;
const PILL_ACCOUNT = `${PILL} border-amber-200/45 bg-amber-950/30 font-semibold text-amber-50 hover:border-amber-100`;

/* Full class names, so Tailwind finds them. */
const HIGHLIGHT_TONES: Record<GuideTone, string> = {
  rose: 'text-rose-300',
  amber: 'text-amber-300',
  violet: 'text-violet-300',
  emerald: 'text-emerald-300',
  sky: 'text-sky-300',
  blue: 'text-blue-300',
  gold: 'text-yellow-200',
  neutral: 'text-neutral-300',
};

/**
 * The first screen: a header (music on the left; Bộ sưu tập and the account on the right), the
 * stage (components/intro: the two of them, the deck, Tim Hồng, under a warm light) and the
 * words: the name, one line, three highlights, then the main button, or the card of a game to
 * resume, or "Chơi như lần trước". On a phone the stage sits above the words; on a wide window
 * beside them (index.css, .intro-screen).
 */
export const IntroScreen: React.FC<IntroScreenProps> = ({
  mode,
  coupleName,
  unlockedCount,
  onOpenLogin,
  onOpenAccountModal,
  onStart,
  onOpenCollection,
  onOpenRules,
  savedGame = null,
  onResume,
  onDiscardSavedGame,
  journalCount = 0,
  onOpenJournal,
  lastSetup = null,
  onQuickStart,
  outfits = DEFAULT_OUTFITS,
  covered = false,
}) => {
  const reduceMotion = useReducedMotion();
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [isMusicOn, setIsMusicOn] = useState(soundEngine.isMusicOn());
  const isPlayer = mode === 'player';
  const [consent, setConsent] = useState(false);
  const [consentAttention, setConsentAttention] = useState(false);
  const consentRef = useRef<HTMLInputElement>(null);
  const replay = isPlayer && lastSetup && onQuickStart ? lastSetup : null;

  const handleQuickStart = () => {
    if (!consent) {
      setConsentAttention(true);
      consentRef.current?.focus();
      return;
    }
    soundEngine.playCardFlip();
    onQuickStart?.();
  };

  const handleToggleMusic = () => setIsMusicOn(soundEngine.toggleBackgroundMusic());

  return (
    <div className="intro-screen" data-card={savedGame ? 'saved' : replay ? 'replay' : undefined}>
      <header className="intro-screen__header">
        <button
          type="button"
          onClick={handleToggleMusic}
          aria-pressed={isMusicOn}
          aria-label={isMusicOn ? 'Tắt nhạc nền' : 'Bật nhạc nền'}
          className={`${PILL_PLAIN} shrink-0`}
        >
          {isMusicOn ? <Volume2 className="h-4 w-4 text-amber-300" aria-hidden="true" /> : <VolumeX className="h-4 w-4 text-neutral-300" aria-hidden="true" />}
          <span className="hidden sm:inline">{isMusicOn ? 'Nhạc: bật' : 'Nhạc: tắt'}</span>
        </button>

        <div className="intro-screen__header-end">
          <button
            type="button"
            onClick={onOpenCollection}
            aria-label="Bộ sưu tập"
            className={`${PILL_PLAIN} shrink-0 whitespace-nowrap`}
          >
            <BookOpen className="h-4 w-4 text-amber-300" aria-hidden="true" />
            <span className="hidden min-[420px]:inline">Bộ sưu tập</span>
          </button>

          {coupleName ? (
            <button
              type="button"
              onClick={onOpenAccountModal}
              title="Tài khoản của hai bạn"
              className={`${PILL_ACCOUNT} min-w-0 sm:px-4`}
            >
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
              <span className="min-w-0 max-w-[110px] truncate min-[400px]:max-w-[150px] sm:max-w-[200px]">{coupleName}</span>
              {typeof unlockedCount === 'number' && (
                <span className="whitespace-nowrap rounded-full bg-amber-200/15 px-2 py-0.5 text-xs font-bold tabular-nums text-amber-100">
                  {unlockedCount} lá
                </span>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenLogin}
              className={`${PILL_ACCOUNT} px-4`}
            >
              <LogIn className="h-4 w-4 text-amber-200" aria-hidden="true" />
              <span>Đăng nhập</span>
            </button>
          )}
        </div>

        {!isPlayer && (
          <div className="mx-auto flex w-full max-w-xs basis-full items-center justify-between rounded-full border border-amber-300/25 bg-black/25 px-3 py-1.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-100"><Code2 className="h-3.5 w-3.5" aria-hidden="true" /> Quản trị nội dung</span>
            <a href="/" className={`rounded-full px-2 py-1 text-neutral-300 transition-colors hover:text-white ${FOCUS}`}>Xem trang chơi</a>
          </div>
        )}
      </header>

      <div className="intro-screen__main">
        <IntroStage outfits={outfits} paused={covered} className="intro-screen__stage" />

        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'translateY(14px)' }}
          animate={reduceMotion ? { opacity: 1 } : { opacity: 1, transform: 'translateY(0px)' }}
          transition={{ duration: reduceMotion ? 0.12 : 0.7, ease: EASE_OUT }}
          className="intro-screen__copy"
        >
          <h1 className="intro-screen__title title-shimmer serif-title">Truth or Dare</h1>
          <p className="intro-screen__tagline serif-title">{HOME_TEXT.tagline}</p>

          {isPlayer ? (
            <ul className="intro-screen__highlights" aria-label={HOME_TEXT.highlights}>
              {HOME_HIGHLIGHTS.map((item) => {
                const Icon = GUIDE_ICONS[item.icon];
                return (
                  <li key={item.label} className="intro-screen__highlight">
                    <Icon className={`h-[1.1em] w-[1.1em] shrink-0 ${HIGHLIGHT_TONES[item.tone]}`} aria-hidden="true" />
                    {item.label}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="intro-screen__lead">
              Quản lý toàn bộ nội dung, xem trước thẻ khóa và chỉnh sửa bộ bài dành cho người chơi.
            </p>
          )}

          {savedGame ? (
            <section aria-label="Ván đang chơi dở" className="w-full max-w-sm rounded-3xl border border-amber-200/30 bg-[#170d12]/90 p-5 text-left">
              <p className="text-sm font-semibold text-amber-100">Ván đang chơi dở</p>
              <p className="mt-1 text-base text-neutral-100">
                {savedGame.player1.avatar} {savedGame.player1.name} & {savedGame.player2.name} {savedGame.player2.avatar}
              </p>
              <p className="mt-1 text-sm tabular-nums text-neutral-300">
                Lượt {savedGame.currentRound}
                {' · '}
                {savedGame.journeyPhase === 'standard' || savedGame.journeyPhase === 'position_consent'
                  ? `Tim Hồng ${savedGame.intimacyPercent}%`
                  : `Bộ Tư thế ${savedGame.luxuryIntimacyPercent}%`}
                {' · '}
                lưu lúc {new Date(savedGame.savedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
              </p>
              <motion.button
                type="button"
                whileTap={reduceMotion ? undefined : { scale: 0.98 }}
                onClick={() => {
                  soundEngine.playCardFlip();
                  onResume?.();
                }}
                className={`btn-shine mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-gold-gradient px-6 text-base font-semibold text-neutral-900 shadow-[0_0_25px_rgba(212,175,55,0.4)] ${FOCUS}`}
              >
                <Play className="h-5 w-5 fill-neutral-900" aria-hidden="true" />
                Tiếp tục ván
              </motion.button>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onStart}
                  className={`min-h-11 rounded-full border border-white/20 bg-white/[0.05] px-3 text-sm font-medium text-neutral-100 transition-colors hover:border-white/40 ${FOCUS}`}
                >
                  Chơi ván mới
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDiscard(true)}
                  className={`flex min-h-11 items-center justify-center gap-1.5 rounded-full px-3 text-sm text-neutral-300 transition-colors hover:text-rose-200 ${FOCUS}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" /> Bỏ ván này
                </button>
              </div>
              <p className="mt-2 text-xs text-neutral-300">Ván mới sẽ thay ván đang lưu khi hai bạn vào bàn.</p>
            </section>
          ) : replay ? (
            <section aria-label={REPLAY_TEXT.title} data-action="replay-card" className="w-full max-w-sm rounded-3xl border border-amber-200/30 bg-[#170d12]/90 p-5 text-left">
              <p className="text-sm font-semibold text-amber-100">{REPLAY_TEXT.title}</p>
              <p className="mt-1 text-base text-neutral-100">
                {replay.player1.avatar} {replay.player1.name} & {replay.player2.name} {replay.player2.avatar}
              </p>
              <p className="mt-1 text-sm text-neutral-300">{describeSetup(replay.settings)}</p>
              <div className="mt-3">
                <ConsentCheck
                  ref={consentRef}
                  compact
                  checked={consent}
                  attention={consentAttention && !consent}
                  onChange={(checked) => {
                    setConsent(checked);
                    if (checked) setConsentAttention(false);
                  }}
                />
              </div>
              <motion.button
                type="button"
                data-action="replay-start"
                whileTap={reduceMotion ? undefined : { scale: 0.98 }}
                onClick={handleQuickStart}
                aria-describedby={consentAttention && !consent ? 'replay-missing' : undefined}
                className={`btn-shine mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-gold-gradient px-6 text-base font-semibold text-neutral-900 transition-[filter,opacity] ${consent ? 'shadow-[0_0_25px_rgba(212,175,55,0.4)]' : 'opacity-85 saturate-50'} ${FOCUS}`}
              >
                <Play className="h-5 w-5 fill-neutral-900" aria-hidden="true" />
                {REPLAY_TEXT.start}
              </motion.button>
              {consentAttention && !consent && (
                <p id="replay-missing" role="status" className="mt-1.5 text-center text-xs text-rose-200">{REPLAY_TEXT.missing}</p>
              )}
              <button
                type="button"
                data-action="replay-change"
                onClick={onStart}
                className={`mt-2 min-h-11 w-full rounded-full border border-white/20 bg-white/[0.05] px-3 text-sm font-medium text-neutral-100 transition-colors hover:border-white/40 ${FOCUS}`}
              >
                {REPLAY_TEXT.change}
              </button>
            </section>
          ) : (
            <motion.button
              type="button"
              data-action="intro-start"
              whileHover={reduceMotion ? undefined : { scale: 1.04 }}
              whileTap={reduceMotion ? undefined : { scale: 0.98 }}
              onClick={() => {
                soundEngine.playCardFlip();
                onStart();
              }}
              className={`btn-shine group flex min-h-14 items-center gap-3 rounded-full bg-gold-gradient px-10 text-lg font-semibold text-neutral-900 shadow-[0_0_25px_rgba(212,175,55,0.4)] transition-shadow duration-300 hover:shadow-[0_0_35px_rgba(255,107,157,0.6)] ${FOCUS}`}
            >
              {isPlayer ? <Play className="h-5 w-5 fill-neutral-900" aria-hidden="true" /> : <Code2 className="h-5 w-5" aria-hidden="true" />}
              <span>{isPlayer ? HOME_TEXT.start : 'Mở trình quản lý'}</span>
              <Heart className="h-5 w-5 fill-rose-900 text-rose-900" aria-hidden="true" />
            </motion.button>
          )}

          {confirmDiscard && (
            <ConfirmDialog
              icon={<Trash2 className="h-5 w-5" />}
              title="Bỏ ván đang lưu?"
              description="Ván này sẽ bị xóa khỏi máy. Lá đã mở vẫn được giữ."
              confirmLabel="Bỏ ván"
              cancelLabel="Giữ lại"
              onCancel={() => setConfirmDiscard(false)}
              onConfirm={() => {
                setConfirmDiscard(false);
                onDiscardSavedGame?.();
              }}
            />
          )}

          <div className="intro-screen__links">
            <button
              type="button"
              onClick={() => {
                soundEngine.playTick();
                onOpenRules();
              }}
              className={`flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-medium text-neutral-200 transition-colors hover:bg-white/[0.05] hover:text-rose-100 ${FOCUS}`}
            >
              <HelpCircle className="h-4 w-4 text-rose-300" aria-hidden="true" />
              <span>{RULES_GUIDE_TEXT.title}</span>
            </button>
            {isPlayer && journalCount > 0 && (
              <button
                type="button"
                data-action="journal"
                onClick={() => {
                  soundEngine.playTick();
                  onOpenJournal?.();
                }}
                className={`flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-medium text-neutral-200 transition-colors hover:bg-white/[0.05] hover:text-rose-100 ${FOCUS}`}
              >
                <BookHeart className="h-4 w-4 text-amber-200" aria-hidden="true" />
                <span>Nhật ký · {journalCount}</span>
              </button>
            )}
          </div>
        </motion.div>
      </div>

      <footer className="intro-screen__footer">
        {isPlayer && (
          <p className="text-sm text-neutral-300">
            <strong className="font-semibold text-rose-200">18+</strong> · {HOME_TEXT.adult}
          </p>
        )}
        {isPlayer && <AdminModeButton quiet />}
      </footer>
    </div>
  );
};
