/**
 * Shared look of the game table, and the small helpers of the web's
 * components/game/tableStyles.ts (the pure ones, copied as they are).
 */
import { StyleSheet } from 'react-native';
import type { CardItem } from '@/shared/types';
import { darkRoomTextSize, useDarkRoom } from '@/shared/utils/darkRoom';
import { FONTS } from '@/theme';

export const TABLE = {
  ink: '#140d11',
  panel: '#1b1216',
  panelBorder: 'rgba(255,255,255,0.14)',
  gold: '#D4AF37',
  goldSoft: '#d9b84a',
  amber: '#fde68a',
  champagne: '#e2c275',
  champagneLight: '#f7e7b0',
  navy: '#08101f',
  rose: '#ff8bb4',
  roseSoft: '#fecdd3',
  lilac: '#f1d6ff',
  text: '#f5f5f5',
  textSoft: '#d4d4d4',
  textMuted: '#a3a3a3',
} as const;

export const tableText = StyleSheet.create({
  title: { fontFamily: FONTS.serifBold, fontSize: 22, color: TABLE.amber, textAlign: 'center' },
  body: { fontFamily: FONTS.bodyRegular, fontSize: 14, lineHeight: 21, color: TABLE.textSoft, textAlign: 'center' },
  small: { fontFamily: FONTS.bodyRegular, fontSize: 12, lineHeight: 17, color: TABLE.textMuted, textAlign: 'center' },
});

/** Dark room: the small print a size up and a step brighter (SmallText.tsx). */
export const tableTextDarkRoom = StyleSheet.create({
  small: { fontFamily: FONTS.bodyRegular, fontSize: 13, lineHeight: 18, color: TABLE.textSoft, textAlign: 'center' },
});

/**
 * Small print in the dark room: put `small(size)` after a text's own style. It gives a larger
 * font size while the dark room is on, and nothing otherwise.
 */
export const useSmallPrint = () => {
  const dark = useDarkRoom();
  return (size: number) => (dark ? { fontSize: darkRoomTextSize(size, true) } : null);
};

/** "45s" up to a minute, "1:30" from there on. */
export const formatSeconds = (seconds: number): string =>
  seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export const POSITION_RECIPIENT_LABELS = { male: 'Lượt Nam', female: 'Lượt Nữ', both: 'Cả hai lượt' } as const;

const POSITION_FAMILY_LABELS = {
  oral: 'Oral cùng lúc',
  blowjob: 'Oral một người',
  handjob: 'Hand',
  have_sex: 'Have Sex',
  other: 'Tư thế khác',
} as const;

export const getPositionFamilyLabel = (card: CardItem): string =>
  card.position?.family === 'other'
    ? card.position.customLabel?.trim() || POSITION_FAMILY_LABELS.other
    : card.position
      ? POSITION_FAMILY_LABELS[card.position.family]
      : '';

export const finalCardTitle = (card: CardItem): string => {
  const hint = card.hint?.split('·')[0]?.trim();
  if (hint) return hint;
  return card.content.length > 70 ? `${card.content.slice(0, 67).trim()}…` : card.content;
};
