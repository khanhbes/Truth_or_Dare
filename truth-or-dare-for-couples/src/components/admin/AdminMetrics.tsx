import React, { useEffect, useMemo, useState } from 'react';
import type { CardItem } from '../../types';
import { fetchMetrics, type MetricsOverview } from '../../utils/adminAccountsApi';
import { Panel, Stat } from './adminUi';

type Range = 7 | 30 | 90;
type DeckFilter = 'all' | 'truth' | 'dare' | 'position';
type CardSort = 'skipRate' | 'shown' | 'notForUs' | 'liked';

const END_LABELS: Record<keyof MetricsOverview['ends'], string> = {
  have_sex: 'Tới lá Have Sex',
  pink_complete: 'Đầy Tim Hồng',
  no_cards: 'Hết lá',
  manual: 'Tự kết thúc sớm',
  abandoned: 'Bỏ dở',
};
const STYLE_LABELS: Record<string, string> = { classic: 'Cổ điển', remix: 'Biến tấu' };
const LENGTH_LABELS: Record<string, string> = { standard: 'Vừa', short: 'Ngắn' };

const percent = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : '—');

const cardStars = (card: CardItem | undefined): number | null =>
  card?.position?.difficultyStars ?? card?.progression?.difficultyStars ?? null;

const cardDeck = (card: CardItem | undefined): DeckFilter | null => {
  if (!card) return null;
  if (card.deck === 'position') return 'position';
  return card.type === 'truth' ? 'truth' : 'dare';
};

const DECK_LABELS: Record<Exclude<DeckFilter, 'all'>, string> = { truth: 'Sự thật', dare: 'Thử thách', position: 'Tư thế' };

/** Admin: anonymous play numbers, how games end and which cards couples skip. */
export const AdminMetrics: React.FC<{ cards: CardItem[] }> = ({ cards }) => {
  const [range, setRange] = useState<Range>(7);
  const [data, setData] = useState<MetricsOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deck, setDeck] = useState<DeckFilter>('all');
  const [minShown, setMinShown] = useState(3);
  const [sort, setSort] = useState<CardSort>('skipRate');

  useEffect(() => {
    setData(null);
    fetchMetrics(range)
      .then((next) => { setData(next); setError(null); })
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : 'Không tải được số liệu.'));
  }, [range]);

  const cardsById = useMemo(() => new Map(cards.map((card) => [card.id, card])), [cards]);

  const cardRows = useMemo(() => {
    if (!data) return [];
    const rows = data.cards
      .map((row) => ({ ...row, card: cardsById.get(row.cardId) }))
      .filter((row) => row.shown >= minShown && (deck === 'all' || cardDeck(row.card) === deck));
    const skipRate = (row: { shown: number; skipped: number; rerolled: number }) => (row.skipped + row.rerolled) / Math.max(1, row.shown);
    rows.sort((a, b) =>
      sort === 'shown' ? b.shown - a.shown
      : sort === 'notForUs' ? b.notForUs - a.notForUs || b.shown - a.shown
      : sort === 'liked' ? b.liked - a.liked || b.shown - a.shown
      : skipRate(b) - skipRate(a) || b.shown - a.shown);
    return rows.slice(0, 100);
  }, [data, cardsById, deck, minShown, sort]);

  const finished = data ? data.ends.have_sex + data.ends.pink_complete + data.ends.no_cards : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Khoảng thời gian">
        {([7, 30, 90] as const).map((days) => (
          <button
            key={days}
            type="button"
            aria-pressed={range === days}
            onClick={() => setRange(days)}
            className={`min-h-10 rounded-full px-4 text-xs font-semibold ${range === days ? 'bg-amber-200 text-[#1a1008]' : 'border border-white/10 text-neutral-300'}`}
          >
            {days} ngày
          </button>
        ))}
      </div>

      {error && <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-100">{error}</p>}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Số ván" value={data?.games ?? '—'} />
        <Stat label="Thời lượng trung vị" value={data?.medianMinutes != null ? `${data.medianMinutes} phút` : '—'} tone="text-amber-100" hint="Mục tiêu khoảng 70 phút" />
        <Stat label="Thời lượng trung bình" value={data && data.games > 0 ? `${Math.round(data.minutesTotal / data.games)} phút` : '—'} />
        <Stat label="Chơi tới cuối" value={data ? percent(finished, data.games) : '—'} tone="text-emerald-300" hint="Have Sex, đầy Tim Hồng hoặc hết lá" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Ván kết thúc thế nào">
          {!data || data.games === 0 ? (
            <p className="text-xs text-neutral-400">{data ? 'Chưa có ván nào trong khoảng này.' : 'Đang tải…'}</p>
          ) : (
            <table className="w-full text-left text-xs">
              <tbody className="tabular-nums text-neutral-200">
                {(Object.keys(END_LABELS) as Array<keyof MetricsOverview['ends']>).map((key) => (
                  <tr key={key} className="border-t border-white/[0.06] first:border-t-0">
                    <td className="py-2">{END_LABELS[key]}</td>
                    <td className="py-2 text-right">{data.ends[key]}</td>
                    <td className="w-16 py-2 text-right text-neutral-400">{percent(data.ends[key], data.games)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
        <Panel title="Theo kiểu chơi và độ dài">
          {!data || data.byStyle.length === 0 ? (
            <p className="text-xs text-neutral-400">{data ? 'Chưa có ván nào trong khoảng này.' : 'Đang tải…'}</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="text-neutral-400">
                <tr><th className="py-2 font-medium">Kiểu chơi</th><th className="py-2 font-medium">Độ dài</th><th className="py-2 text-right font-medium">Số ván</th><th className="py-2 text-right font-medium">Phút TB</th></tr>
              </thead>
              <tbody className="tabular-nums text-neutral-200">
                {data.byStyle.map((row) => (
                  <tr key={`${row.playStyle}-${row.gameLength}`} className="border-t border-white/[0.06]">
                    <td className="py-2">{STYLE_LABELS[row.playStyle] ?? row.playStyle}</td>
                    <td className="py-2">{LENGTH_LABELS[row.gameLength] ?? row.gameLength}</td>
                    <td className="py-2 text-right">{row.games}</td>
                    <td className="py-2 text-right">{row.games > 0 ? Math.round(row.minutesTotal / row.games) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
      </div>

      <Panel title="Lá bài: lá nào hay bị bỏ qua">
        <div className="mb-3 flex flex-wrap gap-2 text-xs">
          <label className="flex items-center gap-2 text-neutral-300">
            Bộ
            <select value={deck} onChange={(event) => setDeck(event.target.value as DeckFilter)} className="min-h-10 rounded-xl border border-white/10 bg-white/[0.04] px-2 text-neutral-100">
              <option value="all">Tất cả</option>
              <option value="truth">Sự thật</option>
              <option value="dare">Thử thách</option>
              <option value="position">Tư thế</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-neutral-300">
            Gặp ít nhất
            <select value={minShown} onChange={(event) => setMinShown(Number(event.target.value))} className="min-h-10 rounded-xl border border-white/10 bg-white/[0.04] px-2 text-neutral-100">
              {[1, 3, 10, 30].map((value) => <option key={value} value={value}>{value} lần</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 text-neutral-300">
            Xếp theo
            <select value={sort} onChange={(event) => setSort(event.target.value as CardSort)} className="min-h-10 rounded-xl border border-white/10 bg-white/[0.04] px-2 text-neutral-100">
              <option value="skipRate">Tỉ lệ bỏ qua hoặc đổi lá</option>
              <option value="notForUs">Số lần "không hợp"</option>
              <option value="liked">Số lần thích</option>
              <option value="shown">Số lần gặp</option>
            </select>
          </label>
        </div>
        {!data ? (
          <p className="text-xs text-neutral-400">Đang tải…</p>
        ) : cardRows.length === 0 ? (
          <p className="text-xs text-neutral-400">Chưa có lá nào đủ số lần gặp.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="text-neutral-400">
                <tr>
                  <th className="py-2 font-medium">Lá</th>
                  <th className="py-2 text-right font-medium">Gặp</th>
                  <th className="py-2 text-right font-medium">Làm</th>
                  <th className="py-2 text-right font-medium">Bỏ qua</th>
                  <th className="py-2 text-right font-medium">Đổi</th>
                  <th className="py-2 text-right font-medium">Thích</th>
                  <th className="py-2 text-right font-medium">Không hợp</th>
                  <th className="py-2 text-right font-medium">Báo lỗi</th>
                  <th className="py-2 text-right font-medium">Bỏ/đổi</th>
                </tr>
              </thead>
              <tbody className="tabular-nums text-neutral-200">
                {cardRows.map((row) => {
                  const deckId = cardDeck(row.card);
                  const stars = cardStars(row.card);
                  return (
                    <tr key={row.cardId} className="border-t border-white/[0.06] align-top">
                      <td className="max-w-[22rem] py-2">
                        <span className="line-clamp-2 text-neutral-100">{row.card?.content ?? row.cardId}</span>
                        <span className="text-neutral-500">
                          {deckId ? DECK_LABELS[deckId] : 'Lá không còn trong kho'}{stars ? ` · ${stars}★` : ''} · {row.cardId}
                        </span>
                      </td>
                      <td className="py-2 text-right">{row.shown}</td>
                      <td className="py-2 text-right">{row.completed}</td>
                      <td className="py-2 text-right">{row.skipped}</td>
                      <td className="py-2 text-right">{row.rerolled}</td>
                      <td className="py-2 text-right">{row.liked}</td>
                      <td className="py-2 text-right">{row.notForUs}</td>
                      <td className="py-2 text-right">{row.broken}</td>
                      <td className="py-2 text-right font-semibold">{percent(row.skipped + row.rerolled, row.shown)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs leading-relaxed text-neutral-500">
          Số liệu ẩn danh, cộng dồn theo ngày: không có tên, tài khoản hay thiết bị. Lá cặp đôi tự viết không bao giờ được gửi lên.
        </p>
      </Panel>
    </div>
  );
};
