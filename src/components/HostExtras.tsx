import { useRouter } from 'expo-router';
import { Check } from 'phosphor-react-native/src/icons/Check';
import { Copy } from 'phosphor-react-native/src/icons/Copy';
import { Package } from 'phosphor-react-native/src/icons/Package';
import { Phone } from 'phosphor-react-native/src/icons/Phone';
import { ShareNetwork } from 'phosphor-react-native/src/icons/ShareNetwork';
import { Star } from 'phosphor-react-native/src/icons/Star';
import { WhatsappLogo } from 'phosphor-react-native/src/icons/WhatsappLogo';
import { X } from 'phosphor-react-native/src/icons/X';
import * as Clipboard from 'expo-clipboard';
import React, { useCallback, useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { AgSheet, AgText, Box, Button, MenuIcon, Status, TextField, useAg, useAgStyles, type Ag } from '@/ag';
import { ApiError, isApiEnabled } from '@/api/client';
import { answerDelivery, hostDeliveries, type DeliveryRequestDTO, type ProviderStatsDTO } from '@/api/endpoints';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n';
import { WEB_BASE } from '@/lib/legal';
import { waLink, waShare } from '@/lib/tripMessages';

import { useToast } from './Toast';

/**
 * The host dashboard's extra cards, exactly as the website's
 * frontend/src/components/provider/dashboard/HostExtras.tsx: the public page card, ratings and
 * reviews, and the home delivery requests.
 */

/** Five small stars, filled up to `value`. */
export function Stars({ value, size = 15 }: { value: number; size?: number }) {
  const { c } = useAg();
  return (
    <View style={{ flexDirection: 'row', gap: 2 }} accessible accessibilityLabel={`${value.toFixed(1)} / 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} weight={n <= Math.round(value) ? 'fill' : 'regular'} color={n <= Math.round(value) ? c.star : c.inkFaint} />
      ))}
    </View>
  );
}

/**
 * The host's public page (aanganerp.in/<type>/<name>): open it, customise it, copy the link, and
 * share it on WhatsApp once travellers can see it. `planActive` tells the two private reasons apart
 * (awaiting approval, or no active plan); without it the page reads as waiting for the plan.
 */
export function HostPageCard({ path, live, planActive, name }: { path?: string | null; live: boolean; planActive?: boolean; name?: string }) {
  const router = useRouter();
  const { t } = useI18n();
  const toast = useToast();
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  if (!path) return null;
  const url = `${WEB_BASE}${path}`;
  const copy = () => {
    Clipboard.setStringAsync(url).then(() => toast.success(t('hpLinkCopied'))).catch(() => {});
  };
  return (
    <Box testID="host-page-card">
      <View style={styles.head}>
        <MenuIcon icon="globe" />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AgText variant="section" accessibilityRole="header">{t('hxPageTitle')}</AgText>
          <AgText variant="small" numberOfLines={1}>{url.replace(/^https?:\/\//, '')}</AgText>
        </View>
      </View>
      {!live ? <Status>{t(planActive ? 'hxPrivateApproved' : 'hxPrivateActive')}</Status> : null}
      <View style={styles.row}>
        <Button size="sm" go label={t('hxOpenMyPage')} onPress={() => router.push(`/host${path}` as never)} testID="host-page-open" />
        <Button size="sm" variant="tonal" icon="filter" label={t('siteCustomise')} onPress={() => router.push('/provider/website' as never)} testID="host-page-customise-card" />
        <Button size="sm" icon={<Copy size={18} color={c.r} />} label={t('hpCopyLink')} onPress={copy} testID="host-page-copy-card" />
        {live ? (
          <Button size="sm" icon={<ShareNetwork size={18} color={c.r} />} label={t('hostShareWhatsapp')}
            onPress={() => void Linking.openURL(waShare(t('hxShareMessage', { name: name ?? '', url }))).catch(() => {})} testID="host-page-share-card" />
        ) : null}
      </View>
    </Box>
  );
}

/** Board: "Ratings and Reviews" on every host dashboard. */
export function HostReviewsCard({ stats }: { stats: ProviderStatsDTO | null }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  if (!stats) return null;
  const avg = stats.average_rating || 0;
  const recent = stats.recent_reviews ?? [];
  return (
    <Box testID="host-reviews-card">
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <AgText variant="section" accessibilityRole="header">{t('hxRatingsTitle')}</AgText>
        <View style={[styles.row, { gap: 6 }]}>
          <Stars value={avg} />
          <AgText variant="label">{avg ? avg.toFixed(1) : '–'}</AgText>
          <AgText variant="small" style={{ letterSpacing: 0 }}>({stats.review_count || 0})</AgText>
        </View>
      </View>
      {recent.length ? (
        <View style={{ gap: 10 }}>
          {recent.slice(0, 3).map((r, i) => (
            <View key={i} style={styles.item}>
              <View style={[styles.row, { gap: 6 }]}>
                <Stars value={r.rating} size={12} />
                <AgText variant="hint" color={c.inkStrong} style={{ fontFamily: 'NotoSans_500Medium' }}>{r.author}</AgText>
                {r.listing_title ? <AgText variant="hint">· {r.listing_title}</AgText> : null}
              </View>
              {r.comment ? <AgText variant="small" color={c.ink7} style={{ marginTop: 4, letterSpacing: 0 }}>{r.comment}</AgText> : null}
            </View>
          ))}
        </View>
      ) : (
        <AgText variant="small">{t('hxNoReviews')}</AgText>
      )}
    </Box>
  );
}

const STATUS_KEY: Record<string, StringKey> = {
  open: 'hxStatusOpen', accepted: 'hxStatusAccepted', declined: 'hxStatusDeclined', delivered: 'hxStatusDelivered', cancelled: 'hxStatusCancelled',
};
const STATUS_TONE: Record<string, 'ok' | 'no' | 'info' | 'pending'> = { delivered: 'ok', declined: 'no', accepted: 'info' };

/** "2 Dec, 04:30 pm", as the website's request line (en-IN). */
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Board, Restaurant / Cafe: "Asking for home delivery". The host answers each request. */
export function DeliveryRequestsPanel() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const toast = useToast();
  // Null until the first answer, so the empty line does not flash before the list.
  const [items, setItems] = useState<DeliveryRequestDTO[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // Accepting asks for an optional note for the guest first (the website's prompt).
  const [accepting, setAccepting] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const load = useCallback(() => hostDeliveries().then(setItems).catch(() => setItems((prev) => prev ?? [])), []);
  useEffect(() => {
    if (isApiEnabled()) void load();
  }, [load]);
  if (!items) return null;

  const answer = async (id: string, status: 'accepted' | 'declined' | 'delivered', hostNote?: string) => {
    setBusy(id);
    try {
      await answerDelivery(id, status, hostNote);
      await load();
    } catch (err) {
      toast.error(err instanceof ApiError && err.message ? err.message : t('hxUpdateFailed'));
    } finally {
      setBusy(null);
    }
  };
  const open = items.filter((r) => r.status === 'open' || r.status === 'accepted');
  const shown = open.length ? open : items.slice(0, 5);

  return (
    <Box testID="host-deliveries">
      <View style={styles.head}>
        <MenuIcon icon={<Package size={20} color={c.r} />} />
        <AgText variant="section" accessibilityRole="header">{t('hxDeliveryTitle')}</AgText>
      </View>
      {items.length === 0 ? (
        <AgText variant="small">{t('hxNoRequests')}</AgText>
      ) : (
        <View style={{ gap: 10 }}>
          {shown.map((r) => (
            <View key={r.id} style={[styles.item, { gap: 8 }]} testID={`delivery-${r.id}`}>
              <View style={[styles.row, { justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'nowrap' }]}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <AgText variant="label">{r.customer?.name || t('hxGuest')}</AgText>
                  <AgText variant="small">{r.listing_title} · {when(r.created_at)}</AgText>
                </View>
                <Status tone={STATUS_TONE[r.status] ?? 'pending'}>{STATUS_KEY[r.status] ? t(STATUS_KEY[r.status]) : r.status}</Status>
              </View>
              <AgText variant="small" color={c.inkStrong} style={{ letterSpacing: 0 }}>{r.items.map((i) => `${i.qty} × ${i.name}`).join(', ')}</AgText>
              <AgText variant="small">{t('hxDeliverTo', { address: r.address })}{r.note ? ` · “${r.note}”` : ''}</AgText>
              <View style={styles.row}>
                <Button size="sm" icon={<Phone size={18} color={c.r} />} label={t('hxCall')} onPress={() => void Linking.openURL(`tel:${r.phone}`).catch(() => {})} />
                <Button size="sm" icon={<WhatsappLogo size={18} color={c.r} />} label={t('hxWhatsapp')}
                  onPress={() => void Linking.openURL(waLink(r.phone, t('hxWaOrder', { name: r.customer?.name || '', listing: r.listing_title ?? '' }))).catch(() => {})} />
                {r.status === 'open' ? (
                  <>
                    <Button variant="primary" size="sm" icon={<Check size={18} color={c.onR} />} label={t('hxAccept')} disabled={busy !== null}
                      onPress={() => { setNote(''); setAccepting(r.id); }} testID={`delivery-accept-${r.id}`} />
                    <Button variant="stop" size="sm" icon={<X size={18} color={c.fail} />} label={t('hxDecline')} disabled={busy !== null}
                      onPress={() => void answer(r.id, 'declined')} />
                  </>
                ) : null}
                {r.status === 'accepted' ? (
                  <Button size="sm" icon={<Check size={18} color={c.r} />} label={t('hxDelivered')} disabled={busy !== null}
                    onPress={() => void answer(r.id, 'delivered')} testID={`delivery-done-${r.id}`} />
                ) : null}
              </View>
            </View>
          ))}
        </View>
      )}
      <AgSheet visible={accepting !== null} onClose={() => setAccepting(null)} title={t('hxAccept')} testID="delivery-accept-sheet"
        footer={(
          <Button variant="primary" block center label={t('hxAccept')} disabled={busy !== null} testID="delivery-accept-send"
            onPress={() => {
              const id = accepting;
              setAccepting(null);
              if (id) void answer(id, 'accepted', note.trim() || undefined);
            }} />
        )}>
        <TextField label={t('hxAcceptNote')} value={note} onChangeText={setNote} maxLength={200} testID="delivery-accept-note" />
      </AgSheet>
    </Box>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  item: { borderRadius: 16, borderWidth: 1, borderColor: c.warmline, backgroundColor: c.surface, padding: 12 },
});
