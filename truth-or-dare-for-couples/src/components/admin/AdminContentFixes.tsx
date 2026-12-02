import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, DatabaseBackup, ListChecks } from 'lucide-react';
import type { CardItem } from '../../types';
import {
  CONTENT_FIX_GROUP_LABELS,
  CONTENT_FIX_PATH_LABELS,
  describeFixValue,
  getContentFixStatus,
  getFixPaths,
  readFixPath,
  sameFixValue,
  validateContentFixPack,
  type ContentFixGroup,
  type ContentFixItem,
  type ContentFixPack,
  type ContentFixStatus,
} from '../../utils/contentFixes';
import { ActionButton, Panel } from './adminUi';

/** Packs written as files in data/content-fixes, loaded only when this page opens. */
const PACK_FILES = import.meta.glob<ContentFixPack>('../../../data/content-fixes/*.json', { import: 'default' });

const STATUS_COPY: Readonly<Record<ContentFixStatus, { label: string; tone: string }>> = {
  ready: { label: 'Chưa áp dụng', tone: 'bg-amber-300/15 text-amber-200' },
  done: { label: 'Đã có', tone: 'bg-emerald-400/15 text-emerald-200' },
  changed: { label: 'Lá đã đổi từ khi soạn', tone: 'bg-rose-400/15 text-rose-200' },
  missing: { label: 'Không thấy lá', tone: 'bg-white/10 text-neutral-300' },
};

const TYPE_NAMES = { truth: 'Sự thật', dare: 'Thử thách' } as const;
const LEVEL_NAMES = { gentle: 'Nhẹ nhàng', intimate: 'Thân mật', passionate: 'Nồng nhiệt' } as const;

const describeCard = (card: CardItem | undefined): string => {
  if (!card) return '';
  if (card.deck === 'position') return `Tư thế · ${describeFixValue('position.family', card.position?.family)}`;
  const stars = card.progression?.difficultyStars;
  return `${TYPE_NAMES[card.type]} · ${LEVEL_NAMES[card.level]}${stars ? ` · ${stars}★` : ''}`;
};

/** Ticked when the pack opens: items still to do, except those that wait for the owner's call. */
const isTickedByDefault = (item: ContentFixItem, status: ContentFixStatus): boolean => status === 'ready' && !item.optional;
const canApply = (status: ContentFixStatus): boolean => status === 'ready' || status === 'changed';

const FixValues: React.FC<{ item: ContentFixItem; card: CardItem | undefined; status: ContentFixStatus }> = ({ item, card, status }) => {
  if (item.action === 'create' && item.card) {
    const created = item.card;
    return (
      <div className="mt-2 rounded-lg bg-white/[0.03] px-3 py-2 text-xs leading-relaxed">
        <p className="text-neutral-400">
          {describeCard(created)} · {describeFixValue('progression.turnAudience', created.progression?.turnAudience)}
          {created.timerSeconds ? ` · ${created.timerSeconds} giây` : ''}
          {created.progression?.partnerStages ? ` · người kia phải ${describeFixValue('progression.partnerStages', created.progression.partnerStages)}` : ''}
        </p>
        <p className="mt-1 text-neutral-100">{created.content}</p>
        {created.hint && <p className="mt-0.5 italic text-neutral-400">Gợi ý: {created.hint}</p>}
      </div>
    );
  }
  if (item.action === 'delete') {
    return (
      <div className="mt-2 rounded-lg bg-white/[0.03] px-3 py-2 text-xs leading-relaxed">
        <p className="font-semibold text-rose-200">Xoá lá này</p>
        <p className="mt-1 text-neutral-400 line-through decoration-rose-300/60">{String(item.before?.content ?? card?.content ?? '')}</p>
      </div>
    );
  }
  return (
    <dl className="mt-2 space-y-1.5 rounded-lg bg-white/[0.03] px-3 py-2 text-xs leading-relaxed">
      {getFixPaths(item.after).map((path) => {
        const now = card ? readFixPath(card, path) : undefined;
        const drifted = status === 'changed' && !sameFixValue(now, item.before?.[path]) && !sameFixValue(now, item.after?.[path]);
        const long = path === 'content' || path === 'hint';
        return (
          <div key={path} className={long ? '' : 'flex flex-wrap items-baseline gap-x-2'}>
            <dt className="font-semibold text-neutral-400">{CONTENT_FIX_PATH_LABELS[path]}</dt>
            <dd className={long ? 'mt-0.5 space-y-0.5' : 'flex flex-wrap items-baseline gap-x-1.5'}>
              <span className="text-neutral-400 line-through decoration-white/30">{describeFixValue(path, item.before?.[path])}</span>
              {long ? <br /> : <span aria-hidden="true" className="text-neutral-400">→</span>}
              <span className="text-neutral-50">{describeFixValue(path, item.after?.[path])}</span>
              {drifted && <span className="block text-rose-200">Hiện tại: {describeFixValue(path, now)}</span>}
            </dd>
          </div>
        );
      })}
    </dl>
  );
};

export const AdminContentFixes: React.FC<{
  cards: readonly CardItem[];
  connected: boolean;
  /** Another admin action is running. */
  busy: boolean;
  onApply: (items: readonly ContentFixItem[], onProgress: (done: number, total: number) => void) => Promise<string>;
}> = ({ cards, connected, busy, onApply }) => {
  const packNames = useMemo(() => Object.keys(PACK_FILES).sort().reverse(), []);
  const [packName, setPackName] = useState(packNames[0] ?? '');
  const [pack, setPack] = useState<ContentFixPack | null>(null);
  const [loadError, setLoadError] = useState('');
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const cardById = useMemo(() => new Map(cards.map((card) => [card.id, card])), [cards]);
  const statuses = useMemo(
    () => new Map((pack?.items ?? []).map((item) => [item.id, getContentFixStatus(item, cardById.get(item.cardId))])),
    [pack, cardById],
  );

  useEffect(() => {
    if (!packName || !PACK_FILES[packName]) return;
    let active = true;
    setPack(null);
    setLoadError('');
    void PACK_FILES[packName]().then((loaded) => {
      if (!active) return;
      const problems = validateContentFixPack(loaded);
      if (problems.length) { setLoadError(problems.slice(0, 3).join(' ')); return; }
      setPack(loaded);
    }).catch(() => { if (active) setLoadError('Không đọc được gói sửa.'); });
    return () => { active = false; };
  }, [packName]);

  // Tick the items still to do once the pack and the cards are both there.
  useEffect(() => {
    if (!pack) return;
    setTicked(new Set(pack.items.filter((item) => isTickedByDefault(item, statuses.get(item.id) ?? 'missing')).map((item) => item.id)));
    // Only when another pack opens: a save that lands must not undo the owner's choices.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pack]);

  if (!packNames.length) {
    return <Panel><p className="text-xs text-neutral-400">Chưa có gói sửa nào trong data/content-fixes.</p></Panel>;
  }

  const items = pack?.items ?? [];
  const toApply = items.filter((item) => ticked.has(item.id) && canApply(statuses.get(item.id) ?? 'missing'));
  const count = (status: ContentFixStatus) => items.filter((item) => statuses.get(item.id) === status).length;
  const groups = (Object.keys(CONTENT_FIX_GROUP_LABELS) as ContentFixGroup[])
    .map((group) => ({ group, items: items.filter((item) => item.group === group) }))
    .filter((entry) => entry.items.length > 0);

  const setMany = (ids: readonly string[], on: boolean) => setTicked((current) => {
    const next = new Set(current);
    for (const id of ids) {
      if (on) next.add(id);
      else next.delete(id);
    }
    return next;
  });

  const apply = async () => {
    if (!toApply.length || progress) return;
    if (!window.confirm(
      `Áp dụng ${toApply.length} mục lên cloud? Hệ thống tạo bản sao lưu R2 trước, rồi lưu từng lá. Mỗi lá vẫn hoàn tác được trong "Dữ liệu & sao lưu" → Lịch sử thay đổi.`,
    )) return;
    setResult(null);
    setProgress({ done: 0, total: toApply.length });
    try {
      setResult({ ok: true, text: await onApply(toApply, (done, total) => setProgress({ done, total })) });
    } catch (error) {
      setResult({ ok: false, text: error instanceof Error ? error.message : 'Không thể áp dụng gói sửa.' });
    } finally {
      setProgress(null);
    }
  };

  return (
    <div className="space-y-4">
      <Panel>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 text-xs">
            {packNames.length > 1 ? (
              <label className="flex flex-wrap items-center gap-2 font-semibold text-neutral-100">
                Gói sửa
                <select
                  value={packName}
                  onChange={(event) => setPackName(event.target.value)}
                  className="min-h-9 rounded-lg border border-white/10 bg-[#120b10] px-2 text-xs text-neutral-100"
                >
                  {packNames.map((name) => <option key={name} value={name}>{name.split('/').pop()?.replace('.json', '')}</option>)}
                </select>
              </label>
            ) : (
              <p className="text-sm font-semibold text-neutral-100">{pack?.title ?? 'Đang mở gói sửa…'}</p>
            )}
            {pack?.note && <p className="mt-1 max-w-2xl leading-relaxed text-neutral-400">{pack.note}</p>}
            {pack && (
              <p className="mt-2 text-neutral-300" role="status">
                {items.length} mục · {count('ready')} chưa áp dụng · {count('done')} đã có
                {count('changed') > 0 && ` · ${count('changed')} lá đã đổi từ khi soạn`}
                {count('missing') > 0 && ` · ${count('missing')} không thấy lá`}
                {items.some((item) => item.optional) && ` · ${items.filter((item) => item.optional).length} chờ bạn chọn`}
              </p>
            )}
            {loadError && <p className="mt-2 text-rose-200" role="alert">{loadError}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMany(items.filter((item) => isTickedByDefault(item, statuses.get(item.id) ?? 'missing')).map((item) => item.id), true)}
              className="min-h-9 rounded-full border border-white/10 px-3 text-xs text-neutral-200 hover:border-white/25"
            >
              Chọn mục chưa áp dụng
            </button>
            <button
              type="button"
              onClick={() => setTicked(new Set())}
              className="min-h-9 rounded-full border border-white/10 px-3 text-xs text-neutral-200 hover:border-white/25"
            >
              Bỏ chọn hết
            </button>
            <ActionButton icon={DatabaseBackup} primary disabled={!connected || busy || Boolean(progress) || toApply.length === 0} onClick={() => void apply()}>
              Sao lưu rồi áp dụng {toApply.length > 0 ? `${toApply.length} mục` : ''}
            </ActionButton>
          </div>
        </div>
        {!connected && <p className="mt-3 text-xs text-amber-200">Cần kết nối cloud để áp dụng.</p>}
        {progress && (
          <p className="mt-3 text-xs text-amber-100" role="status" aria-live="polite">
            Đang sao lưu và áp dụng… {progress.done}/{progress.total}
          </p>
        )}
        {result && (
          <p className={`mt-3 rounded-xl border px-3 py-2 text-xs ${result.ok ? 'border-emerald-400/25 text-emerald-100' : 'border-rose-400/30 text-rose-100'}`} role="status" aria-live="polite">
            {result.text}
          </p>
        )}
      </Panel>

      {groups.map(({ group, items: inGroup }) => {
        const open = inGroup.filter((item) => canApply(statuses.get(item.id) ?? 'missing'));
        const chosen = open.filter((item) => ticked.has(item.id)).length;
        return (
          <details key={group} className="group rounded-2xl border border-white/[0.08] bg-[#160e14]/85" open={group === groups[0].group}>
            <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 py-3 sm:px-5 [&::-webkit-details-marker]:hidden">
              <ListChecks className="h-4 w-4 shrink-0 text-amber-200" aria-hidden="true" />
              <span className="flex-1 text-sm font-semibold text-neutral-100">
                {CONTENT_FIX_GROUP_LABELS[group]}
                <span className="ml-2 text-xs font-normal text-neutral-400">{inGroup.length} mục · chọn {chosen}/{open.length}</span>
              </span>
              <ChevronDown className="h-4 w-4 shrink-0 text-neutral-400 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="border-t border-white/[0.06] px-4 pb-4 sm:px-5">
              {open.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-3 text-xs">
                  <button type="button" onClick={() => setMany(open.map((item) => item.id), true)} className="min-h-9 rounded-full border border-white/10 px-3 text-neutral-200 hover:border-white/25">Chọn cả nhóm</button>
                  <button type="button" onClick={() => setMany(open.map((item) => item.id), false)} className="min-h-9 rounded-full border border-white/10 px-3 text-neutral-200 hover:border-white/25">Bỏ cả nhóm</button>
                </div>
              )}
              <ul className="mt-1 divide-y divide-white/[0.06]">
                {inGroup.map((item) => {
                  const status = statuses.get(item.id) ?? 'missing';
                  const card = cardById.get(item.cardId);
                  const enabled = canApply(status);
                  const checkboxId = `fix-${item.id}`;
                  return (
                    <li key={item.id} className="py-3">
                      <div className="flex items-start gap-3">
                        <input
                          id={checkboxId}
                          type="checkbox"
                          className="mt-1 h-4 w-4 shrink-0 accent-amber-300"
                          checked={enabled && ticked.has(item.id)}
                          disabled={!enabled || Boolean(progress)}
                          onChange={(event) => setMany([item.id], event.target.checked)}
                        />
                        <div className="min-w-0 flex-1">
                          <label htmlFor={checkboxId} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                            <span className="font-mono font-semibold text-neutral-100">{item.cardId}</span>
                            <span className="text-neutral-400">{describeCard(card ?? item.card)}</span>
                            <span className={`rounded-full px-2 py-0.5 font-semibold ${STATUS_COPY[status].tone}`}>{STATUS_COPY[status].label}</span>
                            {item.optional && status !== 'done' && <span className="rounded-full bg-sky-400/15 px-2 py-0.5 font-semibold text-sky-200">Chờ bạn chọn</span>}
                          </label>
                          <p className="mt-1 text-xs leading-relaxed text-neutral-300">{item.reason}</p>
                          <FixValues item={item} card={card} status={status} />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </details>
        );
      })}
    </div>
  );
};
