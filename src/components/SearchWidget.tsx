import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  DESTINATIONS,
  addDays,
  formatDateLong,
  fromISODate,
  nightsBetween,
  toISODate,
  type SearchQuery,
} from '@/data/search';
import { type Ag, useAg, useAgStyles } from '@/ag';
import { useI18n } from '@/i18n';
import { radius, shadow, useLayout, touch } from '@/theme';

import { DateRangePicker } from './DateRangePicker';
import { GuestPicker, partyLabel } from './GuestPicker';
import { Sheet } from './Sheet';
import { Slab, Txt } from './Txt';
import { PrimaryButton, Touch } from './ui';

type Field = 'dest' | 'dates' | 'guests' | null;

/**
 * The search control the whole stays funnel hangs off. On a phone the fields
 * stack; from the tablet breakpoint up they sit in one row with the CTA on the
 * end, which is the shape people already know from every travel site.
 */
export function SearchWidget({
  query,
  onSearch,
  /** `bar` is the compact edit-summary used on the results screen. */
  variant = 'full',
}: {
  query: SearchQuery;
  onSearch: (next: SearchQuery) => void;
  variant?: 'full' | 'bar';
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const { isWide } = useLayout();
  const [draft, setDraft] = useState<SearchQuery>(query);
  const [open, setOpen] = useState<Field>(null);
  const [barOpen, setBarOpen] = useState(false);

  // A fresh search from elsewhere (a link, the back button) wins over the draft.
  const [seen, setSeen] = useState(query);
  if (seen !== query) {
    setSeen(query);
    setDraft(query);
  }

  const nights = nightsBetween(draft.checkIn, draft.checkOut);
  const close = () => setOpen(null);

  const submit = (q: SearchQuery = draft) => {
    close();
    setBarOpen(false);
    onSearch(q);
  };

  /* ── Compact summary bar (results screen) ─────────────────────────────── */

  if (variant === 'bar' && !barOpen) {
    return (
      <Touch
        accessibilityRole="search"
        accessibilityLabel={t('searchEdit')}
        onPress={() => setBarOpen(true)}
        style={[styles.summaryBar, shadow.search]}
      >
        <Txt size={15}>⌕</Txt>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt font="bodyBold" size={13.5} numberOfLines={1}>
            {query.dest}
          </Txt>
          <Txt size={11.5} color={c.inkFaint} numberOfLines={1}>
            {formatDateLong(query.checkIn)} – {formatDateLong(query.checkOut)} ·{' '}
            {partyLabel(query)}
          </Txt>
        </View>
        <View style={styles.editPill}>
          <Txt font="bodyBold" size={11.5} color={c.r}>
            {t('searchEdit')}
          </Txt>
        </View>
      </Touch>
    );
  }

  /* ── Fields ───────────────────────────────────────────────────────────── */

  const destField = (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={t('searchWhere')}
      onPress={() => setOpen('dest')}
      style={[styles.field, isWide && styles.fieldWide]}
    >
      <Slab size={9.5}>{t('searchWhere')}</Slab>
      <Txt font="bodyBold" size={14.5} numberOfLines={1} style={{ marginTop: 3 }}>
        {draft.dest}
      </Txt>
    </Touch>
  );

  const datesField = (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={t('searchWhen')}
      onPress={() => setOpen('dates')}
      style={[styles.field, isWide && styles.fieldWide]}
    >
      <Slab size={9.5}>{t('searchWhen')}</Slab>
      <Txt font="bodyBold" size={14.5} numberOfLines={1} style={{ marginTop: 3 }}>
        {formatDateLong(draft.checkIn)} – {formatDateLong(draft.checkOut)}
      </Txt>
      <Txt size={11} color={c.inkFaint}>
        {nights} {nights === 1 ? t('night') : t('nights')}
      </Txt>
    </Touch>
  );

  const guestsField = (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={t('searchWho')}
      onPress={() => setOpen('guests')}
      style={[styles.field, isWide && styles.fieldWide]}
    >
      <Slab size={9.5}>{t('searchWho')}</Slab>
      <Txt font="bodyBold" size={14.5} numberOfLines={1} style={{ marginTop: 3 }}>
        {partyLabel(draft)}
      </Txt>
    </Touch>
  );

  return (
    <View>
      <View style={[styles.widget, isWide && styles.widgetWide, shadow.card]}>
        {destField}
        <View style={isWide ? styles.vRule : styles.hRule} />
        {datesField}
        <View style={isWide ? styles.vRule : styles.hRule} />
        {guestsField}
        <PrimaryButton
          label={`⌕ ${t('searchCta')}`}
          onPress={() => submit()}
          style={isWide ? styles.ctaWide : styles.cta}
          haptic="medium"
        />
      </View>

      {/* ── Destination ─────────────────────────────────────────────────── */}
      <Sheet visible={open === 'dest'} onClose={close} title={t('searchWhere')}>
        <View style={{ gap: 8, paddingTop: 8 }}>
          {DESTINATIONS.map((d) => {
            const active = d === draft.dest;
            return (
              <Touch
                key={d}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={d}
                onPress={() => {
                  setDraft((q) => ({ ...q, dest: d }));
                  close();
                }}
                style={[styles.destRow, active && styles.destRowActive]}
              >
                <Txt size={15}>📍</Txt>
                <Txt font={active ? 'bodyBold' : 'bodySemi'} size={14} style={{ flex: 1 }}>
                  {d}
                </Txt>
                {active ? (
                  <Txt font="bodyBold" size={14} color={c.r}>
                    ✓
                  </Txt>
                ) : null}
              </Touch>
            );
          })}
        </View>
      </Sheet>

      {/* ── Dates ───────────────────────────────────────────────────────── */}
      <Sheet
        visible={open === 'dates'}
        onClose={close}
        title={t('searchWhen')}
        width={640}
        footer={
          <PrimaryButton
            label={`${t('searchDatesDone')} · ${nights} ${nights === 1 ? t('night') : t('nights')}`}
            onPress={close}
          />
        }
      >
        <DateRangePicker
          checkIn={draft.checkIn}
          checkOut={draft.checkOut}
          onChange={({ checkIn, checkOut }) => setDraft((q) => ({ ...q, checkIn, checkOut }))}
        />
        <View style={styles.quickRow}>
          {[
            { label: t('tonight'), start: 0, len: 1 },
            { label: t('datePresetWeekend'), start: nextFriday(), len: 2 },
            { label: `3 ${t('nights')}`, start: 7, len: 3 },
          ].map((preset) => (
            <Touch
              key={preset.label}
              accessibilityRole="button"
              accessibilityLabel={preset.label}
              onPress={() => {
                const start = addDays(new Date(), preset.start);
                setDraft((q) => ({
                  ...q,
                  checkIn: toISODate(start),
                  checkOut: toISODate(addDays(start, preset.len)),
                }));
              }}
              style={styles.quickPill}
            >
              <Txt font="bodySemi" size={12} color={c.r}>
                {preset.label}
              </Txt>
            </Touch>
          ))}
        </View>
      </Sheet>

      {/* ── Guests ──────────────────────────────────────────────────────── */}
      <Sheet
        visible={open === 'guests'}
        onClose={close}
        title={t('searchWho')}
        footer={<PrimaryButton label={t('searchGuestsDone')} onPress={close} />}
      >
        <View style={{ paddingTop: 8 }}>
          <GuestPicker
            value={draft}
            onChange={(p) => setDraft((q) => ({ ...q, ...p }))}
          />
        </View>
      </Sheet>
    </View>
  );
}

/** Days from today until the coming Friday. */
function nextFriday(): number {
  const day = new Date().getDay();
  return (5 - day + 7) % 7 || 7;
}

/** Keeps a check-out at least one night after a moved check-in. */
export function normalizeRange(checkIn: string, checkOut: string): { checkIn: string; checkOut: string } {
  if (fromISODate(checkOut) > fromISODate(checkIn)) return { checkIn, checkOut };
  return { checkIn, checkOut: toISODate(addDays(fromISODate(checkIn), 1)) };
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  widget: {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.hairline,
    borderRadius: radius.card,
    padding: 6,
  },
  widgetWide: { flexDirection: 'row', alignItems: 'stretch', borderRadius: radius.chip, padding: 7 },
  field: { paddingHorizontal: 14, paddingVertical: 11, borderRadius: radius.cardXs, minHeight: touch, justifyContent: 'center' },
  fieldWide: { flex: 1, justifyContent: 'center', minWidth: 0 },
  hRule: { height: 1, backgroundColor: c.hairline, marginHorizontal: 12 },
  vRule: { width: 1, backgroundColor: c.hairline, marginVertical: 8 },
  cta: { marginTop: 6 },
  ctaWide: { paddingHorizontal: 26, marginLeft: 6, alignSelf: 'center' },
  summaryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.hairline,
    borderRadius: radius.chip,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  editPill: {
    borderWidth: 1.5,
    borderColor: c.r,
    borderRadius: radius.chip,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  destRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.hairline,
    borderRadius: radius.cardXs,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  destRowActive: { borderColor: c.r, backgroundColor: c.soft },
  quickRow: { flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap' },
  quickPill: {
    borderWidth: 1,
    borderColor: c.warmline,
    backgroundColor: c.soft,
    borderRadius: radius.chip,
    paddingHorizontal: 13,
    paddingVertical: 7,
    minHeight: touch,
    justifyContent: 'center',
  },
});
