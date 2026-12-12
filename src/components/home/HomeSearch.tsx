import type { TextInputInstance } from 'react-native';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, TextInput, View } from 'react-native';

import { AgText, Box, Chip, Chips, Icon, listingHref, MenuIcon, Press, SearchRow, useAg } from '@/ag';
import { MicButton, useVoice, voiceAvailable } from '@/ag/searchVoice';
import { listingsPage } from '@/api/discovery';
import type { ListingDTO } from '@/api/types';
import { useI18n } from '@/i18n';
import { placeMatches } from '@/lib/discoveryFilters';
import { searchKey, searchResultOpened, useSearchLog, type SearchLogInput } from '@/lib/searchLog';

import { HomeFilterPanel } from './HomeFilterPanel';

/**
 * Home's search (the website's components/BookingWidget.tsx): the red search row, and under it while
 * the box is in use the popular places and the listings matching what is typed (GET
 * /listings?q&limit=5), the voice search's "Listening…" line, and the filter panel the round button
 * opens. Searching opens the results list across every kind; an empty search opens Homestays.
 *
 * The website's weather card for a known place is not in the app.
 */
export function HomeSearch() {
  const { t } = useI18n();
  const { c } = useAg();
  const [q, setQ] = useState('');
  const [panelOpen, setPanelOpen] = useState(false);
  const [showSuggest, setShowSuggest] = useState(false);
  const [matches, setMatches] = useState<ListingDTO[]>([]);
  // What the last answer was for: its words, the server's count and whether it was a fallback.
  const [answer, setAnswer] = useState<{ q: string; total: number; fallback: boolean } | null>(null);
  const [matching, setMatching] = useState(false);
  // The words the last voice search heard, while they are still the search (for the search log).
  const [voiceQuery, setVoiceQuery] = useState('');
  const inputRef = useRef<TextInputInstance>(null);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(blurTimer.current), []);

  const setMain = (v: string) => {
    setQ(v);
    setShowSuggest(true);
  };

  // Voice search: the words go into the box as they are heard, as the website's does.
  const [canListen] = useState(voiceAvailable);
  const voice = useVoice(setMain, (text) => setVoiceQuery(text ? text.trim() : ''));
  useEffect(() => {
    if (voice.listening && voice.heard) setMain(voice.heard);
  }, [voice.listening, voice.heard]);

  useEffect(() => {
    if (!showSuggest) return undefined;
    const needle = q.trim();
    if (needle.length < 2) {
      setMatches([]);
      setMatching(false);
      return undefined;
    }
    setMatching(true);
    const ctl = new AbortController();
    const timer = setTimeout(() => {
      listingsPage({ q: needle, limit: 5 }, ctl.signal)
        // A fallback (none of the words matched, so every listing of the kind they named came back)
        // is not a match: the box says nothing matches instead.
        .then((r) => {
          setMatches(r.search?.fallback ? [] : r.items);
          setAnswer({ q: needle, total: r.total ?? r.items.length, fallback: !!r.search?.fallback });
        })
        .catch(() => !ctl.signal.aborted && setMatches([]))
        .finally(() => !ctl.signal.aborted && setMatching(false));
    }, 300);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [showSuggest, q]);

  const places = placeMatches(q);
  // Not a place in the hills: the search still runs across every listing in India, and says so.
  const searchLabel = q.trim() && !places.length ? t('dxSearchIndia', { q: q.trim() }) : t('dxSearchFor', { q: q.trim() });

  // The search log (lib/searchLog.ts), as the website's search sheet sends it: a traveller's settled
  // search and the result opened. Anonymous; see the Privacy Policy, 1.5.
  const term = q.trim();
  const logInput: SearchLogInput | null = showSuggest && answer && answer.q === term ? {
    q: term, surface: 'sheet', source: voiceQuery && voiceQuery === term ? 'voice' : 'typed',
    results: answer.fallback ? 0 : answer.total, fallback: answer.fallback,
  } : null;
  useSearchLog(logInput, !matching, matches.map((m) => String(m.id)));

  const submit = () => {
    setPanelOpen(false);
    setShowSuggest(false);
    const where = q.trim();
    router.push((where ? `/category/all?q=${encodeURIComponent(where)}` : '/category/homestay') as never);
  };

  const pickPlace = (name: string) => {
    setQ(name);
    setShowSuggest(false);
  };

  return (
    <View style={{ gap: 12 }} testID="booking-widget">
      <SearchRow
        value={q}
        onChange={setMain}
        onSubmit={submit}
        inputRef={inputRef}
        onFocus={() => {
          clearTimeout(blurTimer.current);
          setShowSuggest(true);
        }}
        onBlur={() => {
          blurTimer.current = setTimeout(() => setShowSuggest(false), 200);
        }}
        mic={canListen ? <MicButton voice={voice} light testID="booking-widget-voice" /> : null}
        panelOpen={panelOpen}
        onToggleFilters={() => {
          setPanelOpen((v) => !v);
          setShowSuggest(false);
        }}
      />

      {voice.listening ? (
        <AgText variant="small" accessibilityLiveRegion="polite" testID="booking-widget-listening">{t('dxListening')}</AgText>
      ) : null}

      {showSuggest ? (
        <Box flat style={{ gap: 8 }} testID="booking-widget-pill-suggest">
          {term ? (
            <Press accessibilityRole="button" accessibilityLabel={searchLabel} style={s.match}
              onPress={submit} testID="booking-widget-search-for">
              <MenuIcon icon="search" />
              <AgText variant="lead" numberOfLines={1} style={{ flex: 1, minWidth: 0 }}>{searchLabel}</AgText>
              <Icon name="arrowne" size={16} color={c.r} />
            </Press>
          ) : null}

          {places.length ? (
            <>
              <AgText variant="eyebrow">{t('dxPopular')}</AgText>
              <Chips>
                {places.slice(0, 12).map((p) => (
                  <Chip key={p} label={p} onPress={() => pickPlace(p)} testID={`booking-widget-pill-place-${p}`} />
                ))}
              </Chips>
            </>
          ) : null}

          {matching || matches.length ? (
            <View style={s.eyebrowRow}>
              <AgText variant="eyebrow">{t('dxMatching')}</AgText>
              {matching ? <ActivityIndicator size="small" color={c.r} /> : null}
            </View>
          ) : null}
          {matches.map((m) => (
            <Press key={m.id} accessibilityRole="link" accessibilityLabel={m.title} style={s.match}
              onPress={() => {
                if (logInput) searchResultOpened(searchKey(logInput), logInput, String(m.id), matches.indexOf(m) + 1);
                setShowSuggest(false);
                router.push(listingHref(m) as never);
              }}
              testID={`booking-widget-pill-listing-${m.id}`}>
              <MenuIcon icon="search" />
              <View style={{ flex: 1, minWidth: 0 }}>
                <AgText variant="lead" numberOfLines={1}>{m.title}</AgText>
                <AgText variant="small" numberOfLines={1}>{m.location}</AgText>
              </View>
              <Icon name="arrowne" size={16} color={c.r} />
            </Press>
          ))}

          {!term && !places.length ? <AgText variant="small">{t('dxNoMatches')}</AgText> : null}
        </Box>
      ) : null}

      {panelOpen ? <HomeFilterPanel query={q} onDone={() => setPanelOpen(false)} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  match: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 6 },
});
