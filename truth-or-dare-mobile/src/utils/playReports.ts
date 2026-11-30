/**
 * Sends a game's anonymous report (shared/utils/playMetrics.ts) to the admin's "Số liệu" page,
 * as the web's App.tsx does: once per game, never for a game without a played card, never a
 * card outside the shared catalog, and nothing at all when "Gửi số liệu ẩn danh" is off in Setup.
 * The web uses sendBeacon; here a plain fetch, whose failure never reaches the couple.
 */
import type { CardResolutionEvent, GameLength, PlayStyle } from '@/shared/types';
import { buildPlayReport, isPlayMetricsOff, type PlayReportEnd } from '@/shared/utils/playMetrics';
import { loadCardFeedback } from '@/shared/utils/cardFeedback';
import type { SavedGameSession } from '@/shared/utils/gameSession';
import { apiUrl } from '@/platform/apiFetch';
import { deviceStorage } from '@/platform/deviceStorage';

export interface ReportedGame {
  startedAt: number | null;
  endedAt: number;
  resolutions: readonly CardResolutionEvent[];
  gameLength?: GameLength;
  /** Cổ điển or Biến tấu; settings saved before Biến tấu play Cổ điển. */
  playStyle?: PlayStyle;
  /** Cards made favourite during the game, when that is known. */
  likedCardIds?: readonly string[];
}

/** Games already sent in this run of the app (by their start). */
const reported = new Set<number>();

export const reportGame = (endReason: PlayReportEnd, game: ReportedGame, publicCardIds: ReadonlySet<string>): void => {
  if (game.startedAt === null || game.resolutions.length === 0 || reported.has(game.startedAt)) return;
  reported.add(game.startedAt);
  const storage = deviceStorage();
  if (isPlayMetricsOff(storage)) return;
  const report = buildPlayReport({
    playStyle: game.playStyle === 'remix' ? 'remix' : 'classic',
    gameLength: game.gameLength,
    endReason,
    startedAt: game.startedAt,
    endedAt: game.endedAt,
    resolutions: game.resolutions,
    favoriteCardIds: game.likedCardIds,
    feedback: loadCardFeedback(storage),
    feedbackSince: game.startedAt,
    isPrivateCard: (id) => !publicCardIds.has(id),
  });
  try {
    void fetch(apiUrl('/api/metrics'), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(report),
      credentials: 'include',
    }).catch(() => undefined);
  } catch {
    // No network: the numbers are optional.
  }
};

/** A stored game thrown away (a new game over it, "Bỏ" on the first screen) was abandoned. */
export const reportDiscardedGame = (saved: SavedGameSession | null, publicCardIds: ReadonlySet<string>): void => {
  if (!saved) return;
  reportGame('abandoned', {
    startedAt: saved.startedAt,
    endedAt: saved.savedAt,
    resolutions: saved.cardResolutionEvents,
    gameLength: saved.settings.gameLength,
    playStyle: saved.settings.playStyle,
  }, publicCardIds);
};
