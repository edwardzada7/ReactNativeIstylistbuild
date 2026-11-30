import { formatStatusLabel } from './walletHelpers';

/** Live state of a booking: confirmed -> checked_in -> in_session -> completed. Other statuses pass through. */
export function sessionState(b: any): string {
  if (!b) return 'unknown';
  if (b.status === 'completed') return 'completed';
  if (b.status !== 'confirmed') return b.status || 'unknown';
  if (b.session_started_at) return 'in_session';
  if (b.checked_in_at) return 'checked_in';
  return 'confirmed';
}

/** Label for a booking: "Checked in" / "In session" while it is live, otherwise the normal status label. */
export function sessionLabel(b: any): string {
  const s = sessionState(b);
  if (s === 'in_session') return 'In session';
  if (s === 'checked_in') return 'Checked in';
  return formatStatusLabel(b?.status);
}
