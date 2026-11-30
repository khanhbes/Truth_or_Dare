/**
 * The synchronous `localStorage` (the browser's on web, the SQLite one from
 * localStorage.native.ts on iOS and Android), or null where it cannot be used.
 * For the small choices the shared code keeps on the device (cardFeedback, playMetrics).
 */
export const deviceStorage = (): Storage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};
