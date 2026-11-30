/**
 * Admin calls for accounts, the admin log and anonymous play numbers.
 * Cloudflare Access guards /api/admin/*, so these only work on the admin page.
 * Response shapes follow functions/_shared/adminAccounts.ts and metrics.ts.
 */

export interface AccountDay {
  day: string;
  registrations: number;
  logins: number;
  failedLogins: number;
  lockedDevices: number;
  deletions: number;
}

export interface AccountSummary {
  total: number;
  newToday: number;
  new7: number;
  new30: number;
  active7: number;
  active30: number;
  locked: number;
  pinResetPending: number;
  lockedDevices: number;
  signedInDevices: number;
  days: AccountDay[];
}

export interface AdminAccountRow {
  id: string;
  couple_name: string;
  created_at: string;
  last_login_at: string | null;
  last_seen_at: string | null;
  login_count: number | null;
  total_cards_opened: number | null;
  status: 'active' | 'locked' | string;
  locked_reason: string | null;
  pin_reset_required: number | null;
  active_sessions: number;
  custom_cards: number | null;
  /** Finished games recorded for Xoay vòng; only the number. */
  games_played?: number | null;
  hidden_cards: number | null;
  images: number;
}

export interface AdminAuditEntry {
  id: string;
  actor_email: string;
  action: string;
  target_type: string;
  target_id: string | null;
  target_label: string | null;
  details_json: string | null;
  created_at: string;
}

export interface AdminAccountDetail {
  account: AdminAccountRow & { admin_note: string | null; locked_at: string | null };
  sessions: Array<{ id: string; device_label: string | null; created_at: string; last_seen_at: string; revoked_at: string | null }>;
  audit: AdminAuditEntry[];
}

export interface MetricsOverview {
  days: number;
  since: string;
  games: number;
  minutesTotal: number;
  medianMinutes: number | null;
  ends: Record<'have_sex' | 'pink_complete' | 'no_cards' | 'manual' | 'abandoned', number>;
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

export type AccountAction =
  | { action: 'lock'; reason: string }
  | { action: 'unlock' }
  | { action: 'logout-all' }
  | { action: 'temp-pin' }
  | { action: 'clear-login-locks' }
  | { action: 'rename'; name: string }
  | { action: 'note'; note: string }
  | { action: 'delete'; confirmName: string };

export class AdminApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
    this.name = 'AdminApiError';
  }
}

const call = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
  const response = await fetch(`/api/admin/${path}`, {
    credentials: 'same-origin',
    cache: 'no-store',
    // Without an Access login the edge answers with a redirect; that means "signed out".
    redirect: 'manual',
    ...init,
  });
  if (response.type === 'opaqueredirect' || response.status === 401 || response.status === 403) {
    throw new AdminApiError('Phiên admin đã hết. Tải lại trang để đăng nhập lại.', response.status, 'ADMIN_AUTH_REQUIRED');
  }
  const body = await response.json().catch(() => null) as (T & { error?: { message?: string; code?: string } }) | null;
  if (!response.ok || !body) {
    throw new AdminApiError(body?.error?.message || `Lỗi HTTP ${response.status}`, response.status, body?.error?.code);
  }
  return body;
};

export const fetchAccountSummary = () => call<AccountSummary>('accounts/summary');

export const fetchAccounts = (options: {
  query?: string;
  sort?: 'created' | 'last_seen' | 'name';
  status?: 'all' | 'locked';
  limit?: number;
  offset?: number;
}) => {
  const params = new URLSearchParams();
  if (options.query) params.set('query', options.query);
  if (options.sort) params.set('sort', options.sort);
  if (options.status === 'locked') params.set('status', 'locked');
  params.set('limit', String(options.limit ?? 50));
  params.set('offset', String(options.offset ?? 0));
  return call<{ total: number; accounts: AdminAccountRow[] }>(`accounts?${params}`);
};

export const fetchAccountDetail = (id: string) => call<AdminAccountDetail>(`accounts/${encodeURIComponent(id)}`);

/** Runs one admin action; the server writes it to the admin log in the same step. */
export const runAccountAction = (id: string, request: AccountAction) => {
  const { action, ...body } = request;
  return call<{ ok: boolean; temporaryPin?: string; revoked?: number; status?: string; coupleName?: string }>(
    `accounts/${encodeURIComponent(id)}/${action}`,
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) },
  );
};

export const fetchAudit = (options: { before?: string; limit?: number } = {}) => {
  const params = new URLSearchParams({ limit: String(options.limit ?? 100) });
  if (options.before) params.set('before', options.before);
  return call<{ entries: AdminAuditEntry[] }>(`audit?${params}`);
};

export const fetchMetrics = (days: 7 | 30 | 90) => call<MetricsOverview>(`metrics?days=${days}`);

/** Plain words for each admin action in the log. */
export const AUDIT_ACTION_LABELS: Record<string, string> = {
  'account.lock': 'Khóa tài khoản',
  'account.unlock': 'Mở khóa tài khoản',
  'account.logout_all': 'Đăng xuất mọi thiết bị',
  'account.temp_pin': 'Đặt mã PIN tạm',
  'account.clear_login_locks': 'Gỡ khóa đăng nhập sai',
  'account.rename': 'Đổi tên',
  'account.note': 'Sửa ghi chú hỗ trợ',
  'account.delete': 'Xóa tài khoản',
};

export const describeAuditDetails = (entry: Pick<AdminAuditEntry, 'action' | 'details_json'>): string => {
  if (!entry.details_json) return '';
  try {
    const details = JSON.parse(entry.details_json) as Record<string, unknown>;
    if (entry.action === 'account.rename') return `${String(details.from ?? '')} → ${String(details.to ?? '')}`;
    if (entry.action === 'account.lock' && details.reason) return `Lý do: ${String(details.reason)}`;
    return Object.entries(details).map(([key, value]) => `${key}: ${String(value)}`).join(', ');
  } catch {
    return '';
  }
};
