import { Alert, Linking } from 'react-native';

import type { ListingDTO } from '@/api/types';

/**
 * Adding an event to a calendar.
 *
 * Mirrors the website's `googleCalendarUrl`, including the part that matters: the link is only
 * offered when the listing carries a real date. Guessing one and putting it in somebody's
 * calendar is worse than not offering the button, because they will plan a day around it.
 *
 * A Google Calendar URL rather than a native calendar write — that would need the calendar
 * permission and a native module, for a feature used once. The link opens in the browser and
 * hands off to whatever calendar the traveller actually uses.
 */

/** The event's start, or null when the listing never published one. */
export function eventDateOf(item: Pick<ListingDTO, 'type' | 'extras'>): Date | null {
  if (item.type !== 'event') return null;
  const raw = item.extras?.event_date ?? item.extras?.date;
  if (typeof raw !== 'string' && typeof raw !== 'number') return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** `20261115T060000Z` — the compact form Google Calendar expects. */
function stamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

export async function addToCalendar(item: ListingDTO, failureMessage: string): Promise<boolean> {
  const start = eventDateOf(item);
  if (!start) return false;

  // Two hours, because the listings table stores no end time and a zero-length event renders as
  // a point rather than a block. The website makes the same assumption.
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: item.title || 'Event',
    dates: `${stamp(start)}/${stamp(end)}`,
    details: item.description || '',
    location: item.location || '',
  });

  try {
    await Linking.openURL(`https://calendar.google.com/calendar/render?${params}`);
    return true;
  } catch {
    Alert.alert(failureMessage);
    return false;
  }
}
