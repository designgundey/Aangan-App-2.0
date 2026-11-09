import React, { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { WhatsappLogo } from 'phosphor-react-native';

import {
  Badge,
  Body,
  Card,
  Logo,
  Monogram,
  PrimaryButton,
  Screen,
  SecondaryButton,
  Slab,
  Touch,
  Txt,
} from '@/components';
import { ApiError } from '@/api/client';
import { useI18n } from '@/i18n';
import { guideTripMessage, waLink } from '@/lib/tripMessages';
import { useStore, type Booking } from '@/state/store';
import { ListingFilterChips } from '@/components/ListingFilterChips';
import { useMyListings } from '@/data/useMyListings';
import { useNavClearance } from '@/components/useNavClearance';
import { colors, gutter, radius, touch } from '@/theme';

/** 10 · PROVIDER SIDE — PUSH & CONFIRM (plus the confirmed list below). */
export default function ProviderBookings() {
  const { t } = useI18n();
  const { state, pendingRequests, confirmBooking, declineBooking, syncProviderInbox, usingApi } =
    useStore();

  // The inbox is the server's, once there is one to ask.
  useEffect(() => {
    if (usingApi && state.signedIn) void syncProviderInbox().catch(() => {});
  }, [usingApi, state.signedIn, syncProviderInbox]);

  const [accepting, setAccepting] = useState(false);
  const [acceptError, setAcceptError] = useState<string | null>(null);
  const [declining, setDeclining] = useState(false);
  // The bottom nav floats over the screen; the pinned Accept/Decline footer has to clear it.
  const navClearance = useNavClearance();

  // One listing at a time, as the website dashboard's "All listings" chips.
  const { listings } = useMyListings();
  const [activeId, setActiveId] = useState<string | null>(null);
  const inScope = (b: Booking) => !activeId || b.subjectId === activeId;
  const chips = (
    <ListingFilterChips listings={listings} value={activeId} onChange={setActiveId} allLabel="All listings" testID="bookings-listing-filter" />
  );

  const top = pendingRequests.filter(inScope)[0];
  const confirmed = (state.providerLive
    ? state.providerRequests.filter((b) => b.status === 'confirmed')
    : state.bookings.filter((b) => b.status === 'confirmed')).filter(inScope);

  if (!top) {
    return (
      <Screen>
        <View style={styles.header}>
          <Slab color={colors.textMono} letterSpacing={1}>
            {t('hostAppLabel')}
          </Slab>
          <Txt font="displayBlack" size={24} style={{ marginTop: 6, letterSpacing: -0.5 }}>
            {t('navBookings')}
          </Txt>
        </View>
        <Body bottomPad={24} contentContainerStyle={{ gap: 11, paddingTop: 14 }}>
          {chips}
          <Card style={styles.emptyCard}>
            <Txt size={13} color={colors.textMuted} center>
              {t('noRequests')}
            </Txt>
          </Card>
          {confirmed.map((b) => (
            <ConfirmedRow key={b.id} title={b.title} subtitle={b.subtitle} amount={b.amount} code={b.code} booking={b} />
          ))}
        </Body>
      </Screen>
    );
  }

  const guestName = top.guestName ?? top.providerName;

  const accept = async () => {
    setAcceptError(null);
    setAccepting(true);
    try {
      await confirmBooking(top.id);
      if (state.providerLive) await syncProviderInbox().catch(() => {});
    } catch (err) {
      // A 409 here means the nights went to someone else while the request sat in the inbox —
      // worth saying plainly, because the host's next move is to tell the guest, not retry.
      setAcceptError(
        err instanceof ApiError && err.isConflict ? t('bookDatesGoneBody') : (err as Error).message
      );
    } finally {
      setAccepting(false);
    }
  };

  return (
    <Screen tone="green">
      <View style={styles.greenHeader}>
        <Slab color={colors.sage} letterSpacing={1}>
          {t('hostAppLabel')} · {state.provider?.businessName}
        </Slab>
        <Txt
          font="displayBlack"
          size={24}
          lineHeight={27}
          color={colors.cream}
          style={{ marginTop: 6 }}
        >
          {t('newBookingRequest')}
        </Txt>
      </View>

      {/* Push notification preview */}
      <View style={styles.push}>
        <Logo size={34} />
        <View style={{ flex: 1 }}>
          <Txt font="bodyBold" size={12.5} color={colors.cream}>
            {t('pushNow')}
          </Txt>
          <Txt size={12} color={colors.textOnDarkSoft} numberOfLines={2}>
            {guestName.split(' ')[0]} {t('wantsToBook')} {top.room ?? top.title}, {top.dates}
          </Txt>
        </View>
      </View>

      {/* Sheet */}
      <View style={styles.sheet}>
        <Body bottomPad={16} padded={false} contentContainerStyle={{ paddingHorizontal: 20 }}>
          <View style={{ marginBottom: 12 }}>{chips}</View>
          <View style={styles.guestRow}>
            <Monogram
              letter={(guestName.trim()[0] ?? 'G').toUpperCase()}
              size={46}
              corner={16}
              fontSize={16}
              background={colors.ink}
              color={colors.cream}
            />
            <View style={{ flex: 1 }}>
              <Txt font="bodyBold" size={15}>
                {guestName}
              </Txt>
              <Txt size={12} color={colors.textMuted}>
                {top.guestPhone ?? t('passMember')}
              </Txt>
            </View>
          </View>

          <Card style={styles.detailCard}>
            {/*
              `2` was interpolated here regardless of the booking — on the screen where a host
              commits their property, and where accepting takes the dates off the market
              unconditionally. `top.nights` was computed correctly in syncProviderInbox and
              never read.
            */}
            <DetailRow
              label={t('dates')}
              value={
                top.nights
                  ? `${top.dates ?? ''} · ${top.nights} ${top.nights === 1 ? t('night') : t('nights')}`
                  : (top.dates ?? '—')
              }
            />
            <DetailRow
              label={t('guests')}
              value={top.guests != null ? String(top.guests) : '—'}
            />
            <DetailRow label={t('room')} value={top.room ?? '—'} />
            {top.services?.length ? <DetailRow label="Asked for" value={top.services.join(', ')} /> : null}
            {top.routeName ? <DetailRow label="Route" value={top.routeName} /> : null}
            <View style={styles.detailDivider} />
            <View style={styles.detailRow}>
              <Txt size={12.5} color={colors.textMuted}>
                {t('youEarn')}
              </Txt>
              <Txt font="displayBlack" size={15} color={colors.green}>
                ₹{top.amount.toLocaleString('en-IN')} · {t('payAtStayShort')}
              </Txt>
            </View>
          </Card>

          {top.message ? (
            <Card style={styles.messageCard}>
              <Slab size={10}>MESSAGE</Slab>
              <Txt size={13} color={colors.textBody} style={{ marginTop: 4 }}>
                &ldquo;{top.message}&rdquo;
              </Txt>
            </Card>
          ) : null}

          <Txt size={11.5} lineHeight={17} color={colors.textFaint} style={{ marginTop: 10 }}>
            {t('confirmNote')}
          </Txt>
        </Body>

        <View style={[styles.sheetFooter, { paddingBottom: 16 + navClearance }]}>
          {/*
            Accepting moves the booking to `accepted` server-side and takes the dates off the
            market. It does NOT confirm it — payment still does that, on the guest's side — so
            the copy below the button says what the host is actually agreeing to.
          */}
          <PrimaryButton
            label={accepting ? t('acceptingRequest') : t('acceptRequest')}
            haptic="success"
            disabled={accepting}
            onPress={accept}
          />
          {acceptError ? (
            <Txt size={11.5} lineHeight={17} color={colors.danger} center style={{ marginTop: 8 }}>
              {acceptError}
            </Txt>
          ) : (
            <Txt size={11.5} lineHeight={17} color={colors.textFaint} center style={{ marginTop: 8 }}>
              {t('acceptedAwaitingPayment')}
            </Txt>
          )}
          <View style={styles.footerRow}>
            <SecondaryButton
              label={declining ? '…' : t('decline')}
              color={colors.danger}
              disabled={accepting || declining}
              style={{ flex: 1 }}
              onPress={() => {
                void (async () => {
                  setAcceptError(null);
                  setDeclining(true);
                  try {
                    await declineBooking(top.id);
                    if (state.providerLive) await syncProviderInbox();
                  } catch (err) {
                    setAcceptError((err as Error).message);
                  } finally {
                    setDeclining(false);
                  }
                })();
              }}
            />
          </View>
        </View>
      </View>
    </Screen>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Txt size={12.5} color={colors.textMuted}>
        {label}
      </Txt>
      <Txt font="bodyBold" size={12.5} style={{ flex: 1 }} numberOfLines={1}>
        {'  '}
        {value}
      </Txt>
    </View>
  );
}

function ConfirmedRow({
  title,
  subtitle,
  amount,
  code,
  booking,
}: {
  title: string;
  subtitle: string;
  amount: number;
  code?: string;
  booking?: Booking;
}) {
  const { t } = useI18n();
  const { state } = useStore();
  const provider = state.provider;
  // Board: the guide sends the tourist one long WhatsApp message with the whole trip.
  const guideMessage =
    booking && provider?.role === 'guide' && booking.guestPhone
      ? waLink(booking.guestPhone, guideTripMessage({
          guestName: booking.guestName,
          hostName: state.user?.name || provider.businessName,
          businessName: provider.businessName,
          date: booking.checkIn,
          endDate: booking.checkOut,
          guests: booking.guests,
          services: booking.services?.length ? booking.services.map((name) => ({ name })) : [{ name: booking.room || booking.title }],
          meetingPoint: provider.location,
          phone: provider.contactPhone,
          notes: booking.message,
        }))
      : null;
  return (
    <Card style={styles.confirmedCard}>
      <View style={styles.confirmedTop}>
        <Badge label={t('statusConfirmed')} />
        {code ? (
          <Txt mono size={10.5} color={colors.textFaint}>
            {code}
          </Txt>
        ) : null}
      </View>
      <Txt font="displayBold" size={15} style={{ marginTop: 8 }}>
        {title}
      </Txt>
      <Txt size={12} color={colors.textMuted} style={{ marginTop: 2 }}>
        {subtitle} · ₹{amount.toLocaleString('en-IN')}
      </Txt>
      {guideMessage ? (
        <Touch accessibilityRole="link" onPress={() => void Linking.openURL(guideMessage)} style={styles.waBtn} testID={`guide-message-${booking!.id}`}>
          <WhatsappLogo size={14} color="#FFFFFF" weight="fill" />
          <Txt font="bodyBold" size={12} color="#FFFFFF">Send trip details</Txt>
        </Touch>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: gutter, paddingTop: 12 },
  greenHeader: { paddingHorizontal: gutter, paddingTop: 14 },
  push: {
    marginHorizontal: 16,
    marginTop: 16,
    backgroundColor: colors.onDarkGlass,
    borderWidth: 1,
    borderColor: 'rgba(244,241,231,0.2)',
    borderRadius: radius.cardSm,
    paddingHorizontal: 15,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sheet: {
    flex: 1,
    marginHorizontal: 16,
    marginTop: 16,
    backgroundColor: colors.bg,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingTop: 20,
  },
  guestRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  detailCard: { marginTop: 14, paddingHorizontal: 16, paddingVertical: 14 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, gap: 8 },
  detailDivider: {
    marginTop: 10,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderTopColor: colors.border,
  },
  messageCard: { marginTop: 10, paddingHorizontal: 16, paddingVertical: 12 },
  sheetFooter: { paddingHorizontal: 20, paddingBottom: 16, paddingTop: 8, gap: 10 },
  footerRow: { flexDirection: 'row', gap: 10 },
  emptyCard: { paddingHorizontal: 16, paddingVertical: 24 },
  confirmedCard: { paddingHorizontal: 16, paddingVertical: 14 },
  waBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 10, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: '#25D366', minHeight: touch },
  confirmedTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
