/**
 * How long ago something happened, as a feed reads it: "just now", "5 min ago", "3 h ago",
 * "2 d ago", then the date itself once it is a week old.
 */
export type Ago =
  | { unit: 'now' }
  | { unit: 'min' | 'h' | 'd'; count: number }
  | { unit: 'date'; date: Date };

export function ago(iso: string, now: number = Date.now()): Ago {
  const mins = Math.round((now - Date.parse(iso)) / 60000);
  if (!Number.isFinite(mins) || mins < 1) return { unit: 'now' };
  if (mins < 60) return { unit: 'min', count: mins };
  const hours = Math.round(mins / 60);
  if (hours < 24) return { unit: 'h', count: hours };
  const days = Math.round(hours / 24);
  if (days < 7) return { unit: 'd', count: days };
  return { unit: 'date', date: new Date(iso) };
}
