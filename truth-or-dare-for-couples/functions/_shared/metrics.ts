/// <reference types="@cloudflare/workers-types" />

import type { PlayReport } from '../../src/utils/playMetrics';
import { vietnamDay } from './coupleSchema';

/** Long games all land in the last bucket. */
export const MINUTES_BUCKET_CAP = 180;

const END_COLUMN: Record<PlayReport['endReason'], string> = {
  have_sex: 'end_have_sex',
  pink_complete: 'end_pink_complete',
  no_cards: 'end_no_cards',
  manual: 'end_manual',
  abandoned: 'end_abandoned',
};

/** One report becomes counter updates for its day; nothing else is kept. */
export const buildPlayReportStatements = (db: D1Database, report: PlayReport, now = Date.now()): D1PreparedStatement[] => {
  const day = vietnamDay(now);
  const end = END_COLUMN[report.endReason];
  const statements: D1PreparedStatement[] = [
    db.prepare(
      `INSERT INTO game_stats_daily (day, play_style, game_length, games, minutes_total, ${end})
       VALUES (?, ?, ?, 1, ?, 1)
       ON CONFLICT(day, play_style, game_length) DO UPDATE SET
         games = games + 1, minutes_total = minutes_total + excluded.minutes_total, ${end} = ${end} + 1`,
    ).bind(day, report.playStyle, report.gameLength, report.minutes),
    db.prepare(
      `INSERT INTO game_minutes_daily (day, bucket, games) VALUES (?, ?, 1)
       ON CONFLICT(day, bucket) DO UPDATE SET games = games + 1`,
    ).bind(day, Math.min(MINUTES_BUCKET_CAP, report.minutes)),
  ];
  for (const card of report.cards) {
    statements.push(db.prepare(
      `INSERT INTO card_stats_daily (day, card_id, shown, completed, skipped, rerolled, liked, not_for_us, broken)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(day, card_id) DO UPDATE SET
         shown = shown + excluded.shown, completed = completed + excluded.completed,
         skipped = skipped + excluded.skipped, rerolled = rerolled + excluded.rerolled,
         liked = liked + excluded.liked, not_for_us = not_for_us + excluded.not_for_us,
         broken = broken + excluded.broken`,
    ).bind(day, card.id, card.shown, card.completed, card.skipped, card.rerolled, card.liked, card.notForUs, card.broken));
  }
  return statements;
};

export interface MetricsOverview {
  days: number;
  since: string;
  games: number;
  minutesTotal: number;
  medianMinutes: number | null;
  ends: Record<PlayReport['endReason'], number>;
  byStyle: Array<{ playStyle: string; gameLength: string; games: number; minutesTotal: number }>;
  perDay: Array<{ day: string; games: number }>;
  cards: Array<{
    cardId: string;
    shown: number;
    completed: number;
    skipped: number;
    rerolled: number;
    liked: number;
    notForUs: number;
    broken: number;
  }>;
}

/** The median from minute buckets (the middle game's bucket). */
export const medianFromBuckets = (buckets: ReadonlyArray<{ bucket: number; games: number }>): number | null => {
  const total = buckets.reduce((sum, row) => sum + row.games, 0);
  if (total === 0) return null;
  const sorted = [...buckets].sort((a, b) => a.bucket - b.bucket);
  let seen = 0;
  for (const row of sorted) {
    seen += row.games;
    if (seen * 2 >= total) return row.bucket;
  }
  return sorted[sorted.length - 1].bucket;
};

export const readMetricsOverview = async (db: D1Database, days: number, now = Date.now()): Promise<MetricsOverview> => {
  const since = vietnamDay(now - (days - 1) * 24 * 60 * 60 * 1000);
  const [styles, minutes, perDay, cards] = await Promise.all([
    db.prepare(
      `SELECT play_style, game_length, SUM(games) AS games, SUM(minutes_total) AS minutes_total,
              SUM(end_have_sex) AS end_have_sex, SUM(end_pink_complete) AS end_pink_complete,
              SUM(end_no_cards) AS end_no_cards, SUM(end_manual) AS end_manual, SUM(end_abandoned) AS end_abandoned
         FROM game_stats_daily WHERE day >= ? GROUP BY play_style, game_length`,
    ).bind(since).all<Record<string, number | string>>(),
    db.prepare('SELECT bucket, SUM(games) AS games FROM game_minutes_daily WHERE day >= ? GROUP BY bucket')
      .bind(since).all<{ bucket: number; games: number }>(),
    db.prepare('SELECT day, SUM(games) AS games FROM game_stats_daily WHERE day >= ? GROUP BY day ORDER BY day')
      .bind(since).all<{ day: string; games: number }>(),
    db.prepare(
      `SELECT card_id, SUM(shown) AS shown, SUM(completed) AS completed, SUM(skipped) AS skipped,
              SUM(rerolled) AS rerolled, SUM(liked) AS liked, SUM(not_for_us) AS not_for_us, SUM(broken) AS broken
         FROM card_stats_daily WHERE day >= ? GROUP BY card_id ORDER BY shown DESC LIMIT 1000`,
    ).bind(since).all<Record<string, number | string>>(),
  ]);
  const ends: MetricsOverview['ends'] = { have_sex: 0, pink_complete: 0, no_cards: 0, manual: 0, abandoned: 0 };
  let games = 0;
  let minutesTotal = 0;
  for (const row of styles.results) {
    games += Number(row.games) || 0;
    minutesTotal += Number(row.minutes_total) || 0;
    for (const key of Object.keys(ends) as Array<keyof typeof ends>) ends[key] += Number(row[`end_${key}`]) || 0;
  }
  return {
    days,
    since,
    games,
    minutesTotal,
    medianMinutes: medianFromBuckets(minutes.results.map((row) => ({ bucket: Number(row.bucket), games: Number(row.games) }))),
    ends,
    byStyle: styles.results.map((row) => ({
      playStyle: String(row.play_style),
      gameLength: String(row.game_length),
      games: Number(row.games) || 0,
      minutesTotal: Number(row.minutes_total) || 0,
    })),
    perDay: perDay.results.map((row) => ({ day: row.day, games: Number(row.games) || 0 })),
    cards: cards.results.map((row) => ({
      cardId: String(row.card_id),
      shown: Number(row.shown) || 0,
      completed: Number(row.completed) || 0,
      skipped: Number(row.skipped) || 0,
      rerolled: Number(row.rerolled) || 0,
      liked: Number(row.liked) || 0,
      notForUs: Number(row.not_for_us) || 0,
      broken: Number(row.broken) || 0,
    })),
  };
};
