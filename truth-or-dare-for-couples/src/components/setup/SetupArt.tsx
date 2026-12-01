import React from 'react';
import { useReducedMotion } from 'motion/react';
import { Check, Dices, EyeOff, Heart, Hourglass, Lock, PenLine, Shirt, Shuffle, Sparkles, X } from 'lucide-react';
import type { CardLevel, GameLength, GameLimits, GameSettings, OutfitConfig, PlayStyle, RemixOptions } from '../../types';
import { OutfitFigure } from '../OutfitFigure';
import { Face, Meter, MiniBack } from '../rules/ruleIllustrations';
import { LEVEL_INFO } from '../../data/cards';
import { getGameLengthOption } from '../../data/gameOptions';
import { SETUP_TEXT, type SetupStepId } from '../../data/setupGuide';
import { EXCLUDABLE_POSITION_FAMILIES } from '../../utils/wardrobe';
import './setup.css';

/**
 * The pictures of the five pages of Setup (setupGuide.ts). Each shows what its choices do and
 * answers to them: it plays once when its page opens, then the part a choice changes moves
 * once, and everything rests (setup.css). With reduced motion the new state shows at once.
 * The words next to each picture say the same, so screen readers skip it; on the first page
 * the figures can be tapped to open their clothes, which the buttons below also do.
 */

export interface SetupArtPlayer {
  name: string;
  avatar: string;
  outfit: OutfitConfig;
  /** Changes when the name bubble should pop: a new avatar, or a name typed and left. */
  bubbleKey: string;
}

export interface SetupArtProps {
  step: SetupStepId;
  players: readonly [SetupArtPlayer, SetupArtPlayer];
  levels: readonly CardLevel[];
  limits: GameLimits;
  playStyle: PlayStyle;
  remix: RemixOptions;
  gameLength: GameLength;
  drawMode: GameSettings['drawMode'];
  consent: boolean;
  /** Whose clothes are open below the picture, if anyone's. */
  editing: 0 | 1 | null;
  onEditOutfit: (who: 0 | 1) => void;
}

const LEVELS: readonly CardLevel[] = ['gentle', 'intimate', 'passionate'];
const on = (value: boolean) => (value ? '' : undefined);
const garmentCount = (outfit: OutfitConfig) => Object.keys(outfit.garments).length;

const PlayersPicture: React.FC<Pick<SetupArtProps, 'players' | 'editing' | 'onEditOutfit'>> = ({ players, editing, onEditOutfit }) => (
  <>
    {([0, 1] as const).map((who) => {
      const player = players[who];
      return (
        <span key={who} className={`sp-slot sp-slot--${who + 1}`}>
          <span
            className="sp-fig"
            data-who={who}
            data-edit={on(editing === who)}
            data-dim={on(editing !== null && editing !== who)}
            onClick={() => onEditOutfit(who)}
          >
            <span className="sp-glow" />
            <OutfitFigure outfit={player.outfit} compact mood={0.2} ariaLabel="" />
          </span>
          <span key={player.bubbleKey} className="rule-pop sp-name">
            <span className="sp-name__avatar">{player.avatar}</span>
            <span className="sp-name__text">{player.name}</span>
          </span>
          <span key={`count-${garmentCount(player.outfit)}`} className="rule-pop sp-count">
            <Shirt />{garmentCount(player.outfit)}
          </span>
        </span>
      );
    })}
    <Heart className="sp-heart" />
  </>
);

const LevelsPicture: React.FC<Pick<SetupArtProps, 'levels'>> = ({ levels }) => {
  // A new choice fills Tim Hồng again and Bộ Tư thế answers: still there, whatever the levels.
  const choice = levels.join();
  return (
    <>
      {LEVELS.map((level, index) => {
        const chosen = levels.includes(level);
        return (
          <span key={level} className={`sv-slot sv-slot--${index + 1}`}>
            <span className="sv-deal">
              <span className={`sv-card sv-card--${level}`} data-on={on(chosen)}>
                {LEVEL_INFO[level].icon}
                {chosen && <span className="sv-check"><Check /></span>}
              </span>
            </span>
          </span>
        );
      })}
      <Meter key={`meter-${choice}`} className="sv-meter" fillClassName="sv-fill" />
      <span key={`goal-${choice}`} className="sv-goal">
        <MiniBack kind="position" />
        <span className="rule-pop sv-goal__label">{SETUP_TEXT.positionDeck}</span>
      </span>
    </>
  );
};

const LimitsPicture: React.FC<Pick<SetupArtProps, 'limits'>> = ({ limits }) => (
  <>
    <span className="rule-pop sl-label">{SETUP_TEXT.positionDeck}</span>
    {[...EXCLUDABLE_POSITION_FAMILIES, 'final' as const].map((family, index) => {
      const final = family === 'final';
      const kept = final || !limits.excludedPositionFamilies.includes(family);
      return (
        <span key={family} className="sl-slot" data-on={on(kept)} style={{ '--o': index - 2 } as React.CSSProperties}>
          <span className="sl-deal">
            <span className="sl-card">
              <MiniBack kind="position" className={final ? 'sl-final' : ''} />
              {final && <span className="sl-lock"><Lock /></span>}
            </span>
            {!final && <span className="sl-x"><X /></span>}
          </span>
        </span>
      );
    })}
  </>
);

const StylePicture: React.FC<Pick<SetupArtProps, 'playStyle' | 'remix' | 'gameLength' | 'drawMode'>> = ({ playStyle, remix, gameLength, drawMode }) => {
  const remixed = playStyle === 'remix';
  const extras = [
    { key: 'dice', Icon: Dices, shown: remixed && remix.newEvents },
    { key: 'blindfold', Icon: EyeOff, shown: remixed && remix.newEvents },
    { key: 'pen', Icon: PenLine, shown: remixed && remix.partnerCards },
  ];
  return (
    <span className="sy-scene" data-mode={drawMode}>
      <span className="sy-face sy-face--truth"><span className="rule-mini-card"><Face kind="truth" /></span></span>
      <span className="sy-face sy-face--dare"><span className="rule-mini-card"><Face kind="dare" /></span></span>
      <span className="sy-deck">
        <MiniBack className="sy-deck__under" />
        <MiniBack />
      </span>
      <span className="sy-shuffle"><Shuffle /></span>
      <span key={gameLength} className="rule-pop sy-clock">
        <Hourglass />~{getGameLengthOption(gameLength).minutes} phút
      </span>
      <Sparkles className="sy-spark" data-on={on(remixed)} />
      <span className="sy-extras">
        {extras.map(({ key, Icon, shown }, index) => (
          <span key={key} className={`sy-extra sy-extra--${index + 1}`} data-on={on(shown)}><Icon /></span>
        ))}
      </span>
    </span>
  );
};

const ReadyPicture: React.FC<Pick<SetupArtProps, 'players' | 'consent'>> = ({ players, consent }) => (
  <>
    {([0, 1] as const).map((who) => (
      <span key={who} className={`sr-slot sr-slot--${who + 1}`}>
        <span className="sr-fig">
          <OutfitFigure outfit={players[who].outfit} compact mood={consent ? 0.55 : 0.3} ariaLabel="" />
        </span>
      </span>
    ))}
    <span className="sr-heart" data-on={on(consent)}>
      <Heart className="sr-heart__line" />
      <Heart className="sr-heart__fill" />
    </span>
    <Sparkles className="sr-spark sr-spark--1" data-on={on(consent)} />
    <Sparkles className="sr-spark sr-spark--2" data-on={on(consent)} />
  </>
);

const Picture: React.FC<SetupArtProps> = (props) => {
  switch (props.step) {
    case 'players':
      return <PlayersPicture players={props.players} editing={props.editing} onEditOutfit={props.onEditOutfit} />;
    case 'levels':
      return <LevelsPicture levels={props.levels} />;
    case 'limits':
      return <LimitsPicture limits={props.limits} />;
    case 'style':
      return <StylePicture playStyle={props.playStyle} remix={props.remix} gameLength={props.gameLength} drawMode={props.drawMode} />;
    case 'ready':
      return <ReadyPicture players={props.players} consent={props.consent} />;
    default:
      return null;
  }
};

/** The picture of one page of Setup. A new page mounts it again, so it plays its entrance once. */
export const SetupArt: React.FC<SetupArtProps> = (props) => {
  const still = Boolean(useReducedMotion());
  return (
    <div
      className={`rule-art setup-art setup-art--${props.step} ${still ? 'setup-art--still' : ''}`}
      data-scene={props.step}
      data-art="setup"
    >
      <div className="rule-art__picture" aria-hidden="true">
        <Picture {...props} />
      </div>
    </div>
  );
};
