/**
 * The seven-day strip on the host dashboard, built from the host's own bookings.
 *
 * It used to be a literal "April 12–18" array, so every host saw the same week whatever their
 * bookings were. A night is the half-open range [checkIn, checkOut): a guest leaving on the 14th
 * does not occupy the night of the 14th, which is also how the server decides a clash.
 */

export type CalendarState = 'booked' | 'hold' | 'free';

export type CalendarDay = { iso: string; day: number; state: CalendarState };

type Span = { checkIn?: string; checkOut?: string; status: string };

function iso(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/**
 * `booked` for accepted or confirmed stays, `hold` for requests still waiting on payment, `free`
 * otherwise. Cancelled and declined stays occupy nothing. Booked wins over hold on the same night.
 */
export function hostWeek(bookings: Span[], from: Date = new Date(), days = 7): CalendarDay[] {
  const out: CalendarDay[] = [];
  for (let i = 0; i < days; i += 1) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
    const key = iso(d);
    let state: CalendarState = 'free';
    for (const b of bookings) {
      if (!b.checkIn || !b.checkOut) continue;
      if (!(b.checkIn <= key && key < b.checkOut)) continue;
      if (b.status === 'confirmed' || b.status === 'accepted') {
        state = 'booked';
        break;
      }
      if (b.status === 'pending') state = 'hold';
    }
    out.push({ iso: key, day: d.getDate(), state });
  }
  return out;
}

const MONTHS = [
  'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
  'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER',
];

/** "OCTOBER", or "OCTOBER – NOVEMBER" when the strip crosses a month end. */
export function weekLabel(week: CalendarDay[]): string {
  if (week.length === 0) return '';
  const first = Number(week[0].iso.slice(5, 7)) - 1;
  const last = Number(week[week.length - 1].iso.slice(5, 7)) - 1;
  return first === last ? MONTHS[first] : `${MONTHS[first]} – ${MONTHS[last]}`;
}
