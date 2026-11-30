import React, { useCallback, useEffect, useState } from 'react';
import {
  Copy,
  Eraser,
  KeyRound,
  Lock,
  LogOut,
  NotebookPen,
  PencilLine,
  RefreshCw,
  Search,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  AUDIT_ACTION_LABELS,
  describeAuditDetails,
  fetchAccountDetail,
  fetchAccounts,
  fetchAccountSummary,
  fetchAudit,
  runAccountAction,
  type AccountAction,
  type AccountSummary,
  type AdminAccountDetail,
  type AdminAccountRow,
  type AdminAuditEntry,
} from '../../utils/adminAccountsApi';
import { ActionButton, Panel, Stat, formatDateTime, formatRelative } from './adminUi';

const PAGE_SIZE = 50;
type Sort = 'created' | 'last_seen' | 'name';
type PendingAction = 'lock' | 'unlock' | 'logout-all' | 'temp-pin' | 'clear-login-locks' | 'rename' | 'delete';

const fieldClass =
  'min-h-11 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm text-neutral-100 outline-none placeholder:text-neutral-500 focus:border-amber-200/60 focus:ring-1 focus:ring-amber-200/30';

const errorText = (error: unknown) => (error instanceof Error ? error.message : 'Có lỗi xảy ra.');

const StatusBadge: React.FC<{ row: Pick<AdminAccountRow, 'status' | 'pin_reset_required'> }> = ({ row }) => (
  <span className="flex flex-wrap gap-1">
    {row.status === 'locked'
      ? <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-xs font-semibold text-rose-200">Đang khóa</span>
      : <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-200">Hoạt động</span>}
    {row.pin_reset_required === 1 && (
      <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-xs font-semibold text-amber-100">Chờ đổi PIN</span>
    )}
  </span>
);

const ACTION_COPY: Record<PendingAction, { title: string; body: string; confirm: string }> = {
  lock: {
    title: 'Khóa tài khoản',
    body: 'Mọi thiết bị bị đăng xuất ngay. Cặp đôi không đăng nhập được cho tới khi bạn mở khóa.',
    confirm: 'Khóa',
  },
  unlock: { title: 'Mở khóa tài khoản', body: 'Cặp đôi đăng nhập lại được bằng mã PIN của họ.', confirm: 'Mở khóa' },
  'logout-all': { title: 'Đăng xuất mọi thiết bị', body: 'Cặp đôi phải đăng nhập lại trên mọi máy.', confirm: 'Đăng xuất hết' },
  'temp-pin': {
    title: 'Đặt mã PIN tạm',
    body: 'Mã PIN cũ hết hiệu lực và mọi thiết bị bị đăng xuất. Mã tạm chỉ hiện một lần. Lần đăng nhập tới, cặp đôi được nhắc đặt mã PIN mới.',
    confirm: 'Tạo mã tạm',
  },
  'clear-login-locks': {
    title: 'Gỡ khóa đăng nhập sai',
    body: 'Xóa bộ đếm nhập sai mã PIN của tên này trên mọi máy, để cặp đôi thử lại ngay.',
    confirm: 'Gỡ khóa',
  },
  rename: { title: 'Đổi tên tài khoản', body: 'Cặp đôi sẽ đăng nhập bằng tên mới.', confirm: 'Đổi tên' },
  delete: {
    title: 'Xóa tài khoản',
    body: 'Xóa hẳn tài khoản, lá đã mở, bộ bài riêng, ảnh riêng và mọi lần đăng nhập. Không thể hoàn tác. Nhật ký quản trị vẫn giữ dòng ghi việc xóa.',
    confirm: 'Xóa vĩnh viễn',
  },
};

const AccountDetail: React.FC<{
  accountId: string;
  onClose: () => void;
  onChanged: () => void;
}> = ({ accountId, onClose, onChanged }) => {
  const [detail, setDetail] = useState<AdminAccountDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [temporaryPin, setTemporaryPin] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [noteBusy, setNoteBusy] = useState(false);
  const [deleted, setDeleted] = useState(false);

  const load = useCallback(async () => {
    try {
      const next = await fetchAccountDetail(accountId);
      setDetail(next);
      setNote(next.account.admin_note ?? '');
      setError(null);
    } catch (loadError) {
      setError(errorText(loadError));
    }
  }, [accountId]);

  useEffect(() => {
    setDetail(null);
    setNotice(null);
    setPending(null);
    setTemporaryPin(null);
    setDeleted(false);
    void load();
  }, [load]);

  const account = detail?.account;

  const start = (action: PendingAction) => {
    setPending(action);
    setNotice(null);
    setError(null);
    setTemporaryPin(null);
    setInput(action === 'rename' ? account?.couple_name ?? '' : '');
  };

  const confirm = async () => {
    if (!pending || !account) return;
    const request: AccountAction =
      pending === 'lock' ? { action: 'lock', reason: input }
      : pending === 'rename' ? { action: 'rename', name: input }
      : pending === 'delete' ? { action: 'delete', confirmName: input }
      : { action: pending };
    setBusy(true);
    setError(null);
    try {
      const result = await runAccountAction(account.id, request);
      setPending(null);
      if (pending === 'delete') {
        setDeleted(true);
        setNotice(`Đã xóa tài khoản "${account.couple_name}".`);
        onChanged();
        return;
      }
      if (result.temporaryPin) setTemporaryPin(result.temporaryPin);
      setNotice(
        pending === 'logout-all' ? `Đã đăng xuất ${result.revoked ?? 0} thiết bị.`
        : pending === 'temp-pin' ? 'Đã tạo mã PIN tạm.'
        : `${ACTION_COPY[pending].title}: xong.`,
      );
      await load();
      onChanged();
    } catch (actionError) {
      setError(errorText(actionError));
    } finally {
      setBusy(false);
    }
  };

  const saveNote = async () => {
    if (!account) return;
    setNoteBusy(true);
    setError(null);
    try {
      await runAccountAction(account.id, { action: 'note', note });
      setNotice('Đã lưu ghi chú.');
      await load();
    } catch (noteError) {
      setError(errorText(noteError));
    } finally {
      setNoteBusy(false);
    }
  };

  const needsInput = pending === 'lock' || pending === 'rename' || pending === 'delete';
  const canConfirm = !busy && (
    pending === 'rename' ? input.trim().length >= 2
    : pending === 'delete' ? input === account?.couple_name
    : true
  );
  const liveSessions = detail?.sessions.filter((session) => !session.revoked_at) ?? [];

  return (
    <Panel
      title={deleted ? 'Tài khoản đã xóa' : account ? account.couple_name : 'Tài khoản'}
      action={(
        <button type="button" onClick={onClose} aria-label="Đóng chi tiết" className="grid h-9 w-9 place-items-center rounded-full border border-white/10 text-neutral-300 hover:text-white">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
      className="border-amber-200/20"
    >
      {error && <p role="alert" className="mb-3 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-100">{error}</p>}
      {notice && <p role="status" className="mb-3 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-100">{notice}</p>}
      {temporaryPin && (
        <div className="mb-3 rounded-xl border border-amber-300/40 bg-amber-400/10 p-3">
          <p className="text-xs text-amber-100">Mã PIN tạm, chỉ hiện một lần. Gửi cho cặp đôi qua kênh riêng của họ:</p>
          <div className="mt-2 flex items-center gap-2">
            <code className="rounded-lg bg-black/40 px-3 py-1.5 text-lg font-bold tracking-[0.3em] text-amber-50">{temporaryPin}</code>
            <button
              type="button"
              onClick={() => void navigator.clipboard?.writeText(temporaryPin).then(() => setNotice('Đã chép mã PIN tạm.'), () => undefined)}
              className="flex min-h-9 items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs font-semibold text-neutral-100"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Chép
            </button>
          </div>
        </div>
      )}
      {!deleted && !account && !error && <p className="text-xs text-neutral-400">Đang tải…</p>}
      {!deleted && account && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Lá đã mở" value={account.total_cards_opened ?? 0} hint={`${account.games_played ?? 0} ván`} />
            <Stat label="Lá tự viết" value={account.custom_cards ?? 0} hint={`Ẩn ${account.hidden_cards ?? 0} lá`} />
            <Stat label="Ảnh riêng" value={account.images} />
            <Stat label="Lần đăng nhập" value={account.login_count ?? 0} />
          </div>
          <dl className="grid gap-x-4 gap-y-1.5 text-xs sm:grid-cols-2">
            <div className="flex justify-between gap-2"><dt className="text-neutral-400">Trạng thái</dt><dd><StatusBadge row={account} /></dd></div>
            <div className="flex justify-between gap-2"><dt className="text-neutral-400">Tạo lúc</dt><dd className="text-neutral-200">{formatDateTime(account.created_at)}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-neutral-400">Dùng gần nhất</dt><dd className="text-neutral-200">{formatRelative(account.last_seen_at ?? account.last_login_at)}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-neutral-400">Đăng nhập gần nhất</dt><dd className="text-neutral-200">{formatDateTime(account.last_login_at)}</dd></div>
            {account.status === 'locked' && (
              <div className="flex justify-between gap-2 sm:col-span-2">
                <dt className="text-neutral-400">Khóa lúc</dt>
                <dd className="text-right text-rose-100">{formatDateTime(account.locked_at)}{account.locked_reason ? ` · ${account.locked_reason}` : ''}</dd>
              </div>
            )}
          </dl>

          <div>
            <p className="text-xs font-semibold text-neutral-300">Thiết bị đang đăng nhập ({liveSessions.length})</p>
            {liveSessions.length === 0 ? (
              <p className="mt-1 text-xs text-neutral-500">Không có.</p>
            ) : (
              <ul className="mt-1 space-y-1 text-xs text-neutral-200">
                {liveSessions.map((session) => (
                  <li key={session.id} className="flex justify-between gap-2 rounded-lg bg-white/[0.03] px-3 py-1.5">
                    <span>{session.device_label ?? 'Thiết bị'}</span>
                    <span className="text-neutral-400">{formatRelative(session.last_seen_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {account.status === 'locked'
              ? <ActionButton icon={Unlock} onClick={() => start('unlock')}>Mở khóa</ActionButton>
              : <ActionButton icon={Lock} onClick={() => start('lock')}>Khóa</ActionButton>}
            <ActionButton icon={LogOut} onClick={() => start('logout-all')} disabled={liveSessions.length === 0}>Đăng xuất mọi máy</ActionButton>
            <ActionButton icon={KeyRound} onClick={() => start('temp-pin')}>Đặt mã PIN tạm</ActionButton>
            <ActionButton icon={Eraser} onClick={() => start('clear-login-locks')}>Gỡ khóa nhập sai</ActionButton>
            <ActionButton icon={PencilLine} onClick={() => start('rename')}>Đổi tên</ActionButton>
            <ActionButton icon={Trash2} onClick={() => start('delete')}>Xóa tài khoản</ActionButton>
          </div>

          {pending && (
            <div className={`rounded-xl border p-3 ${pending === 'delete' ? 'border-rose-400/40 bg-rose-500/10' : 'border-white/10 bg-white/[0.03]'}`}>
              <p className="text-sm font-semibold text-neutral-100">{ACTION_COPY[pending].title}</p>
              <p className="mt-1 text-xs leading-relaxed text-neutral-300">{ACTION_COPY[pending].body}</p>
              {needsInput && (
                <label className="mt-2 block text-xs text-neutral-300">
                  {pending === 'lock' ? 'Lý do (không bắt buộc, chỉ Admin thấy)' : pending === 'rename' ? 'Tên mới' : `Gõ đúng tên "${account.couple_name}" để xác nhận`}
                  <input
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    maxLength={pending === 'lock' ? 200 : 120}
                    autoComplete="off"
                    className={`mt-1 ${fieldClass}`}
                  />
                </label>
              )}
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => void confirm()}
                  disabled={!canConfirm}
                  className={`min-h-11 rounded-xl px-4 text-xs font-bold disabled:opacity-40 ${pending === 'delete' ? 'bg-rose-600 text-white' : 'bg-[linear-gradient(135deg,#f7e7b0,#cda95c)] text-[#1a1008]'}`}
                >
                  {busy ? 'Đang làm…' : ACTION_COPY[pending].confirm}
                </button>
                <button type="button" onClick={() => setPending(null)} className="min-h-11 rounded-xl border border-white/10 px-4 text-xs font-semibold text-neutral-200">
                  Hủy
                </button>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="admin-account-note" className="flex items-center gap-1.5 text-xs font-semibold text-neutral-300">
              <NotebookPen className="h-3.5 w-3.5" aria-hidden="true" /> Ghi chú hỗ trợ (chỉ Admin thấy)
            </label>
            <textarea
              id="admin-account-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={1000}
              rows={3}
              className="mt-1 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-neutral-100 outline-none focus:border-amber-200/60"
            />
            <button
              type="button"
              onClick={() => void saveNote()}
              disabled={noteBusy || note === (account.admin_note ?? '')}
              className="mt-1 min-h-10 rounded-xl border border-white/10 px-4 text-xs font-semibold text-neutral-200 disabled:opacity-40"
            >
              {noteBusy ? 'Đang lưu…' : 'Lưu ghi chú'}
            </button>
          </div>

          {detail.audit.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-neutral-300">Thao tác Admin trên tài khoản này</p>
              <ul className="mt-1 space-y-1 text-xs">
                {detail.audit.map((entry) => (
                  <li key={entry.id} className="flex flex-wrap justify-between gap-x-3 rounded-lg bg-white/[0.03] px-3 py-1.5 text-neutral-300">
                    <span className="text-neutral-100">{AUDIT_ACTION_LABELS[entry.action] ?? entry.action}{describeAuditDetails(entry) ? ` · ${describeAuditDetails(entry)}` : ''}</span>
                    <span className="text-neutral-500">{formatDateTime(entry.created_at)} · {entry.actor_email}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Panel>
  );
};

const AuditLog: React.FC<{ refreshKey: number }> = ({ refreshKey }) => {
  const [entries, setEntries] = useState<AdminAuditEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [more, setMore] = useState(false);

  useEffect(() => {
    fetchAudit({ limit: 50 })
      .then((result) => { setEntries(result.entries); setMore(result.entries.length === 50); setError(null); })
      .catch((loadError) => setError(errorText(loadError)));
  }, [refreshKey]);

  const loadMore = async () => {
    const last = entries?.at(-1);
    if (!last) return;
    try {
      const result = await fetchAudit({ limit: 50, before: last.created_at });
      setEntries([...(entries ?? []), ...result.entries]);
      setMore(result.entries.length === 50);
    } catch (loadError) {
      setError(errorText(loadError));
    }
  };

  return (
    <Panel title="Nhật ký quản trị">
      {error && <p className="text-xs text-rose-200">{error}</p>}
      {!entries && !error && <p className="text-xs text-neutral-400">Đang tải…</p>}
      {entries?.length === 0 && <p className="text-xs text-neutral-400">Chưa có thao tác nào.</p>}
      {entries && entries.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-xs">
            <thead className="text-neutral-400">
              <tr>
                <th className="py-2 font-medium">Lúc</th>
                <th className="py-2 font-medium">Thao tác</th>
                <th className="py-2 font-medium">Tài khoản</th>
                <th className="py-2 font-medium">Người làm</th>
              </tr>
            </thead>
            <tbody className="text-neutral-200">
              {entries.map((entry) => (
                <tr key={entry.id} className="border-t border-white/[0.06] align-top">
                  <td className="whitespace-nowrap py-2 text-neutral-400">{formatDateTime(entry.created_at)}</td>
                  <td className="py-2">
                    {AUDIT_ACTION_LABELS[entry.action] ?? entry.action}
                    {describeAuditDetails(entry) && <span className="block text-neutral-400">{describeAuditDetails(entry)}</span>}
                  </td>
                  <td className="py-2">{entry.target_label ?? entry.target_id ?? '—'}</td>
                  <td className="py-2 text-neutral-400">{entry.actor_email}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {more && (
        <button type="button" onClick={() => void loadMore()} className="mt-3 min-h-10 rounded-xl border border-white/10 px-4 text-xs font-semibold text-neutral-200">
          Xem thêm
        </button>
      )}
    </Panel>
  );
};

/** Admin: how many accounts and sign-ins, the account list and every action on one account. */
export const AdminAccounts: React.FC = () => {
  const [summary, setSummary] = useState<AccountSummary | null>(null);
  const [rows, setRows] = useState<AdminAccountRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [sort, setSort] = useState<Sort>('created');
  const [lockedOnly, setLockedOnly] = useState(false);
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    fetchAccountSummary().then(setSummary).catch((loadError) => setError(errorText(loadError)));
  }, [refreshKey]);

  useEffect(() => {
    fetchAccounts({ query: appliedQuery, sort, status: lockedOnly ? 'locked' : 'all', limit: PAGE_SIZE, offset })
      .then((result) => { setRows(result.accounts); setTotal(result.total); setError(null); })
      .catch((loadError) => setError(errorText(loadError)));
  }, [appliedQuery, sort, lockedOnly, offset, refreshKey]);

  const refresh = () => setRefreshKey((value) => value + 1);
  const days = [...(summary?.days ?? [])].reverse().slice(0, 14);

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-100">{error}</p>}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Tổng tài khoản" value={summary?.total ?? '—'} />
        <Stat label="Mới hôm nay" value={summary?.newToday ?? '—'} tone="text-emerald-300" hint={summary ? `7 ngày: ${summary.new7} · 30 ngày: ${summary.new30}` : undefined} />
        <Stat label="Hoạt động 7 ngày" value={summary?.active7 ?? '—'} tone="text-rose-200" hint={summary ? `30 ngày: ${summary.active30}` : undefined} />
        <Stat label="Thiết bị đang đăng nhập" value={summary?.signedInDevices ?? '—'} />
        <Stat label="Tài khoản bị khóa" value={summary?.locked ?? '—'} tone={summary?.locked ? 'text-rose-300' : 'text-neutral-50'} />
        <Stat label="Chờ đổi mã PIN" value={summary?.pinResetPending ?? '—'} tone={summary?.pinResetPending ? 'text-amber-200' : 'text-neutral-50'} />
        <Stat label="Máy bị khóa PIN" value={summary?.lockedDevices ?? '—'} hint="Nhập sai 5 lần, chờ 15 phút" />
        <Stat label="Đăng nhập hôm nay" value={summary?.days.at(-1)?.logins ?? '—'} hint={summary?.days.at(-1) ? `Sai PIN: ${summary.days.at(-1)?.failedLogins}` : undefined} />
      </div>

      {selected && <AccountDetail accountId={selected} onClose={() => setSelected(null)} onChanged={refresh} />}

      <Panel
        title={`Danh sách tài khoản (${total})`}
        action={(
          <button type="button" onClick={refresh} aria-label="Tải lại" className="grid h-9 w-9 place-items-center rounded-full border border-white/10 text-neutral-300 hover:text-white">
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      >
        <form
          className="mb-3 flex flex-wrap gap-2"
          onSubmit={(event) => { event.preventDefault(); setOffset(0); setAppliedQuery(query.trim()); }}
        >
          <label className="relative min-w-[12rem] flex-1">
            <span className="sr-only">Tìm theo tên</span>
            <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-neutral-500" aria-hidden="true" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm theo tên" className={`${fieldClass} pl-9`} />
          </label>
          <label>
            <span className="sr-only">Sắp xếp</span>
            <select value={sort} onChange={(event) => { setOffset(0); setSort(event.target.value as Sort); }} className={fieldClass}>
              <option value="created">Mới tạo trước</option>
              <option value="last_seen">Dùng gần đây trước</option>
              <option value="name">Theo tên</option>
            </select>
          </label>
          <label className="flex min-h-11 items-center gap-2 rounded-xl border border-white/10 px-3 text-xs text-neutral-200">
            <input type="checkbox" checked={lockedOnly} onChange={(event) => { setOffset(0); setLockedOnly(event.target.checked); }} />
            Chỉ tài khoản bị khóa
          </label>
          <button type="submit" className="min-h-11 rounded-xl border border-white/10 px-4 text-xs font-semibold text-neutral-100">Tìm</button>
        </form>

        {!rows && !error && <p className="text-xs text-neutral-400">Đang tải…</p>}
        {rows?.length === 0 && <p className="text-xs text-neutral-400">Không có tài khoản nào khớp.</p>}
        {rows && rows.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="text-neutral-400">
                <tr>
                  <th className="py-2 font-medium">Tên</th>
                  <th className="py-2 font-medium">Tạo lúc</th>
                  <th className="py-2 font-medium">Dùng gần nhất</th>
                  <th className="py-2 text-right font-medium">Đăng nhập</th>
                  <th className="py-2 text-right font-medium">Máy</th>
                  <th className="py-2 text-right font-medium">Ván</th>
                  <th className="py-2 text-right font-medium">Lá đã mở</th>
                  <th className="py-2 text-right font-medium">Lá riêng</th>
                  <th className="py-2 pl-3 font-medium">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="text-neutral-200">
                {rows.map((row) => (
                  // The whole row opens the account (the name stays the button for the keyboard).
                  <tr key={row.id} onClick={() => setSelected(row.id)} className={`hover-row border-t border-white/[0.06] ${selected === row.id ? 'bg-amber-200/[0.06]' : ''}`}>
                    <td className="max-w-[14rem] py-2">
                      <button type="button" onClick={() => setSelected(row.id)} className="max-w-full truncate text-left font-semibold text-amber-100 underline-offset-2 hover:underline">
                        {row.couple_name}
                      </button>
                    </td>
                    <td className="py-2 text-neutral-400">{formatDateTime(row.created_at)}</td>
                    <td className="py-2 text-neutral-400">{formatRelative(row.last_seen_at ?? row.last_login_at)}</td>
                    <td className="py-2 text-right tabular-nums">{row.login_count ?? 0}</td>
                    <td className="py-2 text-right tabular-nums">{row.active_sessions}</td>
                    <td className="py-2 text-right tabular-nums">{row.games_played ?? 0}</td>
                    <td className="py-2 text-right tabular-nums">{row.total_cards_opened ?? 0}</td>
                    <td className="py-2 text-right tabular-nums">{row.custom_cards ?? 0}</td>
                    <td className="py-2 pl-3"><StatusBadge row={row} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {total > PAGE_SIZE && (
          <div className="mt-3 flex items-center gap-2 text-xs text-neutral-400">
            <button type="button" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))} className="min-h-10 rounded-xl border border-white/10 px-3 font-semibold text-neutral-200 disabled:opacity-40">Trước</button>
            <span>{offset + 1}–{Math.min(total, offset + PAGE_SIZE)} / {total}</span>
            <button type="button" disabled={offset + PAGE_SIZE >= total} onClick={() => setOffset(offset + PAGE_SIZE)} className="min-h-10 rounded-xl border border-white/10 px-3 font-semibold text-neutral-200 disabled:opacity-40">Sau</button>
          </div>
        )}
        <p className="mt-3 text-xs leading-relaxed text-neutral-500">
          Trang này chỉ hiện con số: không hiện lá nào cặp đôi đã mở, nội dung lá tự viết hay ảnh riêng.
        </p>
      </Panel>

      <Panel title="Theo ngày (giờ Việt Nam)">
        {days.length === 0 ? (
          <p className="text-xs text-neutral-400">Chưa có số liệu.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-xs">
              <thead className="text-neutral-400">
                <tr>
                  <th className="py-2 font-medium">Ngày</th>
                  <th className="py-2 text-right font-medium">Tạo mới</th>
                  <th className="py-2 text-right font-medium">Đăng nhập</th>
                  <th className="py-2 text-right font-medium">Sai PIN</th>
                  <th className="py-2 text-right font-medium">Máy bị khóa</th>
                  <th className="py-2 text-right font-medium">Xóa</th>
                </tr>
              </thead>
              <tbody className="tabular-nums text-neutral-200">
                {days.map((day) => (
                  <tr key={day.day} className="border-t border-white/[0.06]">
                    <td className="py-2">{day.day.split('-').reverse().join('/')}</td>
                    <td className="py-2 text-right">{day.registrations}</td>
                    <td className="py-2 text-right">{day.logins}</td>
                    <td className="py-2 text-right">{day.failedLogins}</td>
                    <td className="py-2 text-right">{day.lockedDevices}</td>
                    <td className="py-2 text-right">{day.deletions}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <AuditLog refreshKey={refreshKey} />
    </div>
  );
};
