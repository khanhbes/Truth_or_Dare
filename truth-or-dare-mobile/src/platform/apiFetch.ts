/**
 * Lets the files synced from the web call the server as they do on the web: `fetch('/api/…')`.
 *
 * On the web the page and the server share one address, so a path is enough. On a phone
 * there is no page address, so this puts EXPO_PUBLIC_API_URL in front of every `/api/` path
 * and sends the session cookie with it. Imported once, at the top of src/app/_layout.tsx.
 */
import { Platform } from 'react-native';

export const API_BASE = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '');

/** The full address of a server path, for code written for the app. */
export const apiUrl = (path: string): string => (Platform.OS === 'web' ? path : `${API_BASE}${path}`);

const installed = Symbol.for('tod.apiFetch');
type PatchedFetch = typeof fetch & { [installed]?: true };

if (Platform.OS !== 'web' && API_BASE && !(globalThis.fetch as PatchedFetch)[installed]) {
  const nativeFetch = globalThis.fetch.bind(globalThis);
  const apiFetch: PatchedFetch = (input, init) => {
    if (typeof input === 'string' && input.startsWith('/api/')) {
      return nativeFetch(`${API_BASE}${input}`, { ...init, credentials: 'include' });
    }
    return nativeFetch(input, init);
  };
  apiFetch[installed] = true;
  globalThis.fetch = apiFetch;
}
