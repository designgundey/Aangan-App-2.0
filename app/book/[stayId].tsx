import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { BookingFeeSheet, Body, Screen, ScreenHeader } from '@/components';
import { DateRangePicker } from '@/components/DateRangePicker';
import { ApiError } from '@/api/client';
import { BookingFeeRequired } from '@/api/endpoints';
import type { BookingDTO } from '@/api/types';
import { useStay } from '@/data/useStays';
import { addDays, formatDateLong, formatRange, fromISODate, startOfDay, toISODate } from '@/data/search';
import { useI18n } from '@/i18n';
import {
  bookingSteps,
  pickedRooms,
  roomsNote,
  bookingTotal,
  chosenRoom,
  chosenRoute,
  maxGuestsOf,
  nightsOf,
  RIDE_PLACES,
  roomsOf,
  routeEnds,
  routeForSearch,
  routesOf,
  validateBooking,
  type BookingErrors,
  type BookingForm,
  type BookItem,
} from '@/lib/bookingForm';
import { roomFit, roomOpen, roomPerPerson, roomPhotos, roomUnits } from '@/lib/roomFit';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { useAudience } from '@/lib/audience';
import { isBookable } from '@/data/listingKind';
import { clearBookingDraft, getBookingDraft, RESUME_PARAM, saveBookingDraft } from '@/lib/bookingDraft';
import { rupees, usePrice } from '@/lib/prices';
import { seasonKey, unitKey } from '@/components/listingDetail';
import { useStore, type Booking, type BookingInput } from '@/state/store';
import { readingMax } from '@/theme';
import {
  AgText,
  Box,
  Button,
  Chip,
  Chips,
  FieldError,
  Icon,
  IconButton,
  Option,
  Press,
  SelectField,
  StepProgress,
  TextField,
  useAg,
  useAgStyles,
  type Ag,
} from '@/ag';

const rs = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const today = () => toISODate(startOfDay(new Date()));
const plusDays = (iso: string, n: number) => toISODate(addDays(fromISODate(iso), n));

/** Pickup times every quarter hour, as the website's time field (step 900). */
const TIMES = Array.from({ length: 96 }, (_, i) => {
  const h = Math.floor(i / 4);
  const m = (i % 4) * 15;
  const value = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  const label = `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  return { value, label };
});

/**
 * The booking screen behind "Book now", as the website's BookingScreen (components/listing-detail/
 * ReserveSection.tsx) with useBookingFlow: a step bar (guide only), the listing's name, then the
 * screen. Stay: dates, room, people, total, a message and Book now, all on one screen. Ride: trip,
 * from and to, date and pickup time, days on a day-rate trip, people and total. Guide: which day,
 * then services, people and Book now. Without the pass, Book now saves the request and the fee
 * sheet (₹1 or the pass) sends it.
 */
export default function BookScreen() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const params = useLocalSearchParams<{
    stayId: string; in?: string; out?: string; adults?: string; children?: string; guests?: string;
    from?: string; to?: string; room?: string; route?: string; resume?: string;
  }>();
  const router = useRouter();
  const { t } = useI18n();
  const { state, bookInstant, bookViaApi, finishSent, usingApi, syncVouchers } = useStore();
  const { stay, loading } = useStay(params.stayId);
  const { side } = useAudience();
  const fee = usePrice('booking_commission');

  // The listing as the booking rules read it (lib/bookingForm.ts).
  const item = useMemo<(BookItem & { id: string; type: string }) | null>(() => (stay ? {
    id: stay.id,
    type: stay.listingType ?? 'homestay',
    price: stay.pricePerNight,
    max_guests: stay.maxGuests,
    extras: stay.extras as Record<string, any>,
  } : null), [stay]);

  // The opening form: the search's dates and people, and Find a ride's From and To (website initialForm).
  // Back from login or the pass on a fresh screen: the form as it was left (website draft).
  const [resumed] = useState(() => (one(params[RESUME_PARAM]) === '1' ? getBookingDraft(params.stayId) : null));
  const [form, setForm] = useState<BookingForm>(() => {
    if (resumed) return resumed.form;
    const checkIn = ISO.test(one(params.in)) ? one(params.in) : '';
    const checkOut = ISO.test(one(params.out)) && one(params.out) > checkIn ? one(params.out) : '';
    const people = Number(one(params.guests)) || (Number(one(params.adults)) || 0) + (Number(one(params.children)) || 0);
    return {
      check_in: checkIn,
      check_out: checkIn ? checkOut : '',
      guests: Math.max(1, people || 1),
      notes: '',
      ...(one(params.from) ? { pickup_place: one(params.from).slice(0, 120) } : {}),
      ...(one(params.to) ? { drop_place: one(params.to).slice(0, 120) } : {}),
      ...(one(params.room) ? { room: one(params.room) } : {}),
      ...(one(params.route) ? { route: one(params.route) } : {}),
    };
  });
  const [errors, setErrors] = useState<BookingErrors>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [ownRequest, setOwnRequest] = useState(false);
  const [step, setStep] = useState(resumed?.step ?? 1);
  // The request saved without the pass, waiting for the ₹1 fee or the pass (BookingFeeSheet).
  const [feeFor, setFeeFor] = useState<string | null>(null);
  const pending = useRef<BookingInput | null>(null);
  const [picking, setPicking] = useState(false);
  const [placeFocus, setPlaceFocus] = useState<'from' | 'to' | null>(null);

  const updateForm = (patch: Partial<BookingForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    // Editing a field clears its own complaint.
    setErrors((e) => {
      const next = { ...e };
      Object.keys(patch).forEach((k) => delete next[k as keyof BookingErrors]);
      if ('pickup_place' in patch || 'drop_place' in patch) delete next.route;
      return next;
    });
  };

  // Once the listing is in: open on tomorrow (one night for a stay), on the first open room, at 9 in
  // the morning for a ride, and on the driver's route that covers Find a ride's trip.
  const opened = useRef(false);
  useEffect(() => {
    if (!item || opened.current) return;
    opened.current = true;
    const patch: Partial<BookingForm> = {};
    if (!form.check_in) {
      const d = plusDays(today(), 1);
      Object.assign(patch, item.type === 'homestay'
        ? { check_in: d, check_out: form.check_out && form.check_out > d ? form.check_out : plusDays(d, 1) }
        : { check_in: d });
    } else if (item.type === 'homestay' && !form.check_out) {
      patch.check_out = plusDays(form.check_in, 1);
    }
    const open = roomsOf(item).filter(roomOpen);
    const kept = chosenRoom(item, form.room);
    if (item.type === 'homestay' && open.length && (!kept || !roomOpen(kept))) {
      patch.room = open[0].name;
      const fits = roomFit(open[0]).max || 0;
      if (fits > 0 && Number(form.guests) > fits) patch.guests = fits;
    }
    if (item.type === 'driver') {
      if (!form.pickup_time) patch.pickup_time = '09:00';
      if (!form.route) {
        const hit = routeForSearch(item, one(params.from), one(params.to));
        if (hit) patch.route = hit;
      }
    }
    if (Object.keys(patch).length) setForm((f) => ({ ...f, ...patch }));
    // Runs once, when the listing first arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item]);

  /**
   * This screen with what has been filled in so far, carried to login and to /pass so the
   * traveller lands back on the booking they were making with their dates and choices.
   */
  const here = useMemo(() => {
    const qs = new URLSearchParams();
    if (form.check_in) qs.set('in', form.check_in);
    if (form.check_out) qs.set('out', form.check_out);
    qs.set('guests', String(form.guests));
    // Everything else (message, pickup time, days, services, voucher, step) is in the draft.
    qs.set(RESUME_PARAM, '1');
    if (form.pickup_place) qs.set('from', form.pickup_place);
    if (form.drop_place) qs.set('to', form.drop_place);
    if (form.room) qs.set('room', form.room);
    if (form.route) qs.set('route', form.route);
    return `/book/${params.stayId}?${qs.toString()}`;
  }, [form, params.stayId]);

  useEffect(() => {
    saveBookingDraft(params.stayId, form, step);
  }, [form, step, params.stayId]);

  if (!stay || !item) {
    return (
      <Screen>
        <ScreenHeader title={t('reviewTitle')} />
        <View style={styles.centre}>
          {loading ? <ActivityIndicator color={c.r} /> : <AgText variant="small" style={{ textAlign: 'center' }}>{t('stayUnavailableBody')}</AgText>}
        </View>
      </Screen>
    );
  }

  // The website opens the booking steps only for a bookable listing that is taking bookings, on the
  // Traveller side (ListingDetail: bookable && !businessBrowse); otherwise its page shows instead.
  // A deep link here for a cafe, shop or place was a form with no fields and no button, and a
  // paused listing could be filled in only to be refused at Book now.
  const available = (stay.extras as Record<string, unknown> | undefined)?.available !== false && !stay.bookingsPaused;
  if (!isBookable(item.type) || !available || side === 'business') {
    return <Redirect href={(item.type === 'homestay' ? `/stay/${stay.id}` : `/listing/${stay.id}`) as never} />;
  }

  const isStay = item.type === 'homestay';
  const isDriver = item.type === 'driver';
  const isGuide = item.type === 'guide';
  const total = bookingSteps(item.type);
  const last = step >= total;
  const hasPass = state.hasPass;
  const feeText = rupees(fee.total);

  const services = isGuide && Array.isArray(item.extras?.services)
    ? (item.extras!.services as any[]).filter((s) => String(s?.name || '').trim()) : [];
  const routes = isDriver ? routesOf(item) : [];
  const rooms = isStay ? roomsOf(item) : [];
  const room = isStay ? chosenRoom(item, form.room) : null;
  const route = isDriver ? chosenRoute(item, form.route) : null;
  const perDay = isDriver && route?.unit === 'day';
  const days = Math.max(1, Number(form.days) || 1);
  const nights = nightsOf(form);
  const guests = Math.max(1, Number(form.guests) || 1);
  const rate = Number(item.price) || 0;
  const gross = bookingTotal(item, form);
  const pct = form.voucher_pct || 0;
  const off = Math.round((gross * pct) / 100);
  const fit = roomFit(room);
  const maxGuests = maxGuestsOf(item, form);
  const extraGuests = isStay && room && fit.occ ? Math.max(0, Math.min(guests, maxGuests) - fit.occ) : 0;
  const unitLabel = (u: string) => t(unitKey(u));

  const resolveErrors = (): boolean => {
    const found = validateBooking(item, form);
    const next: BookingErrors = {};
    (Object.keys(found) as (keyof BookingErrors)[]).forEach((k) => {
      const v = found[k]!;
      next[k] = typeof v === 'string' ? t(v) : t(v.key, { max: v.max });
    });
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const pickRoom = (name: string) => {
    const fits = roomFit(chosenRoom(item, name)).max || 0;
    updateForm({ room: name, ...(fits > 0 && guests > fits ? { guests: fits } : {}) });
  };
  // Several rooms at once: how many of each, by name. The first one chosen (in the host's order)
  // stays `room`, the one the server takes; the host reads all of them in the message.
  const picked = isStay ? pickedRooms(item, form) : [];
  const totalRooms = picked.reduce((n, p) => n + p.count, 0);
  const countOf = (name: string) => picked.find((p) => p.room.name === name)?.count ?? 0;
  const setRoomCount = (name: string, n: number) => {
    const counts: Record<string, number> = {};
    for (const p of picked) counts[p.room.name] = p.count;
    // Never more of a room than the host has (roomUnits: 1 per listed room unless the room says how many).
    if (n > 0) counts[name] = Math.min(roomUnits(roomsOf(item).find((r) => r.name === name)), n);
    else delete counts[name];
    const first = roomsOf(item).find((r) => (counts[r.name] ?? 0) > 0)?.name;
    updateForm({ room_counts: counts, room: first });
  };
  const pickRoute = (name: string) => {
    const ends = routeEnds(name);
    updateForm({
      route: name || undefined,
      // The route's own ends fill an empty From / To, so a plain route pick still says where.
      ...(ends && !form.pickup_place?.trim() ? { pickup_place: ends[0] } : {}),
      ...(ends && !form.drop_place?.trim() ? { drop_place: ends[1] } : {}),
    });
  };

  const goTo = (b: Booking) => {
    clearBookingDraft(params.stayId);
    goToBooking(b);
  };
  const goToBooking = (b: Booking) => router.replace((b.status === 'confirmed' ? `/confirmed/${b.id}` : `/request-sent/${b.id}`) as never);

  /** What the store records for this request (and what the fee sheet's send finishes). */
  const inputFor = (): BookingInput => {
    const pickupBits = [form.pickup_place, form.drop_place].filter(Boolean).join(' → ');
    const people = `${guests} ${t('guests').toLowerCase()}`;
    return {
      type: isDriver ? 'ride' : isGuide ? 'walk' : 'stay',
      subjectId: stay.id,
      title: stay.name,
      subtitle: isStay
        ? `${formatRange(form.check_in, form.check_out)} · ${nights} ${nights === 1 ? t('night') : t('nights')} · ${people}`
        : [pickupBits, form.check_in ? formatDateLong(form.check_in) : '', people].filter(Boolean).join(' · '),
      providerName: stay.hostName,
      providerFirstName: stay.hostFirstName,
      // The host's own price, recorded for reference. It is paid to the host, never here.
      amount: gross,
      room: isStay ? room?.name ?? stay.rooms : undefined,
      guests,
      dates: isStay ? formatRange(form.check_in, form.check_out) : undefined,
      message: roomsNote(item.type, form).trim() || undefined,
      checkIn: form.check_in || undefined,
      // A multi-day ride ends on its last day, as the server sets it (checkDriverTrip), so "Request
      // sent" shows the whole trip as the website does.
      // A guide keeps the search's end date, as the website sends it (useBookingFlow check_out).
      checkOut: isStay || isGuide
        ? form.check_out || undefined
        : perDay && days > 1 && form.check_in ? plusDays(form.check_in, days - 1) : undefined,
      nights: isStay ? nights : undefined,
      listingType: item.type,
      instant: true,
      // Contact details stay closed until the booking is confirmed (the confirmation resolves them).
      ...(usingApi ? {} : { providerPhone: stay.providerPhone ?? null, latitude: stay.latitude ?? null, longitude: stay.longitude ?? null }),
      voucherId: form.voucher_id,
      routeName: isDriver && form.route ? form.route : undefined,
      services: isGuide && form.services?.length ? form.services : undefined,
      roomName: isStay && room ? room.name : undefined,
      pickupPlace: isDriver && form.pickup_place?.trim() ? form.pickup_place.trim() : undefined,
      dropPlace: isDriver && form.drop_place?.trim() ? form.drop_place.trim() : undefined,
      pickupTime: isDriver && form.pickup_time ? form.pickup_time : undefined,
      days: perDay ? days : undefined,
    };
  };

  const failed = (err: unknown) => {
    if (err instanceof ApiError && err.code === 'already_requested') {
      // These dates are held by this traveller's own earlier request: point them to it.
      setMsg(t('bookAlreadyRequested'));
      setOwnRequest(true);
    } else if (err instanceof ApiError && err.isConflict && err.code !== 'too_many_requests') {
      setMsg(err.message || t('bookDatesGoneBody'));
    } else if (err instanceof ApiError && err.status === 401) {
      // Only a lost session goes to login. A 403 is a refusal for a signed-in person (e.g. booking
      // from the business side) and is said in the server's words below, as on the website.
      router.push(`/(onboarding)/login?next=${encodeURIComponent(here)}` as never);
    } else {
      // A voucher the server no longer accepts would fail every retry: drop it, as the website does.
      if (form.voucher_id && /voucher/i.test((err as Error).message)) {
        setForm((f) => ({ ...f, voucher_id: undefined, voucher_pct: undefined }));
        void syncVouchers().catch(() => {});
      }
      setMsg((err as Error).message || t('bkFailed'));
    }
  };

  const doBook = async () => {
    setMsg(null);
    setOwnRequest(false);
    // Checked before the login wall, so nobody signs in only to learn they needed dates (QA 2.4).
    if (!resolveErrors()) return;
    if (usingApi && !state.signedIn) {
      router.push(`/(onboarding)/login?next=${encodeURIComponent(here)}` as never);
      return;
    }
    const input = inputFor();
    if (!usingApi) {
      // No backend configured: the bundled demo keeps the booking on the device.
      goTo(bookInstant(input));
      return;
    }
    setBusy(true);
    try {
      goTo(await bookViaApi(input));
    } catch (err) {
      // Without the pass the request is saved, not sent: the fee sheet offers ₹1 or the pass, and
      // sends it. The form stays as it is, so closing the sheet loses nothing.
      if (err instanceof BookingFeeRequired) {
        pending.current = input;
        setFeeFor(err.bookingId);
      } else {
        failed(err);
      }
    } finally {
      setBusy(false);
    }
  };

  /** The fee sheet sent the request: show "Request sent", or confirm one no host has to accept. */
  const afterSent = async (sent: BookingDTO) => {
    setFeeFor(null);
    const input = pending.current ?? inputFor();
    try {
      goTo(await finishSent(input, sent));
    } catch (err) {
      // Checkout answered 402 fee_required: offer the fee sheet again, never cancel (website).
      if (err instanceof BookingFeeRequired) {
        pending.current = input;
        setFeeFor(err.bookingId);
      } else {
        failed(err);
      }
    }
  };

  const next = () => {
    if (step === 1 && !resolveErrors()) return;
    setPicking(false);
    setStep((s) => s + 1);
  };

  /* ── Pieces ─────────────────────────────────────────────────────────────── */

  const dateTile = (label: string, value: string, testID: string, error?: string) => (
    <View style={{ flex: 1, gap: 6 }}>
      <AgText variant="label">{label}</AgText>
      <Press accessibilityRole="button" accessibilityLabel={`${label}: ${value ? formatDateLong(value) : '—'}`} onPress={() => setPicking((v) => !v)}
        style={[styles.tile, { borderColor: error ? c.fail : picking ? c.r : c.outline }]} testID={testID}>
        <Icon name="t_trip" size={18} color={c.r} />
        <AgText variant="input" numberOfLines={1} style={{ flex: 1 }}>{value ? formatDateLong(value) : '—'}</AgText>
      </Press>
    </View>
  );

  const picker = (range: boolean) => picking ? (
    <View style={styles.picker}>
      <DateRangePicker
        single={!range}
        checkIn={form.check_in || plusDays(today(), 1)}
        checkOut={range ? form.check_out || plusDays(form.check_in || today(), 2) : form.check_in || plusDays(today(), 1)}
        months={1}
        onChange={({ checkIn, checkOut }) => {
          if (range) updateForm({ check_in: checkIn, check_out: checkOut });
          else {
            updateForm({ check_in: checkIn });
            setPicking(false);
          }
        }}
      />
      {range ? <Button variant="text" label={t('bkDone')} onPress={() => setPicking(false)} style={{ alignSelf: 'flex-end' }} /> : null}
    </View>
  ) : null;

  // A compact counter box: its name on top, − n + under it. Two fit side by side (people, rooms).
  const counter = (o: {
    label: string; icon: 'person' | 'home'; value: number; min: number; max: number; onChange: (n: number) => void;
    minusLabel: string; plusLabel: string; testID: string; error?: boolean; wide?: boolean;
  }) => (
    <View style={[styles.counter, o.wide && styles.counterWide, o.error ? { borderColor: c.fail } : null]} testID={o.testID} accessibilityLabel={o.label}>
      <View style={styles.sblab}>
        <Icon name={o.icon} size={18} color={c.r} />
        <AgText variant="lead" style={{ fontSize: 15 }}>{o.label}</AgText>
      </View>
      <View style={styles.mstep}>
        <IconButton small label={o.minusLabel} icon={<AgText variant="lead">−</AgText>} disabled={o.value <= o.min}
          onPress={() => o.onChange(Math.max(o.min, o.value - 1))} testID={`${o.testID}-minus`} />
        <AgText variant="lead" accessibilityLiveRegion="polite" style={{ minWidth: 24, textAlign: 'center' }}>{o.value}</AgText>
        <IconButton small label={o.plusLabel} icon="plus" disabled={o.value >= o.max}
          onPress={() => o.onChange(Math.min(o.max, o.value + 1))} testID={`${o.testID}-plus`} />
      </View>
    </View>
  );

  const roomCount = Math.max(1, Number(form.rooms) || 1);
  const people = (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {counter({
          label: t('bkPeople'), icon: 'person', value: Math.min(guests, maxGuests), min: 1, max: maxGuests,
          onChange: (n) => updateForm({ guests: n }), minusLabel: t('bkPeopleMinus'), plusLabel: t('bkPeoplePlus'),
          testID: 'booking-guests', error: !!errors.guests, wide: !(isStay && rooms.length === 0),
        })}
        {/* Rooms: a homestay without room types (with them, each room row has its own count). The host reads it in the message. */}
        {isStay && rooms.length === 0 ? counter({
          label: t('bkRooms'), icon: 'home', value: roomCount, min: 1, max: 10,
          onChange: (n) => updateForm({ rooms: n }), minusLabel: t('bkRoomsMinus'), plusLabel: t('bkRoomsPlus'),
          testID: 'booking-rooms',
        }) : null}
      </View>
      <FieldError testID="booking-error-guests">{errors.guests}</FieldError>
    </View>
  );

  const line = (label: string, value: string, testID?: string) => (
    <View style={styles.sumRow} testID={testID}>
      <AgText variant="small" style={{ flex: 1 }}>{label}</AgText>
      <AgText variant="small" color={c.inkStrong}>{value}</AgText>
    </View>
  );

  const totalBox = (
    <Box testID="booking-breakdown">
      {/* A per-person room: say how the night adds up ("₹600 × 3 guests × 2 nights"). */}
      {isStay && room && roomPerPerson(room) && nights > 0 && Number(room.price) > 0
        ? line(
          t(nights === 1 ? 'bkPerPersonLine1' : 'bkPerPersonLine', { price: rs(Number(room.price)), guests: Math.min(guests, maxGuests), count: nights }),
          rs(Number(room.price) * Math.min(guests, maxGuests) * nights),
          'booking-perperson-line',
        ) : null}
      {extraGuests > 0 && nights > 0
        ? line(
          t(extraGuests === 1 ? 'bkExtraMattressLine1' : 'bkExtraMattressLine', { count: extraGuests }),
          fit.extraBedPrice > 0 ? `+${rs(extraGuests * fit.extraBedPrice * nights)}` : t('bkExtraFree'),
          'booking-extra-line',
        ) : null}
      {pct > 0 && gross > 0 ? line(t('bkVoucherDiscount', { pct }), `−${rs(off)}`, 'booking-voucher-line') : null}
      <View style={styles.sumRow}>
        <AgText variant="lead" style={{ flex: 1 }}>{t('bkTotalHost')}</AgText>
        <AgText variant="lead" color={c.r}>{gross > 0 ? rs(gross - off) : '—'}</AgText>
      </View>
    </Box>
  );

  const nextBtn = <Button variant="primary" go block label={t('bkNext')} onPress={next} testID="booking-next" />;

  // The last screen ends here instead of with Next: a message for the host, vouchers, Book now
  // (with the ₹1 fee when there is no pass), and what sending costs.
  const bookPart = (
    <>
      <TextField label={t('bkNote')} value={form.notes} maxLength={200} onChangeText={(v) => updateForm({ notes: v })} testID="booking-notes" />

      {state.vouchers.length > 0 ? (
        <View style={{ gap: 8 }} testID="booking-vouchers">
          <AgText variant="eyebrow">{t('voucherApply')}</AgText>
          <Chips>
            {state.vouchers.map((v) => {
              const on = form.voucher_id === v.id;
              return (
                <Chip key={v.id} on={on} icon={on ? 'check' : undefined} testID={`booking-voucher-${v.id}`}
                  label={`${t('voucherPercentOff', { pct: v.discountPercentage })} · ${t('voucherReferralReward')}`}
                  onPress={() => updateForm({ voucher_id: on ? undefined : v.id, voucher_pct: on ? undefined : v.discountPercentage })} />
              );
            })}
          </Chips>
        </View>
      ) : null}

      {/* Kept short: the fee and that it is not refundable are told in the payment sheet before paying. */}
      <Button variant="primary" go disabled={busy} style={{ alignSelf: 'flex-start' }} onPress={() => void doBook()} testID="booking-submit"
        label={busy ? t('agBkLoading') : hasPass ? t('bkBookNow') : `${t('bkBookNow')} · ${feeText}`} />
      <FieldError testID="booking-msg">{msg}</FieldError>
      {ownRequest ? <Button variant="text" label={t('bookSeeTrips')} onPress={() => router.replace('/trips' as never)} /> : null}
      <FieldError>{errors.route || errors.check_in || errors.check_out || errors.guests || errors.room}</FieldError>
    </>
  );
  const endPart = last ? bookPart : nextBtn;

  const placeField = (which: 'from' | 'to') => {
    const key = which === 'from' ? 'pickup_place' : 'drop_place';
    const value = form[key] || '';
    const typed = value.trim().toLowerCase();
    const hints = placeFocus === which
      ? RIDE_PLACES.filter((p) => p.toLowerCase() !== typed && (!typed || p.toLowerCase().includes(typed))).slice(0, 6)
      : [];
    return (
      <View style={{ gap: 8 }}>
        <TextField label={which === 'from' ? t('bkFrom') : t('bkTo')} value={value} maxLength={120} autoCorrect={false}
          placeholder={t('bkFindPlace')} onChangeText={(v) => updateForm({ [key]: v })}
          onFocus={() => setPlaceFocus(which)} onBlur={() => setPlaceFocus((f) => (f === which ? null : f))}
          testID={which === 'from' ? 'booking-from' : 'booking-to'} />
        {hints.length ? (
          <Chips scroll>
            {hints.map((p) => <Chip key={p} label={p} icon="pin" onPress={() => { updateForm({ [key]: p }); setPlaceFocus(null); }} />)}
          </Chips>
        ) : null}
      </View>
    );
  };

  const guideDays = [0, 1, 2].map((d) => plusDays(today(), d));
  const seasons = Array.isArray(item.extras?.seasons) ? (item.extras!.seasons as string[]) : [];

  return (
    <Screen>
      <ScreenHeader title={t('reviewTitle')} onBack={step > 1 ? () => setStep((s) => s - 1) : undefined} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Body bottomPad={32} max={readingMax} contentContainerStyle={{ gap: 16, paddingTop: 8 }} testID="detail-reserve">
          {/* The same progress row as Plan a trip and the business sign-up; back stays in the header. */}
          {total > 1 ? <StepProgress total={total} at={step - 1} back={false} testID="book-progress" /> : null}
          {/* The place being booked: its photo, then its name and area. */}
          <View style={styles.head} testID="booking-head">
            {stay.photo || stay.images?.[0] ? (
              <Image source={{ uri: stay.photo || stay.images?.[0] }} style={[styles.thumb, { backgroundColor: c.creme2 }]} accessibilityIgnoresInvertColors />
            ) : null}
            <View style={{ flex: 1, minWidth: 0 }}>
              <AgText variant="lead" numberOfLines={2}>{stay.name}</AgText>
              {stay.area ? <AgText variant="small" numberOfLines={1}>{stay.area}</AgText> : null}
            </View>
          </View>

          {/* ---------- stay: dates, room, people, total ---------- */}
          {isStay && step === 1 ? (
            <>
              <View style={styles.daterange}>
                {dateTile(t('bkCheckIn'), form.check_in, 'booking-checkin', errors.check_in)}
                <View style={styles.arrowSlot}><Icon name="arrowr" size={18} color={c.inkMuted} /></View>
                {dateTile(t('bkCheckOut'), form.check_out, 'booking-checkout', errors.check_out)}
              </View>
              <FieldError>{errors.check_in || errors.check_out}</FieldError>
              {picker(true)}
              {rooms.length > 0 ? (
                <View style={{ gap: 8 }} testID="booking-room">
                  <AgText variant="label">{t('bkRoom')}</AgText>
                  {rooms.map((r, i) => {
                    const open = roomOpen(r);
                    const f = roomFit(r);
                    // Short, as the website writes it: price · people (+extra) · Full.
                    const sub = [
                      Number(r.price) > 0 ? `${rs(Number(r.price))}${roomPerPerson(r) ? ` ${t('bkPerPersonShort')}` : ''}` : '',
                      Number(r.occ) > 0 ? `${t('bkPplMany', { count: Number(r.occ) })}${f.extraBeds > 0 ? ` (+${f.extraBeds})` : ''}` : '',
                      open ? '' : t('bkRoomFull'),
                    ].filter(Boolean).join(' · ');
                    const count = open ? countOf(r.name) : 0;
                    const on = count > 0;
                    const photo = roomPhotos(r).map((u) => fixMediaUrl(u) || u)[0];
                    // The room's photo, its name and details, then + to add it; once added, − n + for how many.
                    // Any number of rooms can be added; − to 0 takes the room off.
                    return (
                      <Press key={i} accessibilityRole="button" accessibilityState={{ selected: on, disabled: !open }}
                        onPress={open && !on ? () => setRoomCount(r.name, 1) : undefined}
                        style={[styles.roomRow, on && { borderColor: c.rInk, backgroundColor: c.rTint }, !open && { opacity: 0.5 }]}
                        testID={`booking-room-${i}`}>
                        {photo ? <Image source={{ uri: photo }} style={[styles.roomThumb, { backgroundColor: c.creme2 }]} /> : null}
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <AgText variant="lead" style={{ fontSize: 15 }} numberOfLines={2}>{r.name}</AgText>
                          {sub ? <AgText variant="small" numberOfLines={2}>{sub}</AgText> : null}
                        </View>
                        {!open ? null : on ? (
                          <View style={styles.mstep}>
                            <IconButton small label={t('bkRoomsMinus')} icon={<AgText variant="lead">−</AgText>}
                              disabled={count <= 1 && totalRooms <= 1}
                              onPress={() => setRoomCount(r.name, count - 1)} testID={`booking-room-${i}-minus`} />
                            <AgText variant="lead" accessibilityLiveRegion="polite" style={{ minWidth: 18, textAlign: 'center' }}>{count}</AgText>
                            <IconButton small label={t('bkRoomsPlus')} icon="plus" disabled={count >= roomUnits(r)}
                              onPress={() => setRoomCount(r.name, count + 1)} testID={`booking-room-${i}-plus`} />
                          </View>
                        ) : (
                          <IconButton small label={t('bkRoomAdd', { room: r.name })} icon="plus"
                            onPress={() => setRoomCount(r.name, 1)} testID={`booking-room-${i}-add`} />
                        )}
                      </Press>
                    );
                  })}
                  <FieldError>{errors.room}</FieldError>
                </View>
              ) : null}
              {people}
              {totalBox}
              {endPart}
            </>
          ) : null}

          {/* ---------- ride: trip, from and to, date and pickup time, days, people, total ---------- */}
          {isDriver && step === 1 ? (
            <>
              <AgText variant="pageTitle" accessibilityRole="header">{t('bkRideH')}</AgText>
              {routes.length > 0 ? (
                <SelectField label={t('bkTrip')} value={form.route || ''} onChange={(v) => pickRoute(v)} testID="booking-route"
                  placeholder={t('bkRoutePick')}
                  options={[{ value: '', label: t('bkRoutePick') }, ...routes.map((r) => ({
                    value: r.name,
                    label: `${r.name}${r.price ? ` · ${rs(r.price)} ${unitLabel(r.unit)}` : ''}`,
                  }))]} />
              ) : null}
              {placeField('from')}
              {placeField('to')}
              <FieldError testID="booking-error-route">{errors.route}</FieldError>
              {(route?.price || rate) > 0 ? (
                <View style={styles.noteRow} testID="booking-rate">
                  <Icon name="car" size={16} color={c.r} />
                  <AgText variant="small">
                    {route
                      ? `${route.unit === 'day' ? t('bkDayRate') : t('bkFare')} · ${rs(route.price || rate)} ${unitLabel(route.unit)}`
                      : `${t('bkDayRate')} · ${rs(rate)} ${unitLabel('day')}`}
                  </AgText>
                </View>
              ) : null}
              <View style={styles.daterange}>
                {dateTile(t('bkJourneyDate'), form.check_in, 'booking-date', errors.check_in)}
                <View style={{ flex: 1 }}>
                  <SelectField label={t('bkPickupTime')} value={form.pickup_time || ''} onChange={(v) => updateForm({ pickup_time: v || undefined })}
                    options={TIMES} testID="booking-time" />
                </View>
              </View>
              <FieldError testID="booking-error-date">{errors.check_in}</FieldError>
              {picker(false)}
              {perDay ? (
                <>
                  <View style={styles.sbrow} testID="booking-days">
                    <View style={styles.sblab}>
                      <Icon name="t_trip" size={20} color={c.r} />
                      <AgText variant="lead" style={{ fontSize: 16 }}>{t('bkNDays')}</AgText>
                    </View>
                    <View style={styles.mstep}>
                      <IconButton small label={t('bkDayMinus')} icon={<AgText variant="lead">−</AgText>} disabled={days <= 1}
                        onPress={() => updateForm({ days: days - 1 })} />
                      <AgText variant="lead" style={{ minWidth: 24, textAlign: 'center' }}>{days}</AgText>
                      <IconButton small label={t('bkDayPlus')} icon="plus" disabled={days >= 30} onPress={() => updateForm({ days: days + 1 })} />
                    </View>
                  </View>
                  {form.check_in && days > 1 ? (
                    <AgText variant="small">{formatDateLong(form.check_in)} → {formatDateLong(plusDays(form.check_in, days - 1))}</AgText>
                  ) : null}
                </>
              ) : null}
              {people}
              {totalBox}
              {endPart}
            </>
          ) : null}

          {/* ---------- guide: which day ---------- */}
          {isGuide && step === 1 ? (
            <>
              <AgText variant="pageTitle" accessibilityRole="header">{t('bkWhen')}</AgText>
              <Chips>
                {guideDays.map((day, i) => (
                  <Chip key={day} on={form.check_in === day} onPress={() => updateForm({ check_in: day })}
                    label={i === 0 ? t('bkToday') : i === 1 ? t('bkTomorrow') : formatDateLong(day)} />
                ))}
              </Chips>
              {dateTile(t('bkOtherDate'), form.check_in, 'booking-date', errors.check_in)}
              {seasons.length ? (
                <AgText variant="hint" testID="booking-guide-seasons">
                  {t('bkGuideSeasons', { seasons: seasons.map((s) => (seasonKey(s) ? t(seasonKey(s)!) : s)).join(', ') })}
                </AgText>
              ) : null}
              <FieldError testID="booking-error-date">{errors.check_in}</FieldError>
              {picker(false)}
              {nextBtn}
            </>
          ) : null}

          {/* ---------- guide: services and people ---------- */}
          {isGuide && step === 2 ? (
            <>
              <AgText variant="pageTitle" accessibilityRole="header">{services.length > 0 ? t('bkServices') : t('bkHowMany')}</AgText>
              {services.length > 0 ? (
                <View style={{ gap: 8 }} testID="booking-services">
                  {services.map((s, i) => {
                    const name = String(s.name).trim();
                    const on = (form.services || []).includes(name);
                    return (
                      <Option key={i} multi on={on} title={name} testID={`booking-service-${i}`}
                        sub={s.price ? `${rs(Number(s.price))} ${unitLabel(s.unit || 'day')}` : undefined}
                        onPress={() => updateForm({ services: on ? (form.services || []).filter((x) => x !== name) : [...(form.services || []), name] })} />
                    );
                  })}
                </View>
              ) : null}
              {people}
              {totalBox}
              {endPart}
            </>
          ) : null}
        </Body>
      </KeyboardAvoidingView>

      <BookingFeeSheet
        bookingId={feeFor}
        // Closing it leaves the request unsent, on this screen, ready to send again (as the website).
        onClose={() => setFeeFor(null)}
        onConfirmed={(b) => void afterSent(b)}
      />
    </Screen>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
  daterange: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  tile: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: c.surface,
  },
  picker: { padding: 12, borderRadius: 22, borderWidth: 1, borderColor: c.warmline, backgroundColor: c.surface },
  sbrow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 64,
    paddingHorizontal: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: c.warmline,
    backgroundColor: c.creme,
  },
  sblab: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  roomRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 20, borderWidth: 1.5, borderColor: c.outline, backgroundColor: c.surface },
  roomThumb: { width: 52, height: 52, borderRadius: 12 },
  // Alone on its row: the name left, − n + right.
  counterWide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  counter: { flex: 1, gap: 10, padding: 14, borderRadius: 22, borderWidth: 1, borderColor: c.warmline, backgroundColor: c.creme },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 56, height: 56, borderRadius: 14 },
  // The arrow between Check-in and Check-out, centred on the date pills (56 tall) under their labels.
  arrowSlot: { height: 56, justifyContent: 'center' },
  mstep: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sumRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  noteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
});
