export function formatSlaCountdown(dueAt: string | Date | null, now = Date.now()) {
  if (!dueAt) return { label: "No SLA deadline", breached: false };
  const remaining = new Date(dueAt).getTime() - now;
  if (!Number.isFinite(remaining)) return { label: "Invalid SLA deadline", breached: false };
  const totalMinutes = Math.ceil(Math.abs(remaining) / 60_000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  const duration = days
    ? `${days}d ${hours}h`
    : hours
      ? `${hours}h ${minutes}m`
      : `${minutes}m`;
  return remaining >= 0
    ? { label: `${duration} remaining`, breached: false }
    : { label: `Breached by ${duration}`, breached: true };
}
