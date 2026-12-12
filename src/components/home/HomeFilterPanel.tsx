import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AgText, Button, Chip, Chips, FieldError, SelectField, useAg } from '@/ag';
import { isApiEnabled } from '@/api/client';
import { listingsPage } from '@/api/discovery';
import type { ListingDTO } from '@/api/types';
import { useI18n } from '@/i18n';
import { PANEL_DISTANCES, PANEL_TYPES, TOWN_CHOICES, homeFilterHref, typeMatches } from '@/lib/discoveryFilters';
import { distanceTo, placeFor } from '@/lib/nearPlaces';
import { findMeRoughly, LocationDenied } from '@/location/live';

/** The server hands out at most 200 a page; the count reads this many pages at most (2,000 listings). */
const PAGE = 200;
const MAX_PAGES = 10;

type Origin = { lat: number; lng: number };

/**
 * Home's filter panel (the website's components/home/HomeFilterPanel.tsx): four labelled questions,
 * each a row of chips where exactly one is on.
 *   Where: Anywhere, My location, or a town.  How far (once there is a place): any, 5 to 50 km.
 *   What: the type.  Sort by: best match or cheapest first.
 * "Show N results" counts every match (all pages, not only the first 200), then opens the results
 * list with these as its filters (the category screen reads near, within and sort from its address).
 */
export function HomeFilterPanel({ query, onDone }: { query: string; onDone: () => void }) {
  const { t } = useI18n();
  const { c } = useAg();
  const [near, setNear] = useState(''); // '' (anywhere) | 'me' | a HUBS name
  const [me, setMe] = useState<Origin | null>(null);
  const [locating, setLocating] = useState(false);
  const [locErr, setLocErr] = useState('');
  const [rad, setRad] = useState(0);
  const [type, setType] = useState('');
  const [cheap, setCheap] = useState(false);
  const [all, setAll] = useState<ListingDTO[] | null>(null);

  // The rows the count is taken from: every listing, or, once words are typed, what the smart search
  // finds for them (the same answer the results list gives), so "Show N results" is what you will see.
  const term = query.trim();
  useEffect(() => {
    if (!isApiEnabled()) return undefined;
    let live = true;
    const ctl = new AbortController();
    setAll(null);
    const timer = setTimeout(async () => {
      try {
        const rows: ListingDTO[] = [];
        let offset: number | null = 0;
        for (let n = 0; offset !== null && n < MAX_PAGES; n += 1) {
          const page = await listingsPage({ q: term || undefined, limit: PAGE, offset }, ctl.signal);
          rows.push(...page.items);
          offset = page.next_offset;
          if (!live) return;
        }
        if (live) setAll(rows);
      } catch {
        if (live) setAll([]);
      }
    }, term ? 250 : 0);
    return () => {
      live = false;
      clearTimeout(timer);
      ctl.abort();
    };
  }, [term]);

  const origin: Origin | null = near === 'me' ? me : near ? placeFor(near) : null;

  const count = useMemo(() => {
    if (!all) return null;
    return all.filter((it) => {
      if (!typeMatches(type, it.type)) return false;
      if (origin && rad > 0) {
        const d = distanceTo(origin, it);
        if (!d || d.km > rad) return false;
      }
      return true;
    }).length;
  }, [all, type, origin, rad]);

  const pickPlace = (p: string) => {
    setLocErr('');
    setNear(p);
    if (!p) setRad(0);
  };
  const locate = () => {
    if (near === 'me' || locating) return;
    setLocErr('');
    setLocating(true);
    findMeRoughly()
      .then((at) => {
        setMe(at);
        setNear('me');
      })
      .catch((e) => setLocErr(e instanceof LocationDenied ? t('dxLocationDenied') : t('dxNoLocation')))
      .finally(() => setLocating(false));
  };

  const active = !!(near || type || cheap || rad);
  const clear = () => {
    setNear('');
    setRad(0);
    setType('');
    setCheap(false);
    setLocErr('');
  };

  const search = () => {
    onDone();
    router.push(homeFilterHref({ q: term, type, near, within: rad, cheap }) as never);
  };

  const town = near && near !== 'me' ? near : '';

  return (
    <View style={[s.panel, { backgroundColor: c.surface, borderColor: c.warmline }]} testID="home-filter-panel">
      <Group legend={t('dxWhere')}>
        <Chips>
          <Chip label={t('dxAnywhere')} on={!near} onPress={() => pickPlace('')} testID="home-filter-anywhere" />
          <Chip label={locating ? t('agFindingYou') : t('agMyLocation')} icon="locate" on={near === 'me'} onPress={locate} testID="home-filter-me" />
        </Chips>
        <SelectField
          value={town}
          placeholder={t('dxPickTown')}
          options={[{ value: '', label: t('dxPickTown') }, ...TOWN_CHOICES.map((h) => ({ value: h, label: h }))]}
          onChange={(v) => pickPlace(v)}
          testID="home-filter-place"
        />
        <FieldError>{locErr || null}</FieldError>
      </Group>

      {near ? (
        <Group legend={t('dxHowFar', { place: near === 'me' ? t('dxYou') : near })} testID="home-filter-within">
          <Chips>
            {PANEL_DISTANCES.map((km) => (
              <Chip key={km} label={km ? t('dxKm', { km }) : t('agAnyDistance')} on={rad === km} onPress={() => setRad(km)} testID={`home-filter-km-${km}`} />
            ))}
          </Chips>
        </Group>
      ) : null}

      <Group legend={t('dxWhat')}>
        <Chips>
          {PANEL_TYPES.map((o) => (
            <Chip key={o.value || 'all'} label={t(o.label)} on={type === o.value} onPress={() => setType(o.value)} testID={`home-filter-type-${o.value || 'all'}`} />
          ))}
        </Chips>
      </Group>

      <Group legend={t('dxSortBy')}>
        <Chips>
          <Chip label={t('dxBestMatch')} on={!cheap} onPress={() => setCheap(false)} testID="home-filter-best" />
          <Chip label={t('dxCheapestFirst')} on={cheap} onPress={() => setCheap(true)} testID="home-filter-cheap" />
        </Chips>
      </Group>

      <View style={s.go}>
        <Button variant="primary" icon="search" onPress={search} testID="home-filter-search"
          label={count === null ? t('agSearch') : count === 1 ? t('dxShowOne') : t('dxShowN', { count })} />
        {active ? <Button variant="text" label={t('agClearFilters')} onPress={clear} testID="home-filter-clear" /> : null}
      </View>
    </View>
  );
}

function Group({ legend, children, testID }: { legend: string; children: React.ReactNode; testID?: string }) {
  const { c } = useAg();
  return (
    <View style={{ gap: 8 }} accessibilityLabel={legend} testID={testID}>
      <AgText variant="eyebrow" color={c.inkMuted}>{legend}</AgText>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  panel: { gap: 16, padding: 16, borderRadius: 22, borderWidth: 1 },
  go: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
});
