import React, { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import {
  Check,
  Dices,
  EyeOff,
  Heart,
  HeartHandshake,
  Moon,
  Pause,
  PenLine,
  Play,
  Shirt,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import { OutfitFigure } from '../OutfitFigure';
import { GUIDE_ICONS } from '../rules/RuleBlocks';
import { Face, Meter, MiniBack } from '../rules/ruleIllustrations';
import { DEFAULT_OUTFITS, createOutfitState, removeGarment } from '../../utils/wardrobe';
import { WELCOME_SCENE_TEXT, WELCOME_SLIDES, WELCOME_TEXT, type WelcomeScene } from '../../data/welcomeGuide';
import './welcome.css';

/**
 * The looping pictures of the welcome (welcomeGuide.ts says what each one shows). They use the
 * frame and the pieces of the pictures of "Cách chơi & luật phạt", only bigger, and they loop:
 * every moving part runs the one loop of its picture (welcome.css), so the button in the corner
 * stops them all at once, and reduced motion holds the frame that says the most. The pictures
 * are decoration (the words next to them say the same), so screen readers skip them; the
 * button is not.
 */

const DRESSED = [createOutfitState(DEFAULT_OUTFITS[0], 0), createOutfitState(DEFAULT_OUTFITS[1], 1)] as const;
const LESS = [removeGarment(DRESSED[0], 'shirt'), removeGarment(DRESSED[1], 'shirt')] as const;

/** The events of the surprise picture, as the card names them. */
const EVENTS = WELCOME_SLIDES.find((slide) => slide.scene === 'surprise')?.chips ?? [];

/**
 * One of the two. With `undressClass`, the figure without its shirt waits underneath and the
 * dressed one on top fades away at the moment that class sets (only an outer garment).
 */
const Figure: React.FC<{ who: 0 | 1; className?: string; mood?: number; undressClass?: string }> = ({
  who, className = '', mood = 0.3, undressClass,
}) => (
  <div className={`welcome-fig ${className}`}>
    {undressClass ? (
      <>
        <OutfitFigure outfit={DEFAULT_OUTFITS[who]} state={LESS[who]} mood={0.45} compact />
        <div className={`welcome-fig__top wa ${undressClass}`}>
          <OutfitFigure outfit={DEFAULT_OUTFITS[who]} state={DRESSED[who]} mood={0.15} compact />
        </div>
      </>
    ) : (
      <OutfitFigure outfit={DEFAULT_OUTFITS[who]} state={DRESSED[who]} mood={mood} compact />
    )}
  </div>
);

const ScenePicture: React.FC<{ scene: WelcomeScene }> = ({ scene }) => {
  switch (scene) {
    case 'hello':
      return (
        <>
          <Figure who={0} className="wh-fig wh-fig--left wa" />
          <Figure who={1} className="wh-fig wh-fig--right wa" />
          <span className="wh-deck">
            <MiniBack className="wh-deck__under" />
            <MiniBack />
          </span>
          {(['truth', 'dare'] as const).map((kind, index) => (
            <span key={kind} className={`wh-card wh-card--${index + 1} wa`}>
              <span className={`wh-side wh-back--${index + 1} wa`}><MiniBack /></span>
              <span className={`wh-side wh-face--${index + 1} wa`}><Face kind={kind} /></span>
            </span>
          ))}
          <Meter className="wh-meter" fillClassName="wh-fill wa" />
          <Heart className="wh-heart wh-heart--1 wa" />
          <Heart className="wh-heart wh-heart--2 wa" />
        </>
      );
    case 'heat':
      return (
        <>
          <span className="wn-strip" />
          <span className="wn-marker wa" />
          {['🌸', '🔥', '💋'].map((emoji, index) => (
            <span key={emoji} className={`wn-dot wn-dot--${index + 1} wa`}>{emoji}</span>
          ))}
          <div className="wn-pair">
            <Figure who={0} undressClass="wn-top--1" />
            <Figure who={1} undressClass="wn-top--2" />
          </div>
          <Sparkles className="wn-spark wn-spark--1 wa" />
          <Sparkles className="wn-spark wn-spark--2 wa" />
          <Heart className="wn-heart wa" />
        </>
      );
    case 'surprise':
      return (
        <>
          <span className="ws-remix">
            <span className="rule-pop ws-remix__tag wa">{WELCOME_SCENE_TEXT.remix}</span>
            {[EyeOff, Dices, PenLine].map((Icon, index) => (
              <span key={index} className={`ws-remix__icon ws-remix__icon--${index + 1} wa`}><Icon /></span>
            ))}
          </span>
          <span className="ws-lane">
            {EVENTS.map((chip, index) => {
              const Icon = GUIDE_ICONS[chip.icon];
              return (
                <React.Fragment key={chip.label}>
                  <span className={`ws-pop ws-pop--${index + 1} ws-tone--${chip.tone} wa`}><Icon /></span>
                  <span className={`rule-pop ws-label ws-label--${index + 1} ws-tone--${chip.tone} wa`}>{chip.label}</span>
                </React.Fragment>
              );
            })}
          </span>
          <Meter className="ws-meter" fillClassName="ws-fill wa" marks={[25, 50, 75]} />
        </>
      );
    case 'finale':
      return (
        <>
          <span className="wf-checks">
            {[Heart, Shirt, HeartHandshake].map((Icon, index) => (
              <span key={index} className="wf-check">
                <Icon />
                <span className={`wf-tick wf-tick--${index + 1} wa`}><Check /></span>
              </span>
            ))}
          </span>
          <span className="wf-glow wa" />
          <MiniBack kind="position" className="wf-deck" />
          <MiniBack kind="position" className="wf-fan wf-fan--1 wa" />
          <MiniBack kind="position" className="wf-fan wf-fan--3 wa" />
          <MiniBack kind="position" className="wf-fan wf-fan--2 wa">
            <span className="wf-shine"><span className="wf-shine__bar wa" /></span>
          </MiniBack>
          <Sparkles className="wf-spark wa" />
        </>
      );
    case 'control':
      return (
        <>
          <div className="wc-pair">
            <Figure who={0} />
            <Figure who={1} />
          </div>
          <Heart className="wc-heart wa" />
          <span className="rule-mini-card wc-card wa"><Face kind="dare" /></span>
          <span className="wc-pause wa"><Pause /></span>
          <span className="wc-dark wa" />
          <Moon className="wc-moon wa" />
          <span className="wc-buttons">
            {[SkipForward, Pause, Moon].map((Icon, index) => (
              <span key={index} className="wc-btn">
                <span className={`wc-btn__lit wc-btn__lit--${index + 1} wa`} />
                <Icon />
              </span>
            ))}
          </span>
        </>
      );
    default:
      return null;
  }
};

/**
 * The picture of one welcome card, looping. `paused` comes from the tour, so a pause holds from
 * card to card. With reduced motion it stands still and has no button.
 */
export const WelcomeArt: React.FC<{ scene: WelcomeScene; paused: boolean; onTogglePause: () => void }> = ({
  scene, paused, onTogglePause,
}) => {
  const still = Boolean(useReducedMotion());
  const artRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!paused) return;
    // The figures' little signs of life already under way (a blink, a breath of wind) end at once;
    // data-motion-paused keeps new ones from starting (OutfitFigure).
    artRef.current?.getAnimations?.({ subtree: true }).forEach((animation) => {
      if (!(animation instanceof CSSAnimation)) animation.finish();
    });
  }, [paused]);
  return (
    <div
      ref={artRef}
      className={`rule-art welcome-art welcome-art--${scene} ${still ? 'welcome-art--still' : ''} ${paused && !still ? 'is-paused' : ''}`}
      data-scene={scene}
      data-motion-paused={paused || still ? '' : undefined}
    >
      <div className="rule-art__picture" aria-hidden="true">
        <ScenePicture scene={scene} />
      </div>
      {!still && (
        <button
          type="button"
          data-action="welcome-pause"
          data-no-hover
          aria-pressed={paused}
          aria-label={WELCOME_TEXT.pause}
          title={paused ? WELCOME_TEXT.play : WELCOME_TEXT.pause}
          onClick={onTogglePause}
          className="welcome-art__pause"
        >
          {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
        </button>
      )}
    </div>
  );
};
