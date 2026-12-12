import { useRouter } from 'expo-router';
import { Check } from 'phosphor-react-native/src/icons/Check';
import { House } from 'phosphor-react-native/src/icons/House';
import { Package } from 'phosphor-react-native/src/icons/Package';
import { ShareNetwork } from 'phosphor-react-native/src/icons/ShareNetwork';
import React, { useEffect, useState } from 'react';
import { Linking, StyleSheet, TextInput, View } from 'react-native';

import { useAg, useAgStyles, type Ag } from '@/ag';
import { askToSwitch } from '@/ag/switchPrompt';
import { isApiEnabled } from '@/api/client';
import { cancelDelivery, myDeliveries, myInviteCode, requestDelivery, type DeliveryRequestDTO } from '@/api/endpoints';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { tripStoryMessage, waShare } from '@/lib/tripMessages';
import { radius, touch } from '@/theme';

import { Sheet } from './Sheet';
import { Slab, Txt } from './Txt';
import { PrimaryButton, SecondaryButton, Touch } from './ui';

/**
 * Board, after a trip: "Reviews + Suggestion for aangan -> Share your trip story (WhatsApp +
 * asking others to join the app through a link)", and the café / shop home delivery request.
 * The same steps as the website's frontend/src/components/AfterTrip.tsx.
 */
let inviteCache: string | null = null;

export function ShareStoryButton({ place, rating, story }: { place: string; rating?: number; story?: string }) {
  const styles = useAgStyles(makeStyles);
  const { t } = useI18n();
  const [code, setCode] = useState<string | null>(inviteCache);
  useEffect(() => {
    if (inviteCache || !isApiEnabled()) return;
    void myInviteCode().then((c) => {
      inviteCache = c;
      setCode(c);
    });
  }, []);
  return (
    <Touch accessibilityRole="link" onPress={() => void Linking.openURL(waShare(tripStoryMessage({ place, rating, story, inviteCode: code })))}
      // WhatsApp's own brand green with white on it (a third-party colour, the same in both modes).
      style={[styles.pill, { backgroundColor: '#25D366', borderColor: '#25D366' }]} testID="share-trip-story">
      <ShareNetwork size={13} color="#FFFFFF" weight="bold" />
      <Txt font="bodyBold" size={12} color="#FFFFFF">{t('afterTripShare')}</Txt>
    </Touch>
  );
}

type MenuItem = { name: string; price?: number };

/** A café, shop or homestay that delivers: pick quantities, give an address, send. */
export function DeliveryRequestSheet({ listingId, place, items, phone, visible, onClose }: {
  listingId: string;
  place: string;
  items: MenuItem[];
  phone?: string;
  visible: boolean;
  onClose: () => void;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const [qty, setQty] = useState<Record<string, number>>({});
  const [address, setAddress] = useState('');
  const [contact, setContact] = useState(phone ?? '');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const chosen = items.filter((i) => (qty[i.name] ?? 0) > 0).map((i) => ({ name: i.name, qty: qty[i.name], price: i.price }));
  const free = items.length === 0;
  const canSend = address.trim().length >= 8 && (chosen.length > 0 || (free && note.trim().length > 2));

  const send = async () => {
    if (!canSend || busy) return;
    setBusy(true);
    setError(null);
    try {
      await requestDelivery({
        listing_id: listingId,
        items: chosen.length ? chosen : [{ name: note.trim().slice(0, 80), qty: 1 }],
        address: address.trim(),
        phone: contact.trim() || undefined,
        note: note.trim() || undefined,
      });
      setDone(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    setDone(false);
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={close} title={t('deliveryTitle')}
      footer={done ? <PrimaryButton label="Done" onPress={close} /> : (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <SecondaryButton label={t('cancel')} onPress={close} style={{ flex: 1 }} />
          <PrimaryButton label={busy ? '…' : 'Send request'} disabled={!canSend || busy} onPress={() => void send()} style={{ flex: 1.3 }} />
        </View>
      )}>
      {done ? (
        <View style={{ alignItems: 'center', paddingVertical: 18 }} testID="delivery-done">
          <View style={styles.tick}><Check size={22} color={c.r} weight="bold" /></View>
          <Txt font="bodyBold" size={15} style={{ marginTop: 10 }}>Request sent to {place}</Txt>
          <Txt size={12.5} color={c.inkMuted} center style={{ marginTop: 4 }}>They will accept it or call you. You can follow it under My trips.</Txt>
        </View>
      ) : (
        <View style={{ paddingTop: 4 }} testID="delivery-sheet">
          <Txt font="bodyBold" size={14}>{place}</Txt>
          {items.map((i) => (
            <View key={i.name} style={styles.itemRow}>
              <View style={{ flex: 1 }}>
                <Txt size={13}>{i.name}</Txt>
                {i.price ? <Txt size={11.5} color={c.inkMuted}>₹{i.price.toLocaleString('en-IN')}</Txt> : null}
              </View>
              <Touch accessibilityRole="button" accessibilityLabel={`Less ${i.name}`} onPress={() => setQty((q) => ({ ...q, [i.name]: Math.max(0, (q[i.name] ?? 0) - 1) }))} style={styles.step}>
                <Txt font="bodyBold" size={16}>−</Txt>
              </Touch>
              <Txt font="bodyBold" size={14} style={{ width: 22, textAlign: 'center' }}>{qty[i.name] ?? 0}</Txt>
              <Touch accessibilityRole="button" accessibilityLabel={`More ${i.name}`} onPress={() => setQty((q) => ({ ...q, [i.name]: Math.min(20, (q[i.name] ?? 0) + 1) }))} style={styles.step}>
                <Txt font="bodyBold" size={16}>+</Txt>
              </Touch>
            </View>
          ))}
          <Slab size={10} style={{ marginTop: 14 }}>Deliver to</Slab>
          <TextInput value={address} onChangeText={setAddress} placeholder="House, road, landmark" placeholderTextColor={c.inkFaint} multiline style={styles.input} testID="delivery-address" />
          <Slab size={10} style={{ marginTop: 12 }}>Phone</Slab>
          <TextInput value={contact} onChangeText={setContact} keyboardType="phone-pad" placeholderTextColor={c.inkFaint} style={styles.input} />
          <Slab size={10} style={{ marginTop: 12 }}>{free ? 'What do you need?' : 'Note (optional)'}</Slab>
          <TextInput value={note} onChangeText={setNote} multiline placeholderTextColor={c.inkFaint} style={styles.input} />
          {error ? <Txt size={12} color={c.fail} style={{ marginTop: 8 }}>{error}</Txt> : null}
        </View>
      )}
    </Sheet>
  );
}

/** Under a listing: "See the host's page" and, for places that deliver, a home delivery request. */
export function ListingHostLinks({ listingId, place, type, hostPagePath, extras }: {
  listingId: string;
  place: string;
  type?: string;
  hostPagePath?: string | null;
  extras?: Record<string, unknown>;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const router = useRouter();
  const { t } = useI18n();
  const { state, usingApi } = useStore();
  const [open, setOpen] = useState(false);
  const delivers = extras?.home_delivery === true && (type === 'cafe' || type === 'shop');
  if (!hostPagePath && !delivers) return null;
  const menu = (type === 'cafe' ? extras?.menu : type === 'shop' ? extras?.goods : extras?.meals) as unknown;
  const items: MenuItem[] = Array.isArray(menu)
    ? menu.map((m: any) => ({ name: String(m?.name ?? m?.item ?? '').trim(), price: Number(m?.price) || undefined })).filter((m) => m.name).slice(0, 30)
    : [];
  const ask = () => {
    if (usingApi && !state.signedIn) {
      router.push(`/(onboarding)/login?next=${encodeURIComponent(`/listing/${listingId}`)}` as never);
      return;
    }
    // Business mode (a host's own site page opens there too): ask to switch before the form, not
    // after, as the website's DeliveryRequestButton.
    if (state.mode === 'provider' && askToSwitch('book')) return;
    setOpen(true);
  };
  return (
    <View style={styles.linksRow} testID="listing-host-links">
      {hostPagePath ? (
        <Touch accessibilityRole="link" onPress={() => router.push(`/host${hostPagePath}` as never)} style={styles.pill} testID="listing-host-page">
          <House size={13} color={c.r} weight="bold" />
          <Txt font="bodyBold" size={12} color={c.r}>See the host's page</Txt>
        </Touch>
      ) : null}
      {delivers ? (
        <Touch accessibilityRole="button" onPress={ask} style={[styles.pill, { backgroundColor: c.r, borderColor: c.r }]} testID="delivery-ask">
          <Package size={13} color={c.onR} weight="bold" />
          <Txt font="bodyBold" size={12} color={c.onR}>{t('deliveryAsk')}</Txt>
        </Touch>
      ) : null}
      {delivers ? (
        <DeliveryRequestSheet listingId={listingId} place={place} items={items} phone={state.user.phone} visible={open} onClose={() => setOpen(false)} />
      ) : null}
    </View>
  );
}

const TONE: Record<string, string> = { open: 'Waiting for the place', accepted: 'Accepted', delivered: 'Delivered', declined: 'Declined', cancelled: 'Cancelled' };

/** The traveller's home delivery requests and how each one stands. */
export function MyDeliveries() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const [items, setItems] = useState<DeliveryRequestDTO[]>([]);
  const load = () => myDeliveries().then(setItems).catch(() => {});
  useEffect(() => {
    if (isApiEnabled()) void load();
  }, []);
  if (!items.length) return null;
  return (
    <View style={styles.card} testID="my-deliveries">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Package size={17} color={c.r} weight="bold" />
        <Txt font="bodyBold" size={15}>{t('deliveryMine')}</Txt>
      </View>
      {items.map((r) => (
        <View key={r.id} style={styles.entry}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Txt font="bodyBold" size={13} style={{ flex: 1 }}>{r.listing_title}</Txt>
            <Txt font="bodyBold" size={11} color={c.inkMuted}>{TONE[r.status] || r.status}</Txt>
          </View>
          <Txt size={12.5} color={c.ink7}>{r.items.map((i) => `${i.qty} × ${i.name}`).join(', ')}</Txt>
          <Txt size={11.5} color={c.inkMuted}>To: {r.address}</Txt>
          {r.host_note ? <Txt size={11.5}>From the place: “{r.host_note}”</Txt> : null}
          {r.status === 'open' ? (
            <Touch accessibilityRole="button" onPress={() => void cancelDelivery(r.id).then(load).catch(() => {})} style={{ marginTop: 6 }}>
              <Txt font="bodyBold" size={12} color={c.fail}>Cancel request</Txt>
            </Touch>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  linksRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: c.hairline, alignSelf: 'flex-start', minHeight: touch },
  tick: { width: 46, height: 46, borderRadius: 23, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.hairline },
  step: { width: touch, height: touch, borderRadius: touch / 2, borderWidth: 1, borderColor: c.hairline, alignItems: 'center', justifyContent: 'center' },
  input: { fontFamily: 'NotoSans_500Medium', fontSize: 14, color: c.inkStrong, marginTop: 6, minHeight: 44, textAlignVertical: 'top', borderWidth: 1, borderColor: c.hairline, backgroundColor: c.page, borderRadius: radius.tile, paddingHorizontal: 13, paddingVertical: 10 },
  card: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.hairline, borderRadius: radius.cardXs, padding: 15, marginTop: 14 },
  entry: { borderTopWidth: 1, borderTopColor: c.hairline, marginTop: 10, paddingTop: 10 },
});
