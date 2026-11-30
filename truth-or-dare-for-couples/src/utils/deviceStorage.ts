/** The browser's localStorage, or null where it is blocked (private mode, site settings). */
export const deviceStorage = (): Storage | null => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};
