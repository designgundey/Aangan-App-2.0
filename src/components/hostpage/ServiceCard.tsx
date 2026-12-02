import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { AgText, FONT, Icon, Press, useAg, useAgStyles, type Ag } from '@/ag';
import { useI18n } from '@/i18n';
import { fixMediaUrl } from '@/lib/mediaUrl';

import { SERVICE_TYPE, serviceIcon, serviceUnitKey } from './logic';

export type ServiceListing = {
  id: string; title: string; type: string; location?: string; price?: number; image?: string;
  description?: string; available?: boolean; live?: boolean; rating?: number; review_count?: number;
};

/**
 * One service on a host's page (the website's HostPage ServiceCard, .ag-hp-svc): the photo with
 * what it is, its name, place and rating, a short description, the price with its unit, whether it
 * is taking bookings, and the action (View and book; Edit in the host's own view).
 */
export function ServiceCard({ l, ownerView, onPress }: { l: ServiceListing; ownerView: boolean; onPress: () => void }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const price = Number(l.price) || 0;
  const unit = serviceUnitKey(l.type);
  const typeKey = SERVICE_TYPE[l.type];
  const paused = l.available === false;
  const reviews = l.review_count ?? 0;
  return (
    <Press accessibilityRole="link" accessibilityLabel={l.title} onPress={onPress} style={styles.card} testID={`host-page-listing-${l.id}`}>
      <View style={styles.pic}>
        {l.image ? <Image source={{ uri: fixMediaUrl(l.image) }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <Icon name={serviceIcon(l.type)} size={32} color={c.r} />}
        <View style={styles.type}>
          <Icon name={serviceIcon(l.type)} size={14} color={c.r} />
          <AgText variant="tag" color={c.inkStrong} style={{ fontFamily: FONT[600], letterSpacing: 0 }}>{typeKey ? t(typeKey) : l.type}</AgText>
        </View>
      </View>
      <View style={styles.body}>
        <AgText variant="lead" numberOfLines={1} style={styles.name}>{l.title}</AgText>
        {l.location || reviews > 0 ? (
          <View style={styles.meta}>
            {l.location ? (
              <View style={styles.metaItem}>
                <Icon name="pin" size={13} color={c.inkMuted} />
                <AgText variant="meta" style={{ flexShrink: 1 }}>{l.location}</AgText>
              </View>
            ) : null}
            {reviews > 0 ? (
              <View style={styles.metaItem}>
                <Icon name="star" size={13} color={c.star} />
                <AgText variant="meta">{Number(l.rating).toFixed(1)} ({reviews})</AgText>
              </View>
            ) : null}
          </View>
        ) : null}
        {l.description ? <AgText variant="small" color={c.ink7} numberOfLines={2} style={{ letterSpacing: 0 }}>{l.description}</AgText> : null}
        <View style={styles.foot}>
          <AgText variant="small">
            {price > 0 ? (
              <>
                {t('hpFrom')}{' '}
                <AgText variant="lead" style={{ fontFamily: FONT[600] }}>₹{price.toLocaleString('en-IN')}</AgText>
                {unit ? ` ${t(unit)}` : ''}
              </>
            ) : null}
          </AgText>
          {paused ? (
            <View style={styles.off}><AgText variant="tag" color={c.fail} style={{ letterSpacing: 0 }}>{t('hostNotTaking')}</AgText></View>
          ) : ownerView && l.live === false ? (
            <View style={styles.off}><AgText variant="tag" color={c.fail} style={{ letterSpacing: 0 }}>{t('hostLapsed')}</AgText></View>
          ) : null}
        </View>
        <View style={styles.cta}>
          <AgText variant="buttonSmall" color={c.onR}>{t(ownerView ? 'hostEdit' : 'hostViewAndBook')}</AgText>
          <Icon name="arrowne" size={14} color={c.onR} />
        </View>
      </View>
    </Press>
  );
}

const makeStyles = ({ c, shape }: Ag) => StyleSheet.create({
  card: { overflow: 'hidden', borderWidth: 1, borderColor: c.hairline, borderRadius: shape.card, backgroundColor: c.surface },
  pic: { aspectRatio: 16 / 10, backgroundColor: c.creme2, alignItems: 'center', justifyContent: 'center' },
  type: { position: 'absolute', left: 10, top: 10, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: c.surface, opacity: 0.96 },
  body: { gap: 6, paddingTop: 12, paddingHorizontal: 14, paddingBottom: 14 },
  name: { fontFamily: FONT[600], fontSize: 17, lineHeight: 22, letterSpacing: -0.17 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 4 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 24 },
  off: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, backgroundColor: c.failBg },
  cta: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2, paddingHorizontal: 14, paddingVertical: 8, minHeight: 36, borderRadius: 999, backgroundColor: c.r },
});
