import { useRouter } from 'expo-router';
import { ArrowSquareOut, Package, ShareNetwork, SlidersHorizontal, Star, WhatsappLogo } from 'phosphor-react-native';
import React, { useEffect, useState } from 'react';
import { Linking, Share, StyleSheet, View } from 'react-native';

import { useAg, useAgStyles, type Ag } from '@/ag';
import { isApiEnabled } from '@/api/client';
import { answerDelivery, hostDeliveries, type DeliveryRequestDTO, type ProviderStatsDTO } from '@/api/endpoints';
import { useI18n } from '@/i18n';
import { WEB_BASE } from '@/lib/legal';
import { waLink, waShare } from '@/lib/tripMessages';
import { radius, touch } from '@/theme';

import { Txt } from './Txt';
import { Touch } from './ui';

/**
 * The host dashboard's extra cards, the same as the website's
 * frontend/src/components/provider/dashboard/HostExtras.tsx.
 */

/** The host's public page (aanganerp.in/<type>/<name>): open it or share it. */
export function HostPageCard({ path, live }: { path?: string | null; live: boolean }) {
  const router = useRouter();
  const { t } = useI18n();
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  if (!path) return null;
  const url = `${WEB_BASE}${path}`;
  return (
    <View style={styles.card} testID="host-page-card">
      <Txt font="bodyBold" size={10.5} color={c.inkMuted}>{t('hostCardTitle').toUpperCase()}</Txt>
      <Txt font="bodyBold" size={14} style={{ marginTop: 2 }} numberOfLines={1}>{url.replace(/^https?:\/\//, '')}</Txt>
      {!live ? <Txt size={11.5} color={c.inkMuted} style={{ marginTop: 2 }}>{t('hostCardPrivate')}</Txt> : null}
      <View style={styles.row}>
        <Touch accessibilityRole="link" onPress={() => router.push(`/host${path}` as never)} style={styles.pill} testID="host-page-open">
          <ArrowSquareOut size={14} color={c.r} weight="bold" />
          <Txt font="bodyBold" size={12} color={c.r}>{t('siteOpenPage')}</Txt>
        </Touch>
        <Touch accessibilityRole="link" onPress={() => router.push('/provider/website' as never)} style={styles.pill} testID="host-page-customise-card">
          <SlidersHorizontal size={14} color={c.r} weight="bold" />
          <Txt font="bodyBold" size={12} color={c.r}>{t('siteCustomise')}</Txt>
        </Touch>
        <Touch accessibilityRole="button" onPress={() => void Share.share({ message: url })} style={styles.pill}>
          <ShareNetwork size={14} color={c.r} weight="bold" />
          <Txt font="bodyBold" size={12} color={c.r}>{t('hostShare')}</Txt>
        </Touch>
        <Touch accessibilityRole="link" onPress={() => void Linking.openURL(waShare(`See my page on aangan: ${url}`))} style={[styles.pill, styles.wa]}>
          {/* White on WhatsApp's own brand green. */}
          <WhatsappLogo size={14} color="#FFFFFF" weight="fill" />
          <Txt font="bodyBold" size={12} color="#FFFFFF">{t('hostShareWhatsapp')}</Txt>
        </Touch>
      </View>
    </View>
  );
}

/** Average stars and the latest three reviews. */
export function HostReviewsCard({ stats }: { stats: ProviderStatsDTO | null }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  if (!stats) return null;
  const reviews = stats.recent_reviews ?? [];
  return (
    <View style={styles.card} testID="host-reviews-card">
      <Txt font="bodyBold" size={10.5} color={c.inkMuted}>RATINGS AND REVIEWS</Txt>
      <View style={[styles.row, { marginTop: 4 }]}>
        <Stars value={stats.average_rating} />
        <Txt font="bodyBold" size={13}>
          {stats.review_count > 0 ? `${stats.average_rating.toFixed(1)} · ${stats.review_count} review${stats.review_count === 1 ? '' : 's'}` : 'No reviews yet'}
        </Txt>
      </View>
      {reviews.slice(0, 3).map((r, i) => (
        <View key={i} style={styles.review}>
          <View style={styles.row}>
            <Stars value={r.rating} size={11} />
            <Txt font="bodyBold" size={12}>{r.author}</Txt>
          </View>
          {r.comment ? <Txt size={12} color={c.ink7} style={{ marginTop: 2 }}>{r.comment}</Txt> : null}
          {r.listing_title ? <Txt size={10.5} color={c.inkMuted}>{r.listing_title}</Txt> : null}
        </View>
      ))}
    </View>
  );
}

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  const { c } = useAg();
  return (
    <View style={{ flexDirection: 'row', gap: 1 }} accessibilityLabel={`${value.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} color={n <= Math.round(value) ? c.star : c.outline} weight="fill" />
      ))}
    </View>
  );
}

const STATUS: Record<string, string> = {
  open: 'New request',
  accepted: 'Accepted',
  delivered: 'Delivered',
  declined: 'Declined',
  cancelled: 'Cancelled by guest',
};

/** Home delivery requests for a café, shop or homestay. */
export function DeliveryRequestsPanel() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  // Null until the first answer, so the empty line does not flash before the list.
  const [items, setItems] = useState<DeliveryRequestDTO[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const load = () => hostDeliveries().then(setItems).catch(() => setItems((prev) => prev ?? []));
  useEffect(() => {
    if (isApiEnabled()) void load();
  }, []);
  if (!items) return null;
  // Empty, the panel still says how requests arrive, as on the website.
  if (!items.length) {
    return (
      <View style={styles.card} testID="host-deliveries">
        <View style={styles.row}>
          <Package size={16} color={c.r} weight="bold" />
          <Txt font="bodyBold" size={14}>Home delivery requests</Txt>
        </View>
        <Txt size={12.5} lineHeight={18} color={c.inkMuted} style={{ marginTop: 6 }}>
          No requests yet. Guests can ask from your listing page while home delivery is on.
        </Txt>
      </View>
    );
  }

  const answer = async (id: string, status: 'accepted' | 'declined' | 'delivered') => {
    setBusy(id);
    try {
      await answerDelivery(id, status);
      await load();
    } catch {
      // The list reloads on the next visit.
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={styles.card} testID="host-deliveries">
      <View style={styles.row}>
        <Package size={16} color={c.r} weight="bold" />
        <Txt font="bodyBold" size={14}>Home delivery requests</Txt>
      </View>
      {items.map((r) => (
        <View key={r.id} style={styles.review}>
          <View style={styles.row}>
            <Txt font="bodyBold" size={12.5} style={{ flex: 1 }}>{r.customer?.name || 'Guest'}</Txt>
            <Txt font="bodyBold" size={11} color={c.inkMuted}>{STATUS[r.status] || r.status}</Txt>
          </View>
          <Txt size={12} color={c.ink7}>{r.items.map((i) => `${i.qty} × ${i.name}`).join(', ')}</Txt>
          <Txt size={11.5} color={c.inkMuted}>To: {r.address}</Txt>
          {r.note ? <Txt size={11.5} color={c.inkMuted}>Note: {r.note}</Txt> : null}
          <View style={[styles.row, { marginTop: 6, flexWrap: 'wrap' }]}>
            {r.status === 'open' ? (
              <>
                <SmallButton label="Accept" onPress={() => answer(r.id, 'accepted')} disabled={busy === r.id} primary />
                <SmallButton label="Decline" onPress={() => answer(r.id, 'declined')} disabled={busy === r.id} />
              </>
            ) : null}
            {r.status === 'accepted' ? (
              <>
                <SmallButton label="Mark delivered" onPress={() => answer(r.id, 'delivered')} disabled={busy === r.id} primary />
                <SmallButton label="Decline" onPress={() => answer(r.id, 'declined')} disabled={busy === r.id} />
              </>
            ) : null}
            {r.phone && (r.status === 'open' || r.status === 'accepted') ? (
              <>
                <SmallButton label="Call" onPress={() => void Linking.openURL(`tel:${r.phone}`)} />
                <SmallButton label="WhatsApp" onPress={() => void Linking.openURL(waLink(r.phone, `Namaste! About your delivery request on aangan.`))} />
              </>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}

function SmallButton({ label, onPress, disabled, primary }: { label: string; onPress: () => void; disabled?: boolean; primary?: boolean }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  return (
    <Touch accessibilityRole="button" accessibilityLabel={label} onPress={disabled ? undefined : onPress}
      style={[styles.pill, primary && { backgroundColor: c.r, borderColor: c.r }, disabled && { opacity: 0.5 }]}>
      <Txt font="bodyBold" size={12} color={primary ? c.onR : c.r}>{label}</Txt>
    </Touch>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  card: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.hairline, borderRadius: radius.cardXs, padding: 15 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: c.hairline, marginTop: 10, minHeight: touch },
  wa: { backgroundColor: '#25D366', borderColor: '#25D366' }, // WhatsApp's brand green
  review: { borderTopWidth: 1, borderTopColor: c.hairline, marginTop: 10, paddingTop: 10 },
});
