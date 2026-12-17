import React, { useLayoutEffect, useRef } from 'react';
import type { CardItem } from '../types';
import { MIN_CARD_TEXT_PX, getCardTextSize, pickCardArt, type CardArtBox } from '../utils/cardFace';
import { autoAssignIcon, getCardArtSource, getCardIcon } from './CardIcons';
import { POSITION_GLYPHS, TYPE_MARKS, type GlyphStroke } from '../data/cardMarks';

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
 * The box's measured size, as --art-box-w / --art-box-h on the box itself: the box takes the room
 * the words leave (index.css, .card-art), and the picture, the icon and the emblem are drawn from
 * its real size. A ResizeObserver reports after layout and before paint, so nothing is measured by
 * hand (a grid of hundreds of cards would pay for it) and the first frame already has the size.
 */
const useMeasuredArtBox = () => {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box || typeof ResizeObserver !== 'function') return undefined;
    const observer = new ResizeObserver((entries) => {
      const size = entries[entries.length - 1]?.contentRect;
      if (!size || size.width <= 0 || size.height <= 0) return;
      box.style.setProperty('--art-box-w', `${size.width}px`);
      box.style.setProperty('--art-box-h', `${size.height}px`);
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  return ref;
};

/**
 * A line glyph of data/cardMarks.ts in its 64 × 64 box, in the colour of its text. The lines have a
 * length of 1 (pathLength), so CSS can draw them in when a card opens.
 */
const GlyphSvg: React.FC<{ strokes: readonly GlyphStroke[]; className: string }> = ({ strokes, className }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    {strokes.map((stroke, index) => (
      <path
        key={index}
        d={stroke.d}
        pathLength={1}
        data-fill={stroke.fill ? '' : undefined}
        fill={stroke.fill ? 'currentColor' : 'none'}
        stroke={stroke.fill ? 'none' : 'currentColor'}
        opacity={stroke.opacity}
        style={{ '--stroke-at': index } as React.CSSProperties}
      />
    ))}
  </svg>
);

/**
 * The faint speech bubble of a Truth or flame of a Dare behind the card's words, and the blue line
 * inside the edge of a Truth, in the colour of the level. Not on Position cards.
 */
export const CardTypeMark: React.FC<{ type: CardItem['type'] }> = ({ type }) => (
  <>
    {type === 'truth' && <span className="card-type-line" aria-hidden="true" />}
    <GlyphSvg strokes={TYPE_MARKS[type]} className={`card-type-mark card-type-mark--${type}`} />
  </>
);

/**
 * The picture box. A picture is drawn by its visible part (its transparent margins measured
 * beforehand), so every drawing fills the box the same way; the box itself grows with the room the
 * words leave on the card.
 */
export const CardArt: React.FC<{ card: CardItem; mythic?: boolean }> = ({ card, mythic = false }) => {
  const boxRef = useMeasuredArtBox();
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
  } else if (art.glyph) {
    drawing = <GlyphSvg strokes={POSITION_GLYPHS[art.glyph]} className="card-art__glyph" />;
  } else {
    drawing = <span className="card-art__emblem">✦</span>;
  }
  return (
    <div ref={boxRef} data-card-art={art.kind} aria-hidden="true" className={`card-art${mythic ? ' mythic-icon-aura' : ''}`}>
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
