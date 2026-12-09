import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldAlert,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { ClaimStatus, RequestStatus } from '../types/schema';

interface StatusBadgeProps {
  kind: 'request' | 'claim';
  status: RequestStatus | ClaimStatus;
}

const STATUS_CONFIG: Record<
  string,
  { label: string; tone: 'success' | 'warn' | 'error' | 'neutral'; Icon: typeof CheckCircle2 }
> = {
  open: { label: 'Open for scribes', tone: 'neutral', Icon: Clock },
  matched: { label: 'Matched', tone: 'success', Icon: CheckCircle2 },
  completed: { label: 'Completed', tone: 'success', Icon: UserCheck },
  cancelled: { label: 'Cancelled', tone: 'error', Icon: XCircle },
  unfilled: { label: 'Unfilled', tone: 'warn', Icon: AlertTriangle },
  pending: { label: 'Pending review', tone: 'neutral', Icon: Clock },
  accepted: { label: 'Accepted match', tone: 'success', Icon: CheckCircle2 },
  standby: { label: 'Standby backup', tone: 'warn', Icon: ShieldAlert },
  declined: { label: 'Not selected', tone: 'error', Icon: XCircle },
  withdrawn: { label: 'Withdrawn', tone: 'error', Icon: XCircle },
};

export function StatusLabel({ status }: StatusBadgeProps) {
  const cfg = STATUS_CONFIG[status] ?? {
    label: status,
    tone: 'neutral' as const,
    Icon: Clock,
  };
  const { Icon, label, tone } = cfg;

  const toneStyles: Record<'success' | 'warn' | 'error' | 'neutral', React.CSSProperties> = {
    success: {
      backgroundColor: 'var(--status-success-bg)',
      color: 'var(--status-success-text)',
      borderColor: 'var(--status-success-border)',
    },
    warn: {
      backgroundColor: 'var(--status-warn-bg)',
      color: 'var(--status-warn-text)',
      borderColor: 'var(--status-warn-border)',
    },
    error: {
      backgroundColor: 'var(--status-error-bg)',
      color: 'var(--status-error-text)',
      borderColor: 'var(--status-error-border)',
    },
    neutral: {
      backgroundColor: 'var(--bg-subtle)',
      color: 'var(--text-primary)',
      borderColor: 'var(--border-strong)',
    },
  };

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0"
      style={toneStyles[tone]}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
