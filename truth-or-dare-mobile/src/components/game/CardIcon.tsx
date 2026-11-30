import React from 'react';
import type { CardItem } from '@/shared/types';
import { autoAssignIcon, getCardIcon } from '@/shared/components/CardIcons';
import { getCardDeck } from '@/shared/utils/progression';

/** The colour a card's line icon is drawn in, as on the web (index.css, .card-icon-color). */
const LEVEL_ICON_COLORS = { gentle: '#ff86b3', intimate: '#f0c065', passionate: '#ff6b78' } as const;
const POSITION_ICON_COLOR = '#e2c275';
const MYTHIC_ICON_COLOR = '#f4e8ff';

export const getCardIconColor = (card: CardItem): string => {
  if (getCardDeck(card) !== 'position') return LEVEL_ICON_COLORS[card.level];
  return card.position?.rarity === 'mythic' ? MYTHIC_ICON_COLOR : POSITION_ICON_COLOR;
};

/**
 * A card's icon, picked as the web picks it: the one set for the card in Admin, else one matched
 * to its words. The illustrated couple pictures carry transparent padding, so they are drawn at
 * 1.42 times the size of a line icon (the web's --icon-art).
 */
export const CardIcon: React.FC<{ card: CardItem; size: number; color?: string }> = ({ card, size, color }) => {
  const name = card.icon || autoAssignIcon(card.content);
  const icon = getCardIcon(name);
  if (!icon) return null;
  return React.createElement(icon, { size: name.endsWith('_art') ? size * 1.42 : size, color: color ?? getCardIconColor(card) });
};
