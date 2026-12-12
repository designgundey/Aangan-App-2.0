import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { addDays, fromISODate, startOfDay, toISODate } from '@/data/search';
import { useLayout, touch } from '@/theme';

import { Txt } from './Txt';
import { Touch } from './ui';
import { useAgStyles, useAg, type Ag } from '@/ag';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

type Cell = { key: string; iso?: string; day?: number };

function monthCells(year: number, month: number): Cell[] {
  const first = new Date(year, month, 1);
  const lead = first.getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const cells: Cell[] = [];
  for (let i = 0; i < lead; i += 1) cells.push({ key: `pad-${year}-${month}-${i}` });
  for (let d = 1; d <= days; d += 1) {
    cells.push({ key: `${year}-${month}-${d}`, iso: toISODate(new Date(year, month, d)), day: d });
  }
  return cells;
}

/**
 * Two-tap check-in / check-out calendar. The first tap always starts a new
 * range — the behaviour every booking site has trained people to expect — and
 * the range only completes on a date strictly after the check-in.
 */
export function DateRangePicker({
  checkIn,
  checkOut,
  onChange,
  /** How many months to render. Desktop shows two side by side. */
  months,
  /** One day only (a ride, a guide): no check-in / check-out hint under the month. */
  single,
}: {
  checkIn: string;
  checkOut: string;
  onChange: (next: { checkIn: string; checkOut: string }) => void;
  months?: number;
  single?: boolean;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { isWide } = useLayout();
  const visibleMonths = months ?? (isWide ? 2 : 1);

  const today = useMemo(() => startOfDay(new Date()), []);
  const [cursor, setCursor] = useState(() => {
    const d = fromISODate(checkIn);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  // While picking, `anchor` holds the new check-in until the second tap lands.
  const [anchor, setAnchor] = useState<string | null>(null);

  const rangeStart = anchor ?? checkIn;
  const rangeEnd = anchor ? null : checkOut;

  const select = (iso: string) => {
    if (anchor) {
      if (fromISODate(iso) <= fromISODate(anchor)) {
        setAnchor(iso);
        onChange({ checkIn: iso, checkOut: toISODate(addDays(fromISODate(iso), 1)) });
        return;
      }
      onChange({ checkIn: anchor, checkOut: iso });
      setAnchor(null);
      return;
    }
    // Reflect the first tap in the owning screen immediately. Previously the selected start
    // lived only in this component until a second tap, so the home search continued to say
    // "Any dates" and a search submitted at that point silently lost the selection.
    onChange({ checkIn: iso, checkOut: toISODate(addDays(fromISODate(iso), 1)) });
    setAnchor(iso);
  };

  const shift = (by: number) => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + by, 1));

  const minIso = toISODate(today);
  const maxIso = toISODate(addDays(today, 365));

  return (
    <View>
      <View style={styles.nav}>
        <Touch
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          onPress={() => shift(-1)}
          style={styles.navBtn}
        >
          <Txt size={15} color={c.inkStrong}>
            ←
          </Txt>
        </Touch>
        <Txt font="displayBold" size={15} center style={{ flex: 1 }}>
          {MONTH_NAMES[cursor.getMonth()]} {cursor.getFullYear()}
          {visibleMonths > 1
            ? ` – ${MONTH_NAMES[new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1).getMonth()]}`
            : ''}
        </Txt>
        <Touch
          accessibilityRole="button"
          accessibilityLabel="Next month"
          onPress={() => shift(1)}
          style={styles.navBtn}
        >
          <Txt size={15} color={c.inkStrong}>
            →
          </Txt>
        </Touch>
      </View>

      <View style={[styles.months, visibleMonths > 1 && styles.monthsRow]}>
        {Array.from({ length: visibleMonths }).map((_, i) => {
          const m = new Date(cursor.getFullYear(), cursor.getMonth() + i, 1);
          return (
            <View key={`${m.getFullYear()}-${m.getMonth()}`} style={styles.month}>
              {visibleMonths > 1 ? (
                <Txt font="bodyBold" size={12.5} color={c.inkMuted} center style={{ marginBottom: 6 }}>
                  {MONTH_NAMES[m.getMonth()]} {m.getFullYear()}
                </Txt>
              ) : null}

              <View style={styles.week}>
                {WEEKDAYS.map((w, wi) => (
                  <View key={`${w}-${wi}`} style={styles.cell}>
                    <Txt mono size={10} color={c.inkFaint} center>
                      {w}
                    </Txt>
                  </View>
                ))}
              </View>

              <View style={styles.grid}>
                {monthCells(m.getFullYear(), m.getMonth()).map((cell) => {
                  if (!cell.iso) return <View key={cell.key} style={styles.cell} />;

                  const disabled = cell.iso < minIso || cell.iso > maxIso;
                  const isStart = cell.iso === rangeStart;
                  const isEnd = rangeEnd != null && cell.iso === rangeEnd;
                  const inRange =
                    rangeEnd != null && cell.iso > rangeStart && cell.iso < rangeEnd;

                  return (
                    <View key={cell.key} style={[styles.cell, inRange && styles.inRange]}>
                      <Touch
                        accessibilityRole="button"
                        accessibilityLabel={cell.iso}
                        accessibilityState={{ selected: isStart || isEnd, disabled }}
                        onPress={disabled ? undefined : () => select(cell.iso as string)}
                        haptic="light"
                        style={[
                          styles.day,
                          (isStart || isEnd) && styles.daySelected,
                          disabled && styles.dayDisabled,
                        ]}
                      >
                        <Txt
                          font={isStart || isEnd ? 'bodyBold' : 'body'}
                          size={12.5}
                          center
                          color={
                            disabled
                              ? c.inkFaint
                              : isStart || isEnd
                                ? c.onR
                                : c.inkStrong
                          }
                        >
                          {cell.day}
                        </Txt>
                      </Touch>
                    </View>
                  );
                })}
              </View>
            </View>
          );
        })}
      </View>

      {single ? null : (
        <Txt size={11.5} color={c.inkFaint} center style={{ marginTop: 8 }}>
          {anchor ? 'Now pick your check-out date' : 'Tap a date to start a new stay'}
        </Txt>
      )}
    </View>
  );
}

const CELL = `${100 / 7}%`;

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  navBtn: {
    width: touch,
    height: touch,
    borderRadius: touch / 2,
    borderWidth: 1,
    borderColor: c.hairline,
    backgroundColor: c.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  months: { gap: 10 },
  monthsRow: { flexDirection: 'row' },
  month: { flex: 1 },
  week: { flexDirection: 'row', flexWrap: 'wrap' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: CELL as unknown as number, paddingVertical: 2, alignItems: 'center' },
  inRange: { backgroundColor: c.soft },
  // As wide as the cell allows, up to the 44 touch size (a seventh of a 360px phone is ~45).
  day: {
    width: '100%',
    maxWidth: touch,
    height: touch,
    borderRadius: touch / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  daySelected: { backgroundColor: c.r },
  dayDisabled: { opacity: 0.4 },
});
