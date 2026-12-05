/** Plain-language booking status for group lines. */
const LABELS: Record<string, string> = {
  pending_payment: 'Awaiting payment',
  pending: 'Waiting for provider',
  confirmed: 'Confirmed',
  checked_in: 'Checked in',
  in_session: 'In session',
  completed: 'Completed',
  canceled: 'Cancelled',
  cancelled: 'Cancelled',
  declined: 'Declined',
  no_show: 'No-show',
};
export const bookingStatusLabel = (s?: string | null) => (s ? LABELS[String(s)] || String(s).replace(/_/g, ' ') : '');
