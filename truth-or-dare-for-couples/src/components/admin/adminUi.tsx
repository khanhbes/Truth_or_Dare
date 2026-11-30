import React from 'react';

/** Building blocks shared by the admin sections. */

export const formatDateTime = (value?: string | null): string => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
};

export const formatRelative = (value?: string | null): string => {
  if (!value) return '—';
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return '—';
  const minutes = Math.round((Date.now() - time) / 60_000);
  if (minutes < 1) return 'vừa xong';
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  return `${Math.round(hours / 24)} ngày trước`;
};

export const Panel: React.FC<{ title?: string; action?: React.ReactNode; className?: string; children: React.ReactNode }> = ({
  title,
  action,
  className = '',
  children,
}) => (
  <section className={`rounded-2xl border border-white/[0.08] bg-[#160e14]/85 p-4 sm:p-5 ${className}`}>
    {(title || action) && (
      <div className="mb-3 flex items-center justify-between gap-3">
        {title && <h3 className="text-sm font-semibold text-neutral-100">{title}</h3>}
        {action}
      </div>
    )}
    {children}
  </section>
);

export const Stat: React.FC<{ label: string; value: React.ReactNode; tone?: string; hint?: string }> = ({ label, value, tone = 'text-neutral-50', hint }) => (
  <div className="min-w-0 rounded-xl bg-white/[0.035] px-3 py-2.5">
    <p className="truncate text-xs font-semibold text-neutral-400">{label}</p>
    <p className={`mt-0.5 text-xl font-semibold tabular-nums ${tone}`}>{value}</p>
    {hint && <p className="mt-0.5 truncate text-xs text-neutral-400">{hint}</p>}
  </div>
);

export const ActionButton: React.FC<{
  icon: React.ElementType;
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
}> = ({ icon: Icon, children, onClick, disabled, primary }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 disabled:cursor-not-allowed disabled:opacity-40 ${
      primary
        ? 'bg-[linear-gradient(135deg,#f7e7b0,#cda95c)] text-[#1a1008] hover:brightness-105'
        : 'border border-white/10 bg-white/[0.03] text-neutral-200 hover:border-white/25 hover:bg-white/[0.06]'
    }`}
  >
    <Icon className="h-4 w-4" aria-hidden="true" />
    {children}
  </button>
);
