import React, { useMemo } from 'react';
import { useReducedMotion } from 'motion/react';
import { Heart, Sparkles } from 'lucide-react';
import type { OutfitConfig } from '../../types';
import { OutfitFigure } from '../OutfitFigure';
import { Face, Meter, MiniBack } from '../rules/ruleIllustrations';
import { createOutfitState } from '../../utils/wardrobe';
import './intro.css';

/**
 * The stage of the first screen: the two of them, in the clothes of their last Setup and always
 * fully dressed, either side of the deck under a warm light, with faint cards drifting behind.
 * One slow loop (intro.css): a card rises from the deck and turns over as Sự thật, goes to the
 * one on the left, Tim Hồng moves up and a heart floats; then a card turns over as Thử thách and
 * goes to the one on the right. Built from the pieces of the rules' pictures; only transform and
 * opacity move. `paused` (a dialog covers the screen) stops everything, the figures' sway and
 * blinks too, and holds their entrance until the screen shows; reduced motion holds the moment
 * when Sự thật shows. The stage is decoration (the words beside it say what the game is), so
 * screen readers skip it.
 */
export const IntroStage: React.FC<{
  outfits: readonly [OutfitConfig, OutfitConfig];
  paused?: boolean;
  className?: string;
}> = ({ outfits, paused = false, className = '' }) => {
  const still = Boolean(useReducedMotion());
  const states = useMemo(() => [createOutfitState(outfits[0], 0), createOutfitState(outfits[1], 1)] as const, [outfits]);
  return (
    <div
      className={`rule-art intro-stage ${still ? 'intro-stage--still' : ''} ${paused && !still ? 'is-paused' : ''} ${className}`}
      data-motion-paused={paused || still ? '' : undefined}
      aria-hidden="true"
    >
      <span className="intro-stage__light ia" />
      <span className="intro-stage__floor" />
      <MiniBack className="intro-stage__drift intro-stage__drift--1 ia" />
      <MiniBack kind="position" className="intro-stage__drift intro-stage__drift--2 ia" />
      <MiniBack className="intro-stage__drift intro-stage__drift--3 ia" />
      {([0, 1] as const).map((who) => (
        <div key={who} className={`intro-stage__fig intro-stage__fig--${who + 1}`}>
          <div className={`intro-stage__enter intro-stage__enter--${who + 1}`}>
            <div className={`intro-stage__hop intro-stage__hop--${who + 1} ia`}>
              <OutfitFigure outfit={outfits[who]} state={states[who]} mood={0.4} compact />
            </div>
          </div>
        </div>
      ))}
      <span className="intro-stage__deck">
        <MiniBack className="intro-stage__deck-under" />
        <MiniBack />
      </span>
      {(['truth', 'dare'] as const).map((kind, index) => (
        <span key={kind} className={`intro-stage__card intro-stage__card--${index + 1} ia`}>
          <span className={`intro-stage__side intro-stage__back--${index + 1} ia`}><MiniBack /></span>
          <span className={`intro-stage__side intro-stage__face--${index + 1} ia`}><Face kind={kind} /></span>
        </span>
      ))}
      <Sparkles className="intro-stage__spark intro-stage__spark--1 ia" />
      <Sparkles className="intro-stage__spark intro-stage__spark--2 ia" />
      <Meter className="intro-stage__meter" fillClassName="intro-stage__fill ia" />
      <Heart className="intro-stage__heart intro-stage__heart--1 ia" />
      <Heart className="intro-stage__heart intro-stage__heart--2 ia" />
      <Heart className="intro-stage__heart intro-stage__heart--3 ia" />
    </div>
  );
};
