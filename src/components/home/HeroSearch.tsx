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
import React, { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Rect } from 'react-native-svg';

import { listListings } from '@/api/endpoints';
import type { ListingDTO } from '@/api/types';
import { addDays, formatRange, startOfDay, toISODate } from '@/data/search';
import { useI18n } from '@/i18n';
import { colors, radius } from '@/theme';

import { DateRangePicker } from '../DateRangePicker';
import { Txt } from '../Txt';

/**
 * The site's hero booking widget at phone width
 * (frontend/src/components/BookingWidget.tsx, its `md:hidden` branch).
 *
 * A dark resting pill over the hero — a two-line summary and a red search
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

const AnimatedRect = Animated.createAnimatedComponent(Rect);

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
  const [reduceMotion, setReduceMotion] = useState(false);

  const type = tab === 'stay' ? 'homestay' : 'driver';
  const term = field === 'from' ? from : field === 'to' ? to : q;
  const setTerm = field === 'from' ? setFrom : field === 'to' ? setTo : setQ;

  // Places first: the typed term narrows the list, and an empty one shows the
  // popular six rather than nothing.
  const places = useMemo(() => {
    const needle = term.trim().toLowerCase();
    if (!needle) return POPULAR;
    return PLACES.filter((p) => p.toLowerCase().includes(needle)).slice(0, 10);
  }, [term]);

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

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => subscription.remove();
  }, []);

  const dateLabel = checkIn && checkOut ? formatRange(checkIn, checkOut) : t('widgetAnyDates');
  const place = tab === 'driver' ? [from.trim(), to.trim()].filter(Boolean).join(' → ') : q.trim();
  const summary =
    [place, checkIn || checkOut ? dateLabel : '', guests > 1 ? t('widgetGuests', { count: guests }) : '']
      .filter(Boolean)
      .join('  ·  ') || '';

  const submit = () => {
    setOpen(false);
    const params = new URLSearchParams();
    if (checkIn) params.set('checkIn', checkIn);
    if (checkOut) params.set('checkOut', checkOut);
    if (guests > 1) params.set('adults', String(guests));

    if (tab === 'driver') {
      if (from.trim()) params.set('from', from.trim());
      if (to.trim()) params.set('to', to.trim());
    } else if (q.trim()) {
      params.set('q', q.trim());
    }
    const qs = params.toString();
    router.push(`/category/${type}${qs ? `?${qs}` : ''}` as never);
  };

  return (
    <>
      {/* Resting pill */}
      <View style={styles.traceFrame}>
        <RunningBorder active={!reduceMotion} />

        <View style={styles.pill}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('widgetSearch')}
            accessibilityState={{ expanded: open }}
            onPress={() => setOpen(true)}
            style={styles.pillMain}
          >
            <MapPin size={18} color="rgba(255,255,255,0.8)" />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Txt font="bodySemi" size={11} color="rgba(255,255,255,0.6)" style={styles.kicker}>
                {t('widgetSearch').toUpperCase()}
              </Txt>
              <Txt font="bodyBold" size={14} color="#FFFFFF" numberOfLines={1}>
                {summary || t('widgetSearchShort')}
              </Txt>
            </View>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('widgetSearch')}
            onPress={submit}
            style={({ pressed }) => [styles.go, pressed && { transform: [{ scale: 0.95 }] }]}
          >
            <MagnifyingGlass size={18} color="#FFFFFF" weight="bold" />
          </Pressable>
        </View>
      </View>

      {/* Sheet */}
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />

          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) }]}>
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
                onPress={() => setOpen(false)}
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
                        onPress={() => {
                          setOpen(false);
                          router.push(`/listing/${m.id}` as never);
                        }}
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
              style={({ pressed }) => [styles.submit, pressed && { opacity: 0.9 }]}
            >
              <MagnifyingGlass size={18} color="#FFFFFF" weight="bold" />
              <Txt font="displayBlack" size={15} color="#FFFFFF">
                {t('widgetSearch')}
              </Txt>
            </Pressable>
          </View>
        </View>

      </Modal>
    </>
  );
}

function RunningBorder({ active }: { active: boolean }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const progress = useSharedValue(0);
  const inset = 1.25;
  const width = Math.max(0, size.width - inset * 2);
  const height = Math.max(0, size.height - inset * 2);
  const corner = Math.max(0, Math.min(height / 2, 28));
  const perimeter = Math.max(1, 2 * (width + height - 2 * corner) + 2 * Math.PI * corner);
  const trail = Math.min(96, perimeter * 0.3);

  useEffect(() => {
    if (!active || !size.width || !size.height) {
      cancelAnimation(progress);
      progress.value = 0;
      return;
    }
    progress.value = withRepeat(
      withTiming(1, { duration: 2800, easing: Easing.linear }),
      -1,
      false,
    );
    return () => cancelAnimation(progress);
  }, [active, progress, size.height, size.width]);

  const animatedProps = useAnimatedProps(
    () => ({ strokeDashoffset: -progress.value * perimeter }),
    [perimeter],
  );

  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={({ nativeEvent }) => setSize(nativeEvent.layout)}
    >
      {size.width && size.height ? (
        <Svg width={size.width} height={size.height} style={StyleSheet.absoluteFill}>
          <Rect
            x={inset}
            y={inset}
            width={width}
            height={height}
            rx={corner}
            fill="transparent"
            stroke="rgba(255,255,255,0.32)"
            strokeWidth={1.25}
          />
          {active ? (
            <AnimatedRect
              x={inset}
              y={inset}
              width={width}
              height={height}
              rx={corner}
              fill="transparent"
              stroke="#FFFFFF"
              strokeWidth={2}
              strokeLinecap="round"
              strokeDasharray={`${trail} ${perimeter - trail}`}
              animatedProps={animatedProps}
            />
          ) : null}
        </Svg>
      ) : null}
    </View>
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
      <Icon size={14} color={on ? colors.pine : 'rgba(255,255,255,0.7)'} />
      <Txt font="bodyBold" size={12} color={on ? colors.pine : 'rgba(255,255,255,0.7)'}>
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
  traceFrame: {
    alignSelf: 'stretch',
    padding: 1.5,
    overflow: 'hidden',
    borderRadius: radius.pill,
  },
  pill: {
    zIndex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 16,
    paddingRight: 6,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: '#0C0C0D',
    borderWidth: 0,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
  },
  pillMain: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 },
  kicker: { letterSpacing: 1.1 },
  go: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.flag,
    alignItems: 'center',
    justifyContent: 'center',
  },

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
  tabOn: { backgroundColor: '#FFFFFF' },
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
  submit: {
    margin: 20,
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: radius.pill,
    backgroundColor: colors.flag,
  },
});
