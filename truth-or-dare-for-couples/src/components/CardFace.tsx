import React from 'react';
import type { CardItem } from '../types';
import { MIN_CARD_TEXT_PX, getCardTextSize, pickCardArt, type CardArtBox } from '../utils/cardFace';
import { autoAssignIcon, getCardArtSource, getCardIcon } from './CardIcons';

/*
 * The two parts every card face shares (utils/cardFace.ts): the picture box and the words.
 * Both size themselves from the card's height, so they must sit inside a size container that is
 * the card itself (.card-face, or .table-card__side on the table).
 */

const boxVariables = (box: CardArtBox) => ({
  '--art-left': box[0],
  '--art-top': box[1],
  '--art-width': box[2],
  '--art-height': box[3],
  '--art-aspect': box[4],
}) as React.CSSProperties;

const isArt = (name: string) => Boolean(getCardArtSource(name));
const isIcon = (name: string) => Boolean(getCardIcon(name));

/**
 * The picture box: the same size on every card. A picture is drawn by its visible part (its
 * transparent margins measured beforehand), so every drawing fills the box the same way.
 */
export const CardArt: React.FC<{ card: CardItem; mythic?: boolean }> = ({ card, mythic = false }) => {
  const art = pickCardArt(card, autoAssignIcon, isArt, isIcon);
  let drawing: React.ReactNode;
  if (art.kind === 'image' || art.kind === 'art') {
    const source = art.kind === 'image' ? card.customImage : getCardArtSource(art.name);
    // Uploaded pictures are drawn light on dark: their black falls away on the card.
    const screen = art.kind === 'image' ? ' card-art__picture--screen' : '';
    drawing = art.box
      ? <img src={source} alt="" draggable={false} className={`card-art__picture${screen}`} style={boxVariables(art.box)} />
      : <img src={source} alt="" draggable={false} className={`card-art__picture card-art__picture--whole${screen}`} />;
  } else if (art.kind === 'icon') {
    const Icon = getCardIcon(art.name);
    drawing = Icon && <span className="card-art__icon card-icon-color"><Icon className="h-full w-full" /></span>;
  } else {
    drawing = <span className="card-art__emblem">✦</span>;
  }
  return (
    <div data-card-art={art.kind} aria-hidden="true" className={`card-art${mythic ? ' mythic-icon-aura' : ''}`}>
      {drawing}
    </div>
  );
};

/**
 * The card's words: content, then hint, in the size of the card's text step. On the table and in
 * the detail view a long text may shrink a little more (--text-shrink, useCardContentFit), never
 * under 12px.
 */
export const CardWords: React.FC<{ card: CardItem; id?: string }> = ({ card, id }) => {
  const size = getCardTextSize(card);
  const style = {
    '--card-text-px': size.textPx,
    '--card-hint-px': size.hintPx,
    '--card-text-min': `${MIN_CARD_TEXT_PX}px`,
    '--card-line': size.lineHeight,
  } as React.CSSProperties;
  return (
    <div data-card-text={size.step} className="card-face__words" style={style}>
      <p id={id} className="card-face__content">{card.content}</p>
      {card.hint && <p className="card-face__hint">Gợi ý: {card.hint}</p>}
    </div>
  );
};
