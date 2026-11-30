/**
 * Sends a game's anonymous report (playMetrics.ts) to the admin's "Số liệu" page.
 * Best effort: a closing page still gets it out (sendBeacon), and a failure
 * never reaches the couple. Web only; the app sends with fetch.
 */
import type { PlayReport } from './playMetrics';

export const PLAY_REPORT_URL = '/api/metrics';

export const sendPlayReport = (report: PlayReport): void => {
  const body = JSON.stringify(report);
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function'
      && navigator.sendBeacon(PLAY_REPORT_URL, new Blob([body], { type: 'application/json' }))) return;
  } catch {
    // A refused beacon (blocked or too large) falls back to fetch.
  }
  try {
    void fetch(PLAY_REPORT_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
      keepalive: true,
      credentials: 'same-origin',
    }).catch(() => undefined);
  } catch {
    // No network API: the numbers are optional.
  }
};
