/**
 * When a notification happened. Judged by calendar day, not by the last 24 hours: a notification
 * from 12:46 yesterday read "12:46 PM" this morning, indistinguishable from one an hour old.
 */
export function relativeTime(at: number, now: number = Date.now()): string {
  if (now - at < 60_000) return 'Just now';
  const when = new Date(at);
  const today = new Date(now);
  const clock = when.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const daysAgo = Math.round((startOfDay(today) - startOfDay(when)) / 86_400_000);
  if (daysAgo <= 0) return clock;
  if (daysAgo === 1) return `Yesterday, ${clock}`;
  return `${when.toLocaleDateString([], { day: 'numeric', month: 'short' })}, ${clock}`;
}
