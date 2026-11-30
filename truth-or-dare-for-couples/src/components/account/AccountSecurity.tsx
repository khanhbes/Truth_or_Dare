import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  ChevronDown,
  KeyRound,
  LogOut,
  Monitor,
  ShieldAlert,
  Smartphone,
  Trash2,
} from 'lucide-react';
import {
  changeCouplePin,
  deleteCoupleAccount,
  isValidCouplePin,
  listCoupleDevices,
  signOutOtherDevices,
  type CoupleDevice,
} from '../../utils/coupleSession';
import { deleteJournalOf } from '../../utils/gameJournal';
import { dialogPanelMotion } from '../../utils/motionTokens';
import { useDialogFocus } from '../useDialogFocus';

const errorText = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

/** "hôm nay 21:05", "hôm qua 08:10", otherwise the date. */
export const formatLastSeen = (iso: string, now = Date.now()): string => {
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return '';
  const date = new Date(time);
  const clock = date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  if (time >= today.getTime()) return `hôm nay ${clock}`;
  if (time >= today.getTime() - 24 * 60 * 60 * 1000) return `hôm qua ${clock}`;
  return date.toLocaleDateString('vi-VN');
};

/** "XÓA", or "XOA" for keyboards without Vietnamese accents, in any case. */
export const isDeleteWord = (value: string): boolean =>
  value.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toUpperCase() === 'XOA';

const inputClass =
  'mt-1 min-h-11 w-full rounded-xl border border-white/12 bg-white/[0.04] px-3 text-sm text-white outline-none transition-colors placeholder:text-neutral-400 focus:border-rose-400 focus:ring-1 focus:ring-rose-400/30';

const PinInput: React.FC<{
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
}> = ({ id, label, value, onChange, autoComplete }) => (
  <div>
    <label htmlFor={id} className="block text-xs font-medium text-neutral-300">{label}</label>
    <input
      id={id}
      type="password"
      inputMode="numeric"
      autoComplete={autoComplete}
      maxLength={8}
      value={value}
      onChange={(event) => onChange(event.target.value.replace(/[^0-9]/g, ''))}
      className={inputClass}
    />
  </div>
);

const DeviceList: React.FC = () => {
  const [devices, setDevices] = useState<CoupleDevice[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = async () => {
    setError(null);
    try {
      setDevices(await listCoupleDevices());
    } catch (loadError) {
      setError(errorText(loadError, 'Không tải được danh sách thiết bị.'));
    }
  };

  useEffect(() => { void load(); }, []);

  const others = devices?.filter((device) => !device.current).length ?? 0;

  const signOutOthers = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const revoked = await signOutOtherDevices();
      setNotice(revoked > 0 ? `Đã đăng xuất ${revoked} thiết bị khác.` : 'Không còn thiết bị nào khác.');
      await load();
    } catch (signOutError) {
      setError(errorText(signOutError, 'Không đăng xuất được các thiết bị khác.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="account-devices-title">
      <h3 id="account-devices-title" className="text-sm font-semibold text-neutral-100">Thiết bị đang đăng nhập</h3>
      {devices === null && !error && <p className="mt-2 text-xs text-neutral-400">Đang tải…</p>}
      {devices && (
        <ul className="mt-2 space-y-1.5">
          {devices.map((device, index) => {
            const Icon = /iPhone|iPad|Android|App/.test(device.deviceLabel) ? Smartphone : Monitor;
            return (
              <li key={`${device.createdAt}-${index}`} className="flex items-center gap-2.5 rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2">
                <Icon className="h-4 w-4 shrink-0 text-neutral-300" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-white">
                    {device.deviceLabel}
                    {device.current && (
                      <span className="ml-2 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-200">Máy này</span>
                    )}
                  </p>
                  <p className="text-xs text-neutral-400">Lần cuối: {formatLastSeen(device.lastSeenAt)}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {error && <p role="alert" className="mt-2 text-xs text-rose-200">{error}</p>}
      {notice && <p role="status" className="mt-2 text-xs text-emerald-200">{notice}</p>}
      {devices && (others > 0 ? (
        <button
          type="button"
          onClick={() => void signOutOthers()}
          disabled={busy}
          className="mt-2 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-sm font-semibold text-neutral-100 transition-colors hover:bg-white/10 disabled:opacity-50"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          {busy ? 'Đang đăng xuất…' : `Đăng xuất ${others} thiết bị khác`}
        </button>
      ) : (
        <p className="mt-2 text-xs text-neutral-400">Chỉ có máy này đang đăng nhập.</p>
      ))}
    </section>
  );
};

const ChangePinForm: React.FC<{ onChanged: () => void }> = ({ onChanged }) => {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setNotice(null);
    if (!isValidCouplePin(current) || !isValidCouplePin(next)) {
      setError('Mã PIN phải gồm từ 4 đến 8 chữ số.');
      return;
    }
    if (next !== repeat) {
      setError('Hai lần nhập mã PIN mới chưa giống nhau.');
      return;
    }
    if (next === current) {
      setError('Mã PIN mới cần khác mã hiện tại.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await changeCouplePin(current, next);
      setCurrent('');
      setNext('');
      setRepeat('');
      setNotice('Đã đổi mã PIN. Các thiết bị khác đã được đăng xuất.');
      onChanged();
    } catch (changeError) {
      setError(errorText(changeError, 'Không đổi được mã PIN.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(event) => void submit(event)} aria-labelledby="account-pin-title" className="space-y-2">
      <h3 id="account-pin-title" className="text-sm font-semibold text-neutral-100">Đổi mã PIN</h3>
      <PinInput id="account-pin-current" label="Mã PIN hiện tại" value={current} onChange={setCurrent} autoComplete="current-password" />
      <div className="grid grid-cols-2 gap-2">
        <PinInput id="account-pin-new" label="Mã PIN mới" value={next} onChange={setNext} autoComplete="new-password" />
        <PinInput id="account-pin-repeat" label="Nhập lại" value={repeat} onChange={setRepeat} autoComplete="new-password" />
      </div>
      {error && <p role="alert" className="text-xs text-rose-200">{error}</p>}
      {notice && <p role="status" className="text-xs text-emerald-200">{notice}</p>}
      <button
        type="submit"
        disabled={busy}
        className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-amber-300/30 bg-amber-500/10 px-3 text-sm font-semibold text-amber-100 transition-colors hover:bg-amber-500/20 disabled:opacity-50"
      >
        <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
        {busy ? 'Đang đổi…' : 'Đổi mã PIN'}
      </button>
    </form>
  );
};

const DeleteAccountDialog: React.FC<{
  coupleName: string;
  gameInProgress: boolean;
  onCancel: () => void;
  onDeleted: () => void;
}> = ({ coupleName, gameInProgress, onCancel, onDeleted }) => {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const doneRef = useRef<HTMLButtonElement>(null);
  const [done, setDone] = useState(false);
  // Once the account is gone, every way out signs this device out too.
  const close = done ? onDeleted : onCancel;
  const panelRef = useDialogFocus<HTMLDivElement>({ onEscape: close, initialFocusRef: cancelRef });
  const shouldReduceMotion = useReducedMotion();
  const titleId = useId();
  const [pin, setPin] = useState('');
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = isValidCouplePin(pin) && isDeleteWord(word);

  useEffect(() => { if (done) doneRef.current?.focus(); }, [done]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      await deleteCoupleAccount(pin);
      deleteJournalOf(coupleName);
      setDone(true);
    } catch (deleteError) {
      setError(errorText(deleteError, 'Không xóa được tài khoản lúc này.'));
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[130] grid place-items-center bg-black/75 p-4 backdrop-blur-sm"
      onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}
    >
      <motion.div
        ref={panelRef}
        tabIndex={-1}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        {...dialogPanelMotion(Boolean(shouldReduceMotion))}
        className="max-h-[calc(100svh-2rem)] w-full max-w-sm overflow-y-auto rounded-2xl border border-rose-400/25 bg-[#171014] p-6 text-white shadow-[0_24px_80px_rgba(0,0,0,.6)]"
      >
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-rose-500/15 text-rose-200" aria-hidden="true">
          <Trash2 className="h-5 w-5" />
        </div>
        {done ? (
          <>
            <h2 id={titleId} className="mt-4 text-center font-serif-romantic text-xl font-bold">Đã xóa tài khoản</h2>
            <p className="mt-2 text-center text-sm leading-relaxed text-neutral-300">
              Tài khoản và dữ liệu của hai bạn đã được xóa khỏi máy chủ. Bản sao lưu cũ tự hết hạn sau tối đa 12 tuần.
            </p>
            <button
              ref={doneRef}
              type="button"
              onClick={onDeleted}
              className="mt-6 min-h-11 w-full rounded-full bg-rose-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-rose-500"
            >
              Về màn đầu
            </button>
          </>
        ) : (
          <form onSubmit={(event) => void submit(event)}>
            <h2 id={titleId} className="mt-4 text-center font-serif-romantic text-xl font-bold">Xóa tài khoản này?</h2>
            <p className="mt-2 text-sm leading-relaxed text-neutral-300">
              Tài khoản <strong className="text-white">“{coupleName}”</strong> sẽ bị xóa ngay khỏi máy chủ, cùng lá đã mở,
              bộ bài riêng và ảnh riêng. Nhật ký của tài khoản trên máy này cũng bị xóa. Không thể hoàn tác.
              {gameInProgress && ' Ván đang chơi sẽ dừng.'}
            </p>
            <div className="mt-4 space-y-2 text-left">
              <PinInput id="delete-account-pin" label="Mã PIN của tài khoản" value={pin} onChange={setPin} autoComplete="current-password" />
              <div>
                <label htmlFor="delete-account-word" className="block text-xs font-medium text-neutral-300">Gõ chữ XÓA để xác nhận</label>
                <input
                  id="delete-account-word"
                  type="text"
                  autoComplete="off"
                  autoCapitalize="characters"
                  value={word}
                  onChange={(event) => setWord(event.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
            {error && <p role="alert" className="mt-3 text-sm text-rose-200">{error}</p>}
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                ref={cancelRef}
                type="button"
                onClick={onCancel}
                className="min-h-11 rounded-full border border-white/15 bg-white/[0.04] px-4 text-sm font-semibold text-neutral-100 transition-colors hover:bg-white/[0.08]"
              >
                Giữ tài khoản
              </button>
              <button
                type="submit"
                disabled={!ready || busy}
                className="min-h-11 rounded-full bg-rose-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-rose-500 disabled:opacity-40"
              >
                {busy ? 'Đang xóa…' : 'Xóa vĩnh viễn'}
              </button>
            </div>
          </form>
        )}
      </motion.div>
    </div>,
    document.body,
  );
};

interface AccountSecurityProps {
  coupleName: string;
  /** Signed in with a temporary PIN: the PIN form opens with a reminder. */
  mustChangePin: boolean;
  gameInProgress: boolean;
  /** After the account is gone: sign this device out and leave. */
  onDeleted: () => void;
}

/** Devices, PIN and deleting the account, folded away unless a new PIN is due. */
export const AccountSecurity: React.FC<AccountSecurityProps> = ({ coupleName, mustChangePin, gameInProgress, onDeleted }) => {
  const [pinDue, setPinDue] = useState(mustChangePin);
  const [open, setOpen] = useState(mustChangePin);
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <div className="mt-4">
      {pinDue && (
        <div role="status" className="mb-3 flex items-start gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 text-sm leading-relaxed text-amber-100">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Hai bạn đang dùng mã PIN tạm. Hãy đặt mã PIN mới của riêng mình ở bên dưới.</span>
        </div>
      )}
      <button
        type="button"
        aria-expanded={open}
        aria-controls="account-security-panel"
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/20 px-4 text-sm font-semibold text-neutral-200 transition-colors hover:border-white/25 hover:text-white"
      >
        <span>Bảo mật và thiết bị</span>
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div id="account-security-panel" className="mt-2 space-y-5 rounded-2xl border border-white/10 bg-black/30 p-4">
          <DeviceList />
          <ChangePinForm onChanged={() => setPinDue(false)} />
          <section aria-labelledby="account-delete-title" className="border-t border-white/10 pt-4">
            <h3 id="account-delete-title" className="text-sm font-semibold text-neutral-100">Xóa tài khoản</h3>
            <p className="mt-1 text-xs leading-relaxed text-neutral-400">
              Xóa hẳn tài khoản, lá đã mở, bộ bài riêng và ảnh riêng khỏi máy chủ.
            </p>
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="mt-2 flex min-h-11 items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-950/40 px-4 text-sm font-semibold text-rose-200 transition-colors hover:bg-rose-900/60 hover:text-white"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Xóa tài khoản…
            </button>
          </section>
        </div>
      )}
      {confirmDelete && (
        <DeleteAccountDialog
          coupleName={coupleName}
          gameInProgress={gameInProgress}
          onCancel={() => setConfirmDelete(false)}
          onDeleted={onDeleted}
        />
      )}
    </div>
  );
};
