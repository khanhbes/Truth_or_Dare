import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Heart, HelpCircle, Play, ShieldCheck } from 'lucide-react';
import { CardLevel, ExcludablePositionFamily, GameLength, GameLimits, GameSettings, OutfitConfig, Player, PlayStyle, RemixOptions } from '../types';
import { SETUP_TERMS_TEXT } from '../data/gameOptions';
import { SETUP_STEPS, SETUP_TEXT } from '../data/setupGuide';
import { splitEmphasis } from '../data/rulesGuide';
import { isPlayMetricsOff, setPlayMetricsOff } from '../utils/playMetrics';
import { deviceStorage } from '../utils/deviceStorage';
import { soundEngine } from '../utils/audio';
import { EXCLUDABLE_POSITION_FAMILIES, hydrateGameLimits, hydrateRemixOptions } from '../utils/wardrobe';
import { SetupArt } from './setup/SetupArt';
import { SetupSteps } from './setup/SetupSteps';
import {
  FOCUS_RING,
  LEVEL_ORDER,
  LevelsPage,
  LimitsPage,
  PlayersPage,
  ReadyPage,
  StylePage,
  type SetupPlayer,
} from './setup/SetupPages';

/**
 * Setup, in five short pages (data/setupGuide.ts): the players, the levels, the limits, how to
 * play, then a last look with the 18+ tick. Each page is led by a picture that answers to its
 * choices, so the words stay few. A step bar on top opens any page; the buttons at the bottom
 * stay in reach on phones. GAMEPLAY_VA_LOGIC.md 3.2g.
 */

interface SetupScreenProps {
  initialPlayer1: Player;
  initialPlayer2: Player;
  initialSettings: GameSettings;
  coupleName?: string;
  unlockedCount?: number;
  onOpenAccountModal?: () => void;
  onLogout?: () => void;
  onBack: () => void;
  onOpenRules: () => void;
  onStartGame: (p1: Player, p2: Player, settings: GameSettings) => void;
}

const cloneOutfitConfig = (outfit: OutfitConfig): OutfitConfig => ({
  presentation: outfit.presentation,
  garments: { ...outfit.garments },
});

const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const scrollToElement = (element: Element | null, block: ScrollLogicalPosition = 'start') => {
  element?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block });
};

export const SetupScreen: React.FC<SetupScreenProps> = ({
  initialPlayer1,
  initialPlayer2,
  initialSettings,
  coupleName,
  unlockedCount,
  onOpenAccountModal,
  onBack,
  onOpenRules,
  onStartGame,
}) => {
  const [p1Name, setP1Name] = useState(initialPlayer1.name || 'Anh');
  const [p1Avatar, setP1Avatar] = useState(initialPlayer1.avatar || '👨‍💼');
  const [p2Name, setP2Name] = useState(initialPlayer2.name || 'Em');
  const [p2Avatar, setP2Avatar] = useState(initialPlayer2.avatar || '👩‍💼');
  /** The names as last left: the bubbles over the figures pop when one changes, not at every key. */
  const [leftNames, setLeftNames] = useState<[string, string]>(() => [
    (initialPlayer1.name || 'Anh').trim(),
    (initialPlayer2.name || 'Em').trim(),
  ]);

  const [selectedLevels, setSelectedLevels] = useState<CardLevel[]>(initialSettings.levels);
  const [privacyDefault, setPrivacyDefault] = useState<boolean>(initialSettings.privacyDefault);
  const [drawMode, setDrawMode] = useState<'random' | 'choose'>(initialSettings.drawMode);
  const [outfits, setOutfits] = useState<[OutfitConfig, OutfitConfig]>(() => [
    cloneOutfitConfig(initialSettings.outfits[0]),
    cloneOutfitConfig(initialSettings.outfits[1]),
  ]);
  const [penaltyClothingEnabled, setPenaltyClothingEnabled] = useState(initialSettings.penaltyClothingEnabled);
  const [quickHide, setQuickHide] = useState(initialSettings.quickHide === true);
  // Quà & bất ngờ: on unless the couple turned it off.
  const [surprises, setSurprises] = useState(initialSettings.surprises !== false);
  // A choice for this device, kept at once: not part of the game's settings.
  const [sendMetrics, setSendMetrics] = useState(() => !isPlayMetricsOff(deviceStorage()));
  const changeSendMetrics = (on: boolean) => {
    setSendMetrics(on);
    setPlayMetricsOff(deviceStorage(), !on);
  };
  const [gameLength, setGameLength] = useState<GameLength>(initialSettings.gameLength ?? 'standard');
  // Cổ điển unless the couple picked Biến tấu last time.
  const [playStyle, setPlayStyle] = useState<PlayStyle>(initialSettings.playStyle === 'remix' ? 'remix' : 'classic');
  const [remix, setRemix] = useState<RemixOptions>(() => hydrateRemixOptions(initialSettings.remix));
  const [limits, setLimits] = useState<GameLimits>(() => hydrateGameLimits(initialSettings.limits));
  // Che lá, Ẩn nhanh and Gửi số liệu sit folded in one row; the summary says what is on.
  const [showPrivate, setShowPrivate] = useState(false);
  const toggleFamily = (family: ExcludablePositionFamily) => setLimits((current) => ({
    ...current,
    excludedPositionFamilies: EXCLUDABLE_POSITION_FAMILIES.filter((candidate) =>
      candidate === family ? !current.excludedPositionFamilies.includes(candidate) : current.excludedPositionFamilies.includes(candidate)),
  }));
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  /** Whose clothes are open on the first page, if anyone's. */
  const [editingOutfit, setEditingOutfit] = useState<0 | 1 | null>(null);

  /** The page showing, and which way it came in from (1 next, -1 back, 0 the first one). */
  const [[stepIndex, direction], setPage] = useState<[number, -1 | 0 | 1]>([0, 0]);
  /** The furthest page reached: the step bar ticks the ones before it. */
  const [furthest, setFurthest] = useState(0);
  const step = SETUP_STEPS[stepIndex];
  const last = stepIndex === SETUP_STEPS.length - 1;

  const [touched, setTouched] = useState<{ p1: boolean; p2: boolean }>({ p1: false, p2: false });
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [levelNotice, setLevelNotice] = useState<CardLevel | null>(null);

  const p1InputRef = useRef<HTMLInputElement>(null);
  const p2InputRef = useRef<HTMLInputElement>(null);
  const consentRef = useRef<HTMLInputElement>(null);
  const consentBoxRef = useRef<HTMLLabelElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const levelNoticeTimer = useRef<number | undefined>(undefined);
  /** Set once a page was turned: the first page does not take the focus when the screen opens. */
  const turned = useRef(false);

  const p1Display = p1Name.trim() || 'Người chơi 1';
  const p2Display = p2Name.trim() || 'Người chơi 2';
  const sameNames = Boolean(p1Name.trim()) && p1Name.trim().toLocaleLowerCase('vi') === p2Name.trim().toLocaleLowerCase('vi');
  const nameErrors = {
    p1: !p1Name.trim() ? SETUP_TEXT.nameEmpty : null,
    p2: !p2Name.trim() ? SETUP_TEXT.nameEmpty : sameNames ? SETUP_TEXT.nameSame : null,
  };
  const playersReady = !nameErrors.p1 && !nameErrors.p2;
  const missing = [
    !playersReady ? SETUP_TEXT.missingNames : null,
    !consentConfirmed ? SETUP_TEXT.missingConsent : null,
  ].filter(Boolean) as string[];
  const ready = missing.length === 0;
  const garmentCounts = outfits.map((outfit) => Object.keys(outfit.garments).length);

  useEffect(() => () => window.clearTimeout(levelNoticeTimer.current), []);

  // A new page: the focus goes to its title (so a screen reader starts there) and the screen to the top.
  useEffect(() => {
    if (!turned.current) return;
    headingRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [stepIndex]);

  /** Shows what is wrong with the names and puts the cursor where it is. */
  const pointAtNames = () => {
    setTouched({ p1: true, p2: true });
    setEditingOutfit(null);
    // After the clothes close, the name fields are back on the page.
    window.setTimeout(() => {
      const input = nameErrors.p1 ? p1InputRef.current : p2InputRef.current;
      scrollToElement(input, 'center');
      input?.focus({ preventScroll: true });
    }, 0);
  };

  /** Opens page `to`. The first page keeps the couple until both names are fine. */
  const goTo = (to: number) => {
    if (to === stepIndex || to < 0 || to >= SETUP_STEPS.length) return;
    if (stepIndex === 0 && !playersReady) {
      pointAtNames();
      return;
    }
    turned.current = true;
    setEditingOutfit(null);
    setPage([to, to > stepIndex ? 1 : -1]);
    setFurthest((current) => Math.max(current, to));
  };

  const toggleLevel = (lvl: CardLevel) => {
    if (selectedLevels.includes(lvl)) {
      if (selectedLevels.length === 1) {
        // Keep at least one level; say why instead of silently ignoring the tap.
        setLevelNotice(lvl);
        window.clearTimeout(levelNoticeTimer.current);
        levelNoticeTimer.current = window.setTimeout(() => setLevelNotice(null), 2600);
        return;
      }
      soundEngine.playTick();
      setSelectedLevels(selectedLevels.filter((l) => l !== lvl));
    } else {
      soundEngine.playTick();
      setSelectedLevels(LEVEL_ORDER.filter((l) => l === lvl || selectedLevels.includes(l)));
    }
    setLevelNotice(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!last) {
      goTo(stepIndex + 1);
      return;
    }
    setSubmitAttempted(true);
    if (nameErrors.p1 || nameErrors.p2) {
      turned.current = true;
      setTouched({ p1: true, p2: true });
      setPage([0, -1]);
      return;
    }
    if (!consentConfirmed) {
      scrollToElement(consentBoxRef.current, 'center');
      consentRef.current?.focus({ preventScroll: true });
      return;
    }
    soundEngine.playCardFlip();
    const p1: Player = {
      name: p1Name.trim(),
      avatar: p1Avatar,
      color: '#FF6B9D',
      completedCount: 0,
      skippedCount: 0,
    };
    const p2: Player = {
      name: p2Name.trim(),
      avatar: p2Avatar,
      color: '#D4AF37',
      completedCount: 0,
      skippedCount: 0,
    };
    const settings: GameSettings = {
      levels: selectedLevels,
      roundsMode: 'unlimited',
      targetRounds: initialSettings.targetRounds,
      privacyDefault,
      drawMode,
      outfits,
      penaltyClothingEnabled,
      gameLength,
      limits,
      quickHide,
      playStyle,
      remix,
      surprises,
    };
    onStartGame(p1, p2, settings);
  };

  const leaveName = (who: 0 | 1) => {
    setTouched((current) => ({ ...current, [who === 0 ? 'p1' : 'p2']: true }));
    const name = (who === 0 ? p1Name : p2Name).trim();
    setLeftNames((current) => {
      if (current[who] === name) return current;
      const next: [string, string] = [current[0], current[1]];
      next[who] = name;
      return next;
    });
  };

  const players: [SetupPlayer, SetupPlayer] = [
    {
      id: 'p1',
      inputId: 'setup-p1-name',
      label: 'Người chơi 1',
      display: p1Display,
      dot: 'bg-rose-400',
      tone: 'rose',
      focus: 'focus:border-rose-400',
      avatar: p1Avatar,
      setAvatar: setP1Avatar,
      name: p1Name,
      setName: setP1Name,
      onNameBlur: () => leaveName(0),
      // Enter moves on to the next name.
      onNameEnter: () => p2InputRef.current?.focus(),
      inputRef: p1InputRef,
      error: (touched.p1 || submitAttempted) ? nameErrors.p1 : null,
      garments: garmentCounts[0],
    },
    {
      id: 'p2',
      inputId: 'setup-p2-name',
      label: 'Người chơi 2',
      display: p2Display,
      dot: 'bg-amber-400',
      tone: 'amber',
      focus: 'focus:border-amber-400',
      avatar: p2Avatar,
      setAvatar: setP2Avatar,
      name: p2Name,
      setName: setP2Name,
      onNameBlur: () => leaveName(1),
      // Enter on the second name turns the page, as "Tiếp" does.
      onNameEnter: () => {
        leaveName(1);
        goTo(1);
      },
      inputRef: p2InputRef,
      error: (touched.p2 || submitAttempted) ? nameErrors.p2 : null,
      garments: garmentCounts[1],
    },
  ];

  const lead = step.id === 'levels' ? (
    <p data-field="setup-terms" className="mx-auto mt-1.5 flex max-w-md items-start justify-center gap-2 text-pretty text-[0.8125rem] leading-relaxed text-neutral-300">
      <Heart className="mt-0.5 h-3.5 w-3.5 shrink-0 fill-rose-400/70 text-rose-300" aria-hidden="true" />
      <span className="text-left">
        {splitEmphasis(SETUP_TERMS_TEXT).map((part, index) => (part.strong
          ? <strong key={index} className="font-semibold text-rose-100">{part.text}</strong>
          : <React.Fragment key={index}>{part.text}</React.Fragment>))}
      </span>
    </p>
  ) : (
    <p className="mx-auto mt-1 max-w-md text-pretty text-[0.8125rem] leading-relaxed text-neutral-300">
      {step.id === 'players' && editingOutfit !== null ? SETUP_TEXT.outfitLimit : step.lead}
    </p>
  );

  const page = (() => {
    switch (step.id) {
      case 'players':
        return (
          <PlayersPage
            players={players}
            outfits={outfits}
            editing={editingOutfit}
            onEditOutfit={setEditingOutfit}
            onOutfitChange={(who, next) => setOutfits((current) => (who === 0 ? [next, current[1]] : [current[0], next]))}
            onCloseEditor={() => setEditingOutfit(null)}
          />
        );
      case 'levels':
        return <LevelsPage levels={selectedLevels} notice={levelNotice} onToggle={toggleLevel} labelledBy="setup-page-title" />;
      case 'limits':
        return (
          <LimitsPage
            limits={limits}
            onToggleFamily={toggleFamily}
            onKeepUnderwear={(keepUnderwear) => setLimits((current) => ({ ...current, keepUnderwear }))}
            penaltyClothing={penaltyClothingEnabled}
            onPenaltyClothing={setPenaltyClothingEnabled}
            labelledBy="setup-page-title"
          />
        );
      case 'style':
        return (
          <StylePage
            playStyle={playStyle}
            onPlayStyle={setPlayStyle}
            remix={remix}
            onRemix={setRemix}
            gameLength={gameLength}
            onGameLength={setGameLength}
            drawMode={drawMode}
            onDrawMode={setDrawMode}
            surprises={surprises}
            onSurprises={setSurprises}
          />
        );
      case 'ready':
        return (
          <ReadyPage
            players={players}
            levels={selectedLevels}
            playStyle={playStyle}
            remix={remix}
            gameLength={gameLength}
            limits={limits}
            onOpen={(id) => goTo(SETUP_STEPS.findIndex((item) => item.id === id))}
            privacyDefault={privacyDefault}
            onPrivacyDefault={setPrivacyDefault}
            quickHide={quickHide}
            onQuickHide={setQuickHide}
            sendMetrics={sendMetrics}
            onSendMetrics={changeSendMetrics}
            showPrivate={showPrivate}
            onTogglePrivate={() => setShowPrivate((open) => !open)}
            consent={consentConfirmed}
            onConsent={setConsentConfirmed}
            attention={submitAttempted && !consentConfirmed}
            consentRef={consentRef}
            consentBoxRef={consentBoxRef}
          />
        );
      default:
        return null;
    }
  })();

  return (
    // data-motion-paused: the figures here keep still between the moments the pictures answer.
    // At least a screen tall, so the buttons sit at the bottom even when a page is short.
    <div className="setup-wizard relative z-10 flex min-h-[100svh] flex-col text-white" data-motion-paused="">
      <div className="mx-auto w-full max-w-3xl px-4 pt-4 lg:max-w-5xl">
        <header className="mb-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            data-action="setup-leave"
            className={`-ml-2 flex min-h-11 items-center gap-2 justify-self-start rounded-xl px-2 text-sm text-neutral-200 transition-colors hover:bg-white/[0.05] hover:text-white ${FOCUS_RING}`}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span className="max-[359px]:sr-only">{SETUP_TEXT.back}</span>
          </button>

          <h2 className="serif-title text-xl font-bold text-[#e3c05a] sm:text-2xl">{SETUP_TEXT.heading}</h2>

          <div className="flex items-center gap-2 justify-self-end">
            {coupleName && (
              <button
                type="button"
                onClick={onOpenAccountModal}
                className={`hidden min-h-10 items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-950/60 px-3 text-xs text-emerald-200 transition-colors hover:border-emerald-300 hover:text-white sm:flex ${FOCUS_RING}`}
                title="Tài khoản của hai bạn"
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                <span className="max-w-[120px] truncate">{coupleName}</span>
                {typeof unlockedCount === 'number' && (
                  <span className="text-xs font-bold tabular-nums text-emerald-200">{unlockedCount} lá</span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenRules}
              data-action="open-rules"
              className={`flex min-h-10 items-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-950/30 px-3 text-sm text-rose-200 transition-all hover:border-rose-400/55 hover:bg-rose-500/10 hover:text-rose-50 ${FOCUS_RING}`}
            >
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
              <span>Luật chơi</span>
            </button>
          </div>
        </header>

        <SetupSteps current={stepIndex} furthest={furthest} onOpen={goTo} />
      </div>

      <form onSubmit={handleSubmit} noValidate className="flex flex-1 flex-col">
        <section
          key={step.id}
          aria-labelledby="setup-page-title"
          data-page={step.id}
          data-from={direction === 0 ? 'none' : direction > 0 ? 'next' : 'back'}
          className="setup-page mx-auto w-full max-w-3xl flex-1 px-4 pb-2 lg:grid lg:max-w-5xl lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start lg:gap-8"
        >
          <div className="text-center lg:sticky lg:top-4">
            {/* While the clothes are open on a phone, their own figure leads the page instead. */}
            <div className={editingOutfit !== null ? 'max-lg:hidden' : undefined}>
              <SetupArt
                step={step.id}
                players={[
                  { name: p1Display, avatar: p1Avatar, outfit: outfits[0], bubbleKey: `${p1Avatar}|${leftNames[0]}` },
                  { name: p2Display, avatar: p2Avatar, outfit: outfits[1], bubbleKey: `${p2Avatar}|${leftNames[1]}` },
                ]}
                levels={selectedLevels}
                limits={limits}
                playStyle={playStyle}
                remix={remix}
                gameLength={gameLength}
                drawMode={drawMode}
                consent={consentConfirmed}
                editing={editingOutfit}
                onEditOutfit={setEditingOutfit}
              />
            </div>
            <h3
              id="setup-page-title"
              ref={headingRef}
              tabIndex={-1}
              className="mt-3 font-serif-romantic text-xl font-bold text-white focus:outline-none sm:text-2xl"
            >
              {step.title}
            </h3>
            {lead}
          </div>
          <div className="mt-4 lg:mt-0">{page}</div>
        </section>

        <div className="setup-footer">
          <div className="mx-auto w-full max-w-3xl px-4 lg:max-w-5xl">
            <div className="mx-auto flex max-w-xl items-center gap-2 lg:mr-0 lg:max-w-[calc(100%-24rem)]">
              {stepIndex > 0 && (
                <button
                  type="button"
                  data-action="setup-back"
                  aria-label={SETUP_TEXT.back}
                  onClick={() => goTo(stepIndex - 1)}
                  className={`grid h-12 w-12 shrink-0 place-items-center rounded-full border border-white/20 bg-[#1b1016] text-neutral-100 transition-colors hover:border-white/40 ${FOCUS_RING}`}
                >
                  <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                </button>
              )}
              {last ? (
                <button
                  type="submit"
                  data-action="setup-start"
                  className={`btn-shine flex min-h-12 flex-1 items-center justify-center gap-2.5 rounded-full bg-gold-gradient px-6 text-lg font-semibold text-neutral-950 transition-all ${FOCUS_RING} ${
                    ready ? 'shadow-[0_0_25px_rgba(212,175,55,0.4)] hover:shadow-[0_0_35px_rgba(255,107,157,0.55)]' : 'opacity-85 saturate-50'
                  }`}
                >
                  <Play className="h-5 w-5 fill-neutral-950" aria-hidden="true" />
                  <span>{SETUP_TEXT.start}</span>
                </button>
              ) : (
                <button
                  type="button"
                  data-action="setup-next"
                  onClick={() => goTo(stepIndex + 1)}
                  className={`flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-gold-gradient px-6 text-base font-semibold text-neutral-950 shadow-[0_0_20px_rgba(212,175,55,0.3)] ${FOCUS_RING}`}
                >
                  <span>{SETUP_TEXT.next}</span>
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </button>
              )}
            </div>
            {last && (
              <p
                className={`mx-auto mt-1.5 max-w-xl text-center text-[0.8125rem] lg:mr-0 lg:max-w-[calc(100%-24rem)] ${ready ? 'text-neutral-300' : 'text-rose-200'}`}
                aria-live="polite"
              >
                {ready ? SETUP_TEXT.ready : SETUP_TEXT.missing(missing)}
              </p>
            )}
          </div>
        </div>
      </form>
    </div>
  );
};
