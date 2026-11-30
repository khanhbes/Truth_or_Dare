/**
 * Dark room (shared/utils/darkRoom.ts) on the phone: a warm veil over the screens and over every
 * dialog (each Modal is its own window, so AppModal draws one too), and the screen itself turned
 * down while the app is in front.
 *
 * The web build multiplies the colours as the web does. Phones get a plain warm tint: a blend
 * mode that a phone did not honour would cover the table in solid amber.
 */
import React, { useEffect } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import * as Brightness from 'expo-brightness';
import { darkRoomBrightness, useDarkRoom } from '@/shared/utils/darkRoom';

export const DarkRoomVeil: React.FC = () => {
  const on = useDarkRoom();
  if (!on) return null;
  return <View testID="dark-room-veil" pointerEvents="none" style={[StyleSheet.absoluteFill, styles.veil]} />;
};

/**
 * Turns the screen down while the dark room is on and the app is in front, and gives the old
 * brightness back when the switch goes off or the app leaves the screen. On iOS the brightness
 * belongs to the whole phone until it is locked, so giving it back matters.
 */
export const DarkRoomBrightness: React.FC = () => {
  const on = useDarkRoom();
  useEffect(() => {
    if (!on || Platform.OS === 'web') return undefined;
    let cancelled = false;
    let saved: number | null = null;

    const dim = async () => {
      try {
        if (!(await Brightness.isAvailableAsync())) return;
        const current = await Brightness.getBrightnessAsync();
        if (cancelled || saved !== null) return;
        saved = current;
        await Brightness.setBrightnessAsync(darkRoomBrightness(current));
      } catch {
        // The screen stays as it is.
      }
    };
    const restore = async () => {
      const value = saved;
      saved = null;
      if (value === null) return;
      try {
        if (Platform.OS === 'android') await Brightness.restoreSystemBrightnessAsync();
        else await Brightness.setBrightnessAsync(value);
      } catch {
        // Nothing more to do: Android drops the override with the app, iOS with the lock.
      }
    };

    void dim();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void dim();
      else void restore();
    });
    return () => {
      cancelled = true;
      subscription.remove();
      void restore();
    };
  }, [on]);
  return null;
};

const styles = StyleSheet.create({
  veil: Platform.OS === 'web'
    ? { zIndex: 9999, backgroundColor: 'rgb(210, 165, 120)', mixBlendMode: 'multiply' }
    : { zIndex: 9999, backgroundColor: 'rgba(90, 35, 0, 0.35)' },
});
