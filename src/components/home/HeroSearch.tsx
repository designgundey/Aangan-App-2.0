import { router } from 'expo-router';
import {
  Car,
  House,
  MagnifyingGlass,
  MapPin,
  Minus,
  NavigationArrow,
  Plus,
  X,
} from 'phosphor-react-native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Dimensions,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';

import { isApiEnabled } from '@/api/client';
import { geocodeSearch, listListings } from '@/api/endpoints';
import type { ListingDTO } from '@/api/types';
import { addDays, formatRange, startOfDay, toISODate } from '@/data/search';

import { useI18n } from '@/i18n';
import { colors, radius } from '@/theme';

import { DateRangePicker } from '../DateRangePicker';
import { Txt } from '../Txt';
import { GradientBorder } from './GradientBorder';

/**
 * The site's hero booking widget at phone width
 * (frontend/src/components/BookingWidget.tsx, its `md:hidden` branch).
 *
 * A dark resting pill over the hero, a two-line summary and a round search
 * button — that opens a near-full-height dark sheet carrying the Stays/Drivers
 * tabs, the destination (or route) field with suggestions, dates and guests.
 */

/** The places the site offers as suggestions, and the six it shows by default. */
const POPULAR = ['Darjeeling', 'Kalimpong', 'Kurseong', 'Mirik', 'Tiger Hill', 'Ghum'];
const PLACES = [
  'Darjeeling', 'Ghum', 'Tiger Hill', 'Mirik', 'Lamahatta', 'Takdah', 'Lepchajagat',
  'Kurseong', 'Makaibari Tea Estate', 'Ambootia Tea Garden', 'Netaji Museum', 'Dow Hill',
  'Salamander Lake', 'Sonada', 'Sittong', 'Mungpoo', 'Kalimpong', 'Deolo Hill', 'Durpin Hill',
  'Morgan House', "Dr. Graham's Homes", 'Pine View Nursery', 'Thongsa Gompa', 'Pedong',
  'Teesta Bazaar',
];

type Tab = 'stay' | 'driver';

const SEARCH_HINTS = ['Home Stays', 'Local Drivers', 'Hidden Spots', 'Cafés & Food'];

/** Typewriter timing, in ms: per letter typed, per letter erased, and the pause on a full word. */
const TYPE_MS = 75;
const ERASE_MS = 35;
const HOLD_MS = 1500;

/**
 * Types each hint out a letter at a time, holds it, erases it and moves to the next. Under reduce
 * motion it shows the whole word and swaps words without typing.
 */
function useTypewriter(words: string[], paused: boolean) {
  const [still, setStill] = useState(false);
  const [index, setIndex] = useState(0);
  const [length, setLength] = useState(0);
  const [erasing, setErasing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => !cancelled && setStill(reduce))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill);
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, []);

  const word = words[index];

  useEffect(() => {
    if (paused) return;
    if (still) {
      const timer = setTimeout(() => setIndex((i) => (i + 1) % words.length), HOLD_MS * 2);
      return () => clearTimeout(timer);
    }
    let timer: ReturnType<typeof setTimeout>;
    if (!erasing && length < word.length) {
      timer = setTimeout(() => setLength((n) => n + 1), TYPE_MS);
    } else if (!erasing) {
      timer = setTimeout(() => setErasing(true), HOLD_MS);
    } else if (length > 0) {
      timer = setTimeout(() => setLength((n) => n - 1), ERASE_MS);
    } else {
      timer = setTimeout(() => {
        setErasing(false);
        setIndex((i) => (i + 1) % words.length);
      }, TYPE_MS * 3);
    }
    return () => clearTimeout(timer);
  }, [paused, still, erasing, length, word, words.length]);

  return { text: still ? word : word.slice(0, length), still };
}

/** A thin caret that blinks after the typed text. */
function Caret() {
  const blink = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(blink, { toValue: 0, duration: 450, useNativeDriver: true }),
        Animated.timing(blink, { toValue: 1, duration: 450, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [blink]);
  return <Animated.View style={[styles.caret, { opacity: blink }]} />;
}

export function HeroSearch() {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('stay');
  const [q, setQ] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guests, setGuests] = useState(1);
  const [datesOpen, setDatesOpen] = useState(false);
  const [field, setField] = useState<'q' | 'from' | 'to'>('q');
  const [matches, setMatches] = useState<ListingDTO[]>([]);
  const typed = useTypewriter(SEARCH_HINTS, open);

  // The sheet slides on its own spring while the backdrop fades, instead of the whole modal,
  // backdrop included, sliding up as one block.
  const offscreen = Dimensions.get('window').height;
  const sheetY = useRef(new Animated.Value(offscreen)).current;
  const openSheet = () => {
    sheetY.setValue(offscreen);
    setOpen(true);
    Animated.spring(sheetY, { toValue: 0, useNativeDriver: true, bounciness: 2, speed: 13 }).start();
  };
  const closeSheet = (then?: () => void) => {
    Animated.timing(sheetY, {
      toValue: offscreen,
      duration: 220,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      setOpen(false);
      then?.();
    });
  };

  const type = tab === 'stay' ? 'homestay' : 'driver';
  const term = field === 'from' ? from : field === 'to' ? to : q;
  const setTerm = field === 'from' ? setFrom : field === 'to' ? setTo : setQ;

  // Places first: the typed term narrows the list, and an empty one shows the
  // popular six rather than nothing.
  const localPlaces = useMemo(() => {
    const needle = term.trim().toLowerCase();
    if (!needle) return POPULAR;
    return PLACES.filter((p) => p.toLowerCase().includes(needle)).slice(0, 10);
  }, [term]);

  // When the bundled list has little to offer, ask the server's geocoder. Biased to the region
  // so "Mir" does not come back as somewhere in Rajasthan, and gated hard because the route is
  // rate limited at 20 a minute and refuses anything under three characters.
  const [remotePlaces, setRemotePlaces] = useState<string[]>([]);
  useEffect(() => {
    const needle = term.trim();
    if (!open || !isApiEnabled() || needle.length < 3 || localPlaces.length >= 3) {
      setRemotePlaces([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      geocodeSearch(`${needle}, Darjeeling`, controller.signal)
        .then((results) =>
          setRemotePlaces(results.map((r) => r.display_name.split(',')[0].trim()).filter(Boolean))
        )
        .catch(() => setRemotePlaces([]));
    }, 500);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, term, localPlaces.length]);

  const places = useMemo(() => {
    const seen = new Set(localPlaces.map((p) => p.toLowerCase()));
    const extra = remotePlaces.filter((p) => {
      const key = p.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return [...localPlaces, ...extra].slice(0, 10);
  }, [localPlaces, remotePlaces]);

  // Live listing matches, debounced as the site does, and only past two
  // characters so a single letter does not query the whole catalogue.
  useEffect(() => {
    if (!open) return;
    const needle = term.trim();
    if (needle.length < 2) {
      setMatches([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      listListings({ type, q: needle, limit: 5, signal: controller.signal })
        .then(setMatches)
        .catch(() => setMatches([]));
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, term, type]);

  const dateLabel = checkIn && checkOut ? formatRange(checkIn, checkOut) : t('widgetAnyDates');
  const place = tab === 'driver' ? [from.trim(), to.trim()].filter(Boolean).join(' → ') : q.trim();
  const summary =
    [place, checkIn || checkOut ? dateLabel : '', guests > 1 ? t('widgetGuests', { count: guests }) : '']
      .filter(Boolean)
      .join('  ·  ') || '';

  const submit = () => {
    const params = new URLSearchParams();
    // Keep this schema identical to `queryFromParams` / `toSearchParams`. The category and stay
    // screens intentionally use the short URL names, so `checkIn` here used to be silently
    // discarded and every result fell back to its default dates.
    if (checkIn) params.set('in', checkIn);
    if (checkOut) params.set('out', checkOut);
    if (guests > 1) params.set('adults', String(guests));

    if (tab === 'driver') {
      if (from.trim()) params.set('from', from.trim());
      if (to.trim()) params.set('to', to.trim());
    } else if (q.trim()) {
      params.set('dest', q.trim());
    }
    const qs = params.toString();
    closeSheet(() => router.push(`/category/${type}${qs ? `?${qs}` : ''}` as never));
  };

  return (
    <>
      {/* Resting pill: a travelling gradient border round an 80% dark fill. */}
      <GradientBorder>
        <View style={styles.searchWrap}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('widgetSearch')}
            accessibilityState={{ expanded: open }}
            onPress={openSheet}
            style={styles.searchLeft}
          >
            <Txt font="bodySemi" size={15} color="#FFFFFF">
              Explore
            </Txt>
            <View style={styles.searchInputWrap}>
              <Txt font="bodySemi" size={15} color="#FFFFFF" numberOfLines={1}>
                {summary || typed.text}
              </Txt>
              {summary || typed.still ? null : <Caret />}
            </View>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Search"
            onPress={() => {
              if (summary) submit();
              else openSheet();
            }}
            style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1 }]}
          >
            <LinearGradient
              colors={[colors.ctaFrom, colors.ctaTo]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.searchBtn}
            >
              <Txt font="bodyBold" size={16} color={colors.ctaInk}>↗</Txt>
            </LinearGradient>
          </Pressable>
        </View>
      </GradientBorder>

      {/* Sheet */}
      <Modal
        visible={open}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => closeSheet()}
      >
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => closeSheet()} />

          <Animated.View
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, 12), transform: [{ translateY: sheetY }] },
            ]}
          >
            <View style={styles.sheetHead}>
              <View style={styles.tabs}>
                <TabButton
                  label={t('navStays')}
                  Icon={House}
                  on={tab === 'stay'}
                  onPress={() => setTab('stay')}
                />
                <TabButton
                  label={t('navDrivers')}
                  Icon={Car}
                  on={tab === 'driver'}
                  onPress={() => setTab('driver')}
                />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={() => closeSheet()}
                style={styles.close}
              >
                <X size={18} color="#FFFFFF" />
              </Pressable>
            </View>

            <ScrollView
              style={styles.sheetBody}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {tab === 'driver' ? (
                <>
                  <Field
                    label={t('widgetFrom')}
                    icon={<MapPin size={16} color="rgba(255,255,255,0.6)" />}
                    value={from}
                    placeholder={t('widgetFromPlaceholder')}
                    onFocus={() => setField('from')}
                    onChange={setFrom}
                  />
                  <Field
                    label={t('widgetTo')}
                    icon={<NavigationArrow size={16} color="rgba(255,255,255,0.6)" />}
                    value={to}
                    placeholder={t('widgetToPlaceholder')}
                    onFocus={() => setField('to')}
                    onChange={setTo}
                  />
                </>
              ) : (
                <Field
                  label={t('widgetDestination')}
                  icon={<MapPin size={16} color="rgba(255,255,255,0.6)" />}
                  value={q}
                  placeholder={t('widgetDestinationPlaceholder')}
                  onFocus={() => setField('q')}
                  onChange={setQ}
                  onClear={q ? () => setQ('') : undefined}
                />
              )}

              {/* Suggestions: places first, then anything the catalogue matches. */}
              <View style={styles.suggest}>
                <Txt font="displayBlack" size={10} color="rgba(255,255,255,0.6)" style={styles.kicker}>
                  {t('widgetPopular').toUpperCase()}
                </Txt>
                <View style={styles.chips}>
                  {places.map((p) => (
                    <Pressable
                      key={p}
                      accessibilityRole="button"
                      onPress={() => setTerm(p)}
                      style={({ pressed }) => [styles.chip, pressed && { opacity: 0.7 }]}
                    >
                      <Txt font="bodyBold" size={12} color="#FFFFFF">
                        {p}
                      </Txt>
                    </Pressable>
                  ))}
                </View>

                {matches.length ? (
                  <>
                    <Txt
                      font="displayBlack"
                      size={10}
                      color="rgba(255,255,255,0.6)"
                      style={[styles.kicker, styles.matchHead]}
                    >
                      {t('widgetMatching').toUpperCase()}
                    </Txt>
                    {matches.map((m) => (
                      <Pressable
                        key={m.id}
                        accessibilityRole="button"
                        onPress={() => closeSheet(() => router.push(`/listing/${m.id}` as never))}
                        style={({ pressed }) => [styles.match, pressed && { opacity: 0.7 }]}
                      >
                        <MagnifyingGlass size={14} color="rgba(255,255,255,0.6)" />
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Txt font="bodyBold" size={14} color="#FFFFFF" numberOfLines={1}>
                            {m.title}
                          </Txt>
                          <Txt size={12} color="rgba(255,255,255,0.6)" numberOfLines={1}>
                            {m.location}
                          </Txt>
                        </View>
                      </Pressable>
                    ))}
                  </>
                ) : null}
              </View>

              {/* Dates */}
              <Txt font="bodySemi" size={11} color="rgba(255,255,255,0.6)" style={styles.kicker}>
                {t('whenLabel')}
              </Txt>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: datesOpen }}
                onPress={() => setDatesOpen((v) => !v)}
                style={({ pressed }) => [styles.field, pressed && { opacity: 0.7 }]}
              >
                <Txt font="bodySemi" size={14} color="#FFFFFF" numberOfLines={1}>
                  {dateLabel}
                </Txt>
              </Pressable>

              {/* The calendar is built for light surfaces, so it sits on its own
                  white panel rather than being restyled for the dark sheet. */}
              {datesOpen ? (
                <View style={styles.calendar}>
                  <DateRangePicker
                    checkIn={checkIn || toISODate(addDays(startOfDay(new Date()), 7))}
                    checkOut={checkOut || toISODate(addDays(startOfDay(new Date()), 9))}
                    months={1}
                    onChange={(next) => {
                      setCheckIn(next.checkIn);
                      setCheckOut(next.checkOut);
                    }}
                  />
                </View>
              ) : null}

              {/* Guests */}
              <Txt
                font="bodySemi"
                size={11}
                color="rgba(255,255,255,0.6)"
                style={[styles.kicker, { marginTop: 16 }]}
              >
                {t('guests').toUpperCase()}
              </Txt>
              <View style={styles.stepper}>
                <Step
                  label="−"
                  Icon={Minus}
                  disabled={guests <= 1}

                  onPress={() => setGuests((g) => Math.max(1, g - 1))}
                />
                <Txt font="displayBlack" size={18} color="#FFFFFF">
                  {guests}
                </Txt>
                <Step
                  label="+"
                  Icon={Plus}
                  disabled={guests >= 99}
                  onPress={() => setGuests((g) => Math.min(99, g + 1))}
                />
              </View>
            </ScrollView>

            <Pressable
              accessibilityRole="button"
              onPress={submit}
              style={({ pressed }) => [styles.submitWrap, pressed && { opacity: 0.9 }]}
            >
              <LinearGradient
                colors={[colors.ctaFrom, colors.ctaTo]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.submitGradient}
              >
                <MagnifyingGlass size={18} color={colors.ctaInk} weight="bold" />
                <Txt font="displayBlack" size={15} color={colors.ctaInk}>
                  {t('widgetSearch')}
                </Txt>
              </LinearGradient>
            </Pressable>
          </Animated.View>
        </View>
      </Modal>
    </>
  );
}

function TabButton({
  label,
  Icon,
  on,
  onPress,
}: {
  label: string;
  Icon: React.ComponentType<{ size: number; color: string }>;
  on: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[styles.tab, on && styles.tabOn]}
    >
      <Icon size={14} color={on ? colors.ctaInk : 'rgba(255,255,255,0.7)'} />
      <Txt font="bodyBold" size={12} color={on ? colors.ctaInk : 'rgba(255,255,255,0.7)'}>
        {label}
      </Txt>
    </Pressable>
  );
}

function Field({
  label,
  icon,
  value,
  placeholder,
  onFocus,
  onChange,
  onClear,
}: {
  label: string;
  icon: React.ReactNode;
  value: string;
  placeholder: string;
  onFocus: () => void;
  onChange: (v: string) => void;
  onClear?: () => void;
}) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Txt font="bodySemi" size={11} color="rgba(255,255,255,0.6)" style={styles.kicker}>
        {label.toUpperCase()}
      </Txt>
      <View style={styles.field}>
        {icon}
        <TextInput
          value={value}
          onChangeText={onChange}
          onFocus={onFocus}
          placeholder={placeholder}
          placeholderTextColor="rgba(255,255,255,0.4)"
          style={styles.input}
        />
        {onClear ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear" onPress={onClear}>
            <X size={14} color="rgba(255,255,255,0.4)" />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function Step({
  Icon,
  disabled,
  onPress,
  label,
}: {
  Icon: React.ComponentType<{ size: number; color: string }>;
  disabled: boolean;
  onPress: () => void;
  label: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.step, disabled && { opacity: 0.35 }]}
    >
      <Icon size={16} color="#FFFFFF" />
    </Pressable>
  );
}

const SHEET_BG = '#14201A';

const styles = StyleSheet.create({
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  searchLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 4,
    paddingHorizontal: 0,
  },
  caret: { width: 2, height: 18, marginLeft: 2, borderRadius: 1, backgroundColor: colors.ctaTo },
  searchBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kicker: { letterSpacing: 1.1 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.8)' },
  sheet: {
    maxHeight: '85%',
    backgroundColor: SHEET_BG,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  tabs: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  tabOn: { backgroundColor: colors.ctaTo },
  close: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  sheetBody: { paddingHorizontal: 20, paddingTop: 16 },
  field: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  input: { flex: 1, minWidth: 0, color: '#FFFFFF', fontSize: 14, padding: 0 },

  suggest: {
    padding: 12,
    borderRadius: radius.card,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    marginBottom: 16,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  matchHead: { marginTop: 12, paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' },
  match: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },

  stepper: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  step: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },

  calendar: {
    marginTop: 10,
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: 10,
  },
  submitWrap: {
    margin: 20,
    marginTop: 12,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  submitGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: radius.pill,
  },
});
