import { useEffect } from 'react';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

const TAG = 'game-table';
/** A table nobody has touched for this long may dim like any other screen. */
const IDLE_LIMIT_MS = 10 * 60 * 1000;

/**
 * Keeps the screen on while a game is on the table: a dare leaves the phone untouched for a
 * minute or two, which is when it would lock. A new `touchedAt` starts the idle time again.
 */
export const useWakeLock = (active: boolean, touchedAt = 0) => {
  useEffect(() => {
    if (!active) return;
    let over = false;
    void activateKeepAwakeAsync(TAG).catch(() => undefined);
    const idleTimer = setTimeout(() => {
      over = true;
      void deactivateKeepAwake(TAG).catch(() => undefined);
    }, IDLE_LIMIT_MS);
    return () => {
      clearTimeout(idleTimer);
      if (!over) void deactivateKeepAwake(TAG).catch(() => undefined);
    };
  }, [active, touchedAt]);
};
