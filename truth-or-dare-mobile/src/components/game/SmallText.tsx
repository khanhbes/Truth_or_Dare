import React from 'react';
import { Text, type TextProps } from 'react-native';
import { useDarkRoom } from '@/shared/utils/darkRoom';
import { tableText, tableTextDarkRoom } from './tableStyles';

/** The table's small print (tableText.small): a size up and a step brighter in the dark room. */
export const SmallText: React.FC<TextProps> = ({ style, ...props }) => {
  const dark = useDarkRoom();
  return <Text {...props} style={[dark ? tableTextDarkRoom.small : tableText.small, style]} />;
};
