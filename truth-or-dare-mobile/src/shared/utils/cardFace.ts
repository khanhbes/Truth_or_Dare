// Synced from truth-or-dare-for-couples/src/utils/cardFace.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
import type { CardItem } from '../types';
import { CARD_ART_BOXES, CARD_IMAGE_BOXES, type CardArtBox } from '../data/cardArtBoxes';
import { getCardDeck } from './progression';

/**
 * One card face for every card, wherever it is shown: on the table, in the collection grid and
 * its detail view, and in the card editor's preview. The card keeps its 11:15 frame. Inside it
 * the picture box is the same share of the card's height on every card, so all pictures are
 * equally large; the text takes the rest of the card, set in one of four sizes by its length.
 *
 * Sizes are given for a card 480px high (the table card on a laptop) and scale with the card's
 * height; text never goes under MIN_CARD_TEXT_PX. Text that still does not fit scrolls (table,
 * detail view) or fades out at the bottom (collection grid); the picture box never shrinks.
 */
export type { CardArtBox };

/** The card height every size below is given for. */
export const CARD_REFERENCE_HEIGHT = 480;
/** The picture box: its height as a share of the card's height, the full inner width. */
export const CARD_ART_SHARE = 0.4;

/**
 * The picture box of a card on the table or in the detail view. A small card keeps chips, a line
 * and a countdown of a readable size, so its words get more room: 34% under 400px, 24% under 340px
 * (a phone on its side, 332px: with a clothing note and a countdown, 34% left ~2.5 lines and half
 * the cards scrolled). Every card of the same height has the same box. The collection grid keeps
 * CARD_ART_SHARE.
 */
export const getCardArtShare = (cardHeight: number): number => {
  if (cardHeight < 340) return 0.24;
  if (cardHeight < 400) return 0.34;
  return CARD_ART_SHARE;
};
/** A line icon's height as a share of the picture box. */
export const CARD_ICON_SHARE = 0.58;
/** How much of the picture box a picture's visible part fills on its longer side (a little air). */
export const CARD_ART_FILL = 0.94;
/** No text on a card is ever smaller than this (CSS pixels, points in the app). */
export const MIN_CARD_TEXT_PX = 12;

export type CardTextStep = 'short' | 'medium' | 'long' | 'longest';

/** Text size of each step on the 480px card. */
export const CARD_TEXT_PX: Readonly<Record<CardTextStep, number>> = {
  short: 20,
  medium: 17,
  long: 14.5,
  longest: 13,
};

/** Long texts sit a little tighter, so they keep more lines on screen. */
export const CARD_LINE_HEIGHT: Readonly<Record<CardTextStep, number>> = {
  short: 1.45,
  medium: 1.45,
  long: 1.38,
  longest: 1.38,
};

/** The hint is set a little smaller than the text. */
export const CARD_HINT_SHARE = 0.8;

/** The card's words: its content and its hint. */
export const getCardTextLength = (card: Pick<CardItem, 'content' | 'hint'>): number =>
  card.content.length + (card.hint?.length ?? 0);

export const getCardTextStep = (card: Pick<CardItem, 'content' | 'hint'>): CardTextStep => {
  const length = getCardTextLength(card);
  if (length <= 70) return 'short';
  if (length <= 150) return 'medium';
  if (length <= 260) return 'long';
  return 'longest';
};

export interface CardTextSize {
  step: CardTextStep;
  /** Content size on the 480px card. */
  textPx: number;
  /** Hint size on the 480px card. */
  hintPx: number;
  lineHeight: number;
}

export const getCardTextSize = (card: Pick<CardItem, 'content' | 'hint'>): CardTextSize => {
  const step = getCardTextStep(card);
  const textPx = CARD_TEXT_PX[step];
  return { step, textPx, hintPx: Math.round(textPx * CARD_HINT_SHARE * 10) / 10, lineHeight: CARD_LINE_HEIGHT[step] };
};

/** A size given for the 480px card, on a card of the given height, never under `min`. */
export const scaleCardPx = (px: number, cardHeight: number, min = 0): number =>
  Math.max(min, (px * cardHeight) / CARD_REFERENCE_HEIGHT);

/** The visible part of an uploaded picture, when it was measured (scripts/build-card-art-boxes.ts). */
export const getCardImageBox = (card: Pick<CardItem, 'customImageId'>): CardArtBox | null =>
  (card.customImageId ? CARD_IMAGE_BOXES[card.customImageId] : undefined) ?? null;

/** What a card shows in its picture box. */
export type CardArtChoice =
  | { kind: 'image'; box: CardArtBox | null }
  | { kind: 'art'; name: string; box: CardArtBox | null }
  | { kind: 'icon'; name: string }
  | { kind: 'emblem' };

/**
 * The card's own picture; else one of the illustrated couple pictures; else, for a Position card,
 * the gold ✦ emblem (a line icon cannot show a position, and the same emblem on every such card
 * reads as "picture to come" rather than as a wrong picture); else its line icon.
 *
 * `iconFor` finds a line icon for the words (CardIcons.autoAssignIcon); `isArt` and `isIcon`
 * say whether a name is a bundled picture or a known line icon.
 */
export const pickCardArt = (
  card: Pick<CardItem, 'customImage' | 'customImageId' | 'icon' | 'content' | 'deck' | 'position'>,
  iconFor: (content: string) => string,
  isArt: (name: string) => boolean,
  isIcon: (name: string) => boolean,
): CardArtChoice => {
  if (card.customImage) return { kind: 'image', box: getCardImageBox(card) };
  const name = card.icon || iconFor(card.content);
  if (name && isArt(name)) return { kind: 'art', name, box: CARD_ART_BOXES[name] ?? null };
  if (getCardDeck(card as CardItem) === 'position') return { kind: 'emblem' };
  if (name && isIcon(name)) return { kind: 'icon', name };
  return { kind: 'emblem' };
};

export interface CardArtPlacement {
  width: number;
  height: number;
  left: number;
  top: number;
}

/**
 * Where to draw a picture in a box of `boxWidth` × `boxHeight` so that its visible part fills
 * `fill` of the box on its limiting side, centred, never cropped or stretched. The web does the
 * same sum in CSS (index.css, .card-art__picture); the app uses these numbers.
 */
export const placeCardArt = (
  box: CardArtBox,
  boxWidth: number,
  boxHeight: number,
  fill = CARD_ART_FILL,
): CardArtPlacement => {
  const [left, top, width, height, aspect] = box;
  const pictureWidth = fill * Math.min(boxWidth / width, (boxHeight * aspect) / height);
  const pictureHeight = pictureWidth / aspect;
  return {
    width: pictureWidth,
    height: pictureHeight,
    left: boxWidth / 2 - (left + width / 2) * pictureWidth,
    top: boxHeight / 2 - (top + height / 2) * pictureHeight,
  };
};
