import React, { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import {
  Check,
  Heart,
  HeartHandshake,
  MessageCircle,
  Repeat2,
  Shirt,
  Sparkles,
  Star,
  Wallet,
  Zap,
} from 'lucide-react';
import { CardBack, type DeckKind } from '../game/CardBack';
import { OutfitFigure } from '../OutfitFigure';
import { DEFAULT_OUTFITS, createOutfitState, removeGarment } from '../../utils/wardrobe';
import { RULES_SCENE_TEXT, type GuideScene } from '../../data/rulesGuide';
import './rules.css';

/**
 * The small moving pictures of "Cách chơi & luật phạt", built from the table's own pieces:
 * card backs, the two figures, Tim Hồng, the stars. Each loops while it is mostly in view: it
 * plays, rests on its last frame (which shows the whole step), fades out and plays again from
 * the start; out of view it stops. With reduced motion only the last frame is shown. The
 * pictures are decoration: the sentence next to each one says the same, so screen readers skip
 * them.
 */

/** How long each picture plays, as in rules.css. */
const SCENE_MS: Record<GuideScene, number> = {
  draw: 3400,
  fill: 3200,
  heat: 3000,
  undress: 3000,
  events: 3600,
  unlock: 3200,
  finale: 3000,
  skip: 3400,
  stars: 3000,
};

/* The pieces below are shared with the looping pictures of the welcome (components/welcome). */

export const MiniBack: React.FC<{ kind?: DeckKind; className?: string; children?: React.ReactNode }> = ({ kind = 'standard', className = '', children }) => (
  <span className={`rule-mini-card ${className}`}>
    <CardBack kind={kind} label="" footer={false} />
    {children}
  </span>
);

export const Face: React.FC<{ kind: 'truth' | 'dare' }> = ({ kind }) => (
  <span className={`rule-face rule-face--${kind}`}>
    {kind === 'truth' ? <MessageCircle /> : <Zap />}
    <span>{kind === 'truth' ? RULES_SCENE_TEXT.truth : RULES_SCENE_TEXT.dare}</span>
  </span>
);

const DoneCard: React.FC<{ className: string }> = ({ className }) => (
  <span className={`rule-mini-card ${className}`}>
    <span className="rule-face rule-face--done"><Check /><span>3★</span></span>
  </span>
);

export const Meter: React.FC<{ className: string; fillClassName?: string; marks?: readonly number[] }> = ({ className, fillClassName = '', marks = [] }) => (
  <span className={`rule-meter ${className}`}>
    <Heart className="rule-meter__heart" />
    <span className="rule-meter__track">
      <span className={`rule-meter__fill ${fillClassName}`} />
      {marks.map((mark) => <span key={mark} className="rule-meter__mark" style={{ left: `${mark}%` }} />)}
    </span>
  </span>
);

/** The wallet: the count changes from `before` to `after` stars while the picture plays. */
const WalletCount: React.FC<{ className: string; prefix: 'rf' | 'rr'; before: number; after: number }> = ({ className, prefix, before, after }) => (
  <span className={`rule-wallet ra ${className}`}>
    <Wallet />
    <span className="rule-count">
      <span className={`ra ${prefix}-count-before`}>{before}★</span>
      <span className={`ra ${prefix}-count-after`}>{after}★</span>
    </span>
  </span>
);

const FIGURES_DRESSED = [createOutfitState(DEFAULT_OUTFITS[0], 0), createOutfitState(DEFAULT_OUTFITS[1], 1)] as const;
const FIGURES_LESS = [removeGarment(FIGURES_DRESSED[0], 'shirt'), removeGarment(FIGURES_DRESSED[1], 'shirt')] as const;
const UNDRESS_MOOD = [0.15, 0.4, 0.65] as const;

/** Stage 0: both dressed; 1: his shirt is off; 2: hers too. The figure plays the game's own animation. */
const UndressPicture: React.FC<{ playing: boolean; still: boolean }> = ({ playing, still }) => {
  const [stage, setStage] = useState<0 | 1 | 2>(0);
  useEffect(() => {
    if (!playing || still) return undefined;
    const timers = [window.setTimeout(() => setStage(1), 650), window.setTimeout(() => setStage(2), 1650)];
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [playing, still]);
  const shown = still ? 2 : stage;
  return (
    <>
      <div className="ru-pair">
        <div className="ru-figure">
          <OutfitFigure outfit={DEFAULT_OUTFITS[0]} state={shown >= 1 ? FIGURES_LESS[0] : FIGURES_DRESSED[0]} mood={UNDRESS_MOOD[shown]} />
        </div>
        <div className="ru-figure">
          <OutfitFigure outfit={DEFAULT_OUTFITS[1]} state={shown >= 2 ? FIGURES_LESS[1] : FIGURES_DRESSED[1]} mood={UNDRESS_MOOD[shown]} />
        </div>
      </div>
      <Heart className="ru-heart ra" />
      <Heart className="ru-heart ru-heart--late ra" />
    </>
  );
};

const ScenePicture: React.FC<{ scene: GuideScene; playing: boolean; still: boolean }> = ({ scene, playing, still }) => {
  switch (scene) {
    case 'draw':
      return (
        <>
          <span className="rd-deck">
            <MiniBack className="rd-deck__under" />
            <MiniBack />
          </span>
          {(['truth', 'dare'] as const).map((kind) => (
            <span key={kind} className={`rd-flip rd-flip--${kind} ra`}>
              <span className="rd-turn ra">
                <span className="rd-side"><CardBack kind="standard" label="" footer={false} /></span>
                <span className="rd-side rd-side--front"><Face kind={kind} /></span>
              </span>
            </span>
          ))}
        </>
      );
    case 'fill':
      return (
        <>
          <DoneCard className="rf-card" />
          <Meter className="rf-meter" fillClassName="rf-fill ra" />
          <span className="rule-pop rf-plus ra">+5%</span>
          <WalletCount className="rf-wallet" prefix="rf" before={2} after={5} />
        </>
      );
    case 'heat':
      return (
        <>
          {['🌸', '🔥', '💋'].map((emoji, index) => (
            <span key={emoji} className={`rh-dot rh-dot--${index + 1} ra`}>{emoji}</span>
          ))}
          <span className="rh-strip" />
          <span className="rh-marker ra" />
        </>
      );
    case 'undress':
      return <UndressPicture playing={playing} still={still} />;
    case 'events':
      return (
        <>
          <span className="re-pops">
            <span className="re-pop re-pop--1 ra"><HeartHandshake /></span>
            <span className="re-pop re-pop--2 ra"><Repeat2 /></span>
            <span className="re-pop re-pop--3 ra"><Sparkles /></span>
          </span>
          <Meter className="re-meter" fillClassName="re-fill ra" marks={[25, 50, 75]} />
        </>
      );
    case 'unlock':
      return (
        <>
          <span className="rk-checks">
            {[Heart, Shirt, HeartHandshake].map((Icon, index) => (
              <span key={index} className="rk-check">
                <Icon />
                <span className={`rk-tick rk-tick--${index + 1} ra`}><Check /></span>
              </span>
            ))}
          </span>
          <MiniBack kind="position" className="rk-card ra">
            <span className="rk-glow ra" />
          </MiniBack>
        </>
      );
    case 'finale':
      return (
        <>
          <MiniBack kind="position" className="rz-card rz-card--1" />
          <MiniBack kind="position" className="rz-card rz-card--3" />
          <MiniBack kind="position" className="rz-card rz-card--2 ra">
            <span className="rz-shine"><span className="rz-shine__bar ra" /></span>
          </MiniBack>
          <Sparkles className="rz-spark ra" />
        </>
      );
    case 'skip':
      return (
        <>
          <Meter className="rs-meter" marks={[20]} />
          <span className="rule-mini-card rs-card ra"><Face kind="dare" /></span>
          <span className="rule-pop rs-choice rs-choice--free ra"><Check />{RULES_SCENE_TEXT.noPenalty}</span>
          <span className="rule-pop rs-choice rs-choice--off ra"><Shirt />{RULES_SCENE_TEXT.takeOff}</span>
        </>
      );
    case 'stars':
      return (
        <>
          <DoneCard className="rr-card" />
          {[1, 2, 3].map((index) => <Star key={index} className={`rr-fly rr-fly--${index} ra`} />)}
          <WalletCount className="rr-wallet" prefix="rr" before={2} after={5} />
          <span className="rule-pop rr-plus ra">+3★</span>
        </>
      );
    default:
      return null;
  }
};

/** How long a picture rests on its last frame before it fades out (rules.css), and the fade. */
const REST_MS = 1800;
const FADE_MS = 300;
/** A picture plays while at least this share of it is in view. */
const VIEW_SHARE = 0.6;

/**
 * One picture, looping while most of it is in view: it plays, rests on its last frame, fades out
 * and plays again from the start. Out of view it stops; back in view it starts from the
 * beginning. With reduced motion it shows its last frame, still.
 */
export const RuleArt: React.FC<{ scene: GuideScene }> = ({ scene }) => {
  const still = Boolean(useReducedMotion());
  const ref = useRef<HTMLDivElement>(null);
  /** Where nothing can tell, the picture counts as in view. */
  const [inView, setInView] = useState(() => typeof IntersectionObserver === 'undefined');
  /** Each time it comes into view (`visit`) and each play since (`run`) starts it again (a new key). */
  const [play, setPlay] = useState({ visit: 0, run: 0 });

  useEffect(() => {
    const node = ref.current;
    if (still || !node || typeof IntersectionObserver === 'undefined') return undefined;
    let shown = false;
    const observer = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1];
      const visible = entry.isIntersecting && entry.intersectionRatio >= VIEW_SHARE;
      if (visible === shown) return;
      shown = visible;
      setInView(visible);
      if (visible) setPlay((current) => ({ visit: current.visit + 1, run: 0 }));
    }, { threshold: [0, VIEW_SHARE] });
    observer.observe(node);
    return () => observer.disconnect();
  }, [still]);

  // Played, rested and faded out (rules.css times the fade): the next play.
  useEffect(() => {
    if (still || !inView) return undefined;
    const timer = window.setTimeout(
      () => setPlay((current) => ({ ...current, run: current.run + 1 })),
      SCENE_MS[scene] + REST_MS + FADE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [still, inView, play, scene]);

  const playing = !still && inView;
  return (
    <div
      ref={ref}
      className={`rule-art rule-art--${scene} ${still ? 'rule-art--still' : 'rule-art--loop'} ${playing ? 'is-playing' : ''}`}
      style={{ '--rest-at': `${SCENE_MS[scene] + REST_MS}ms` } as React.CSSProperties}
      data-scene={scene}
      aria-hidden="true"
    >
      {/* A new key starts every animation inside from the beginning; a play after the first fades in. */}
      <div key={`${play.visit}-${play.run}`} className={`rule-art__picture ${play.run > 0 ? 'is-again' : ''}`}>
        <ScenePicture scene={scene} playing={playing} still={still} />
      </div>
    </div>
  );
};
