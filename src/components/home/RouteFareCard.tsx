import { router } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AgSheet, AgText, Box, Button, Icon, MenuIcon, Option, Press, Status, useAg, type IconName } from '@/ag';
import { useRouteEstimate } from '@/data/useRouteEstimate';
import { useI18n } from '@/i18n';


/**
 * The site's Himalayan Route & Driver Fare Guide
 * (frontend/src/components/RouteEstimator.tsx).
 *
 * The site keeps a hardcoded table of every hub pair and shows it instantly
 * while `GET /routes/estimate` loads. This does not copy that table. The app
 * already reads these fares from the backend through `useRouteEstimate`, and
 * the reason is in that hook: fares used to be literals in the rides screen, so
 * the app and the site could quote different numbers for the same journey the
 * moment either changed. Duplicating the table here would reintroduce exactly
 * that. The backend owns the numbers; this renders whatever it says.
 */

/** The hubs the site offers, in its order. */
const HUBS = [
  'Bagdogra Airport (IXB)',
  'NJP Railway Station',
  'Siliguri Junction (Tenzing Norgay Stand)',
  'Darjeeling Town (Chowk Bazaar / Clubside)',
  'Ghum Junction & Monastery',
  'Kalimpong Motor Stand',
  'Kurseong Motor Stand',
  'Mirik Lake & Simana Border',
];

export function RouteFareCard() {
  const { t } = useI18n();
  const [from, setFrom] = useState(HUBS[0]);
  const [to, setTo] = useState(HUBS[3]);
  const [vehicle, setVehicle] = useState<'hatchback' | 'suv'>('hatchback');
  const [picking, setPicking] = useState<'from' | 'to' | null>(null);

  const { c } = useAg();
  const { estimate } = useRouteEstimate(from, to);
  const fare = estimate
    ? vehicle === 'suv'
      ? estimate.suvFare
      : estimate.hatchbackFare
    : 0;

  const pick = (hub: string) => {
    if (picking === 'from') setFrom(hub);
    else if (picking === 'to') setTo(hub);
    setPicking(null);
  };

  return (
    <Box testID="route-fare-card">
      <View style={styles.head}>
        <MenuIcon icon="car" />
        <View style={{ flex: 1 }}>
          <AgText variant="eyebrow">{t('estimatorTag')}</AgText>
          <AgText variant="boxTitle" accessibilityRole="header" style={{ fontSize: 18, lineHeight: 24 }}>{t('estimatorTitle')}</AgText>
        </View>
      </View>

      {estimate?.driverCount ? (
        <Status tone="info">{t('estimatorDrivers', { count: estimate.driverCount })}</Status>
      ) : null}

      <Field label={t('estimatorFrom')} value={from} icon="pin" onPress={() => setPicking('from')} />
      <Field label={t('estimatorTo')} value={to} icon="flag" onPress={() => setPicking('to')} />

      {/* Distance and time side by side, the fare band across the width below (the site's 2×2 at phone size). */}
      <View style={styles.metrics}>
        <Metric label={t('estimatorDistance')}>
          <AgText variant="price">
            {estimate?.distanceKm ?? '—'} <AgText variant="hint">km</AgText>
          </AgText>
        </Metric>
        <Metric label={t('estimatorTime')}>
          <AgText variant="price">
            {estimate?.durationHours ?? '—'} <AgText variant="hint">hrs</AgText>
          </AgText>
        </Metric>
      </View>

      <View style={[styles.band, { backgroundColor: c.rTint, borderColor: c.blush2 }]}>
        <View style={styles.bandHead}>
          <AgText variant="eyebrow">{t('estimatorFareRange')}</AgText>
          {estimate?.terrainDifficulty ? <AgText variant="hint">{estimate.terrainDifficulty}</AgText> : null}
        </View>
        <AgText variant="price" style={{ marginTop: 4 }}>
          {estimate ? `₹${estimate.minFare.toLocaleString('en-IN')} – ₹${estimate.maxFare.toLocaleString('en-IN')}` : '—'}
        </AgText>
      </View>

      <View style={{ gap: 8 }}>
        <Option title={t('estimatorHatchback')} sub={estimate?.hatchbackFare ? t('estimatorRef', { fare: estimate.hatchbackFare.toLocaleString('en-IN') }) : undefined}
          on={vehicle === 'hatchback'} onPress={() => setVehicle('hatchback')} />
        <Option title={t('estimatorSuv')} sub={estimate?.suvFare ? t('estimatorRef', { fare: estimate.suvFare.toLocaleString('en-IN') }) : undefined}
          on={vehicle === 'suv'} onPress={() => setVehicle('suv')} />
      </View>

      {estimate?.routeNote ? <AgText variant="small">{estimate.routeNote}</AgText> : null}

      {/* The site is explicit that this is a referral, not a dispatch. */}
      <View style={[styles.notice, { backgroundColor: c.surface, borderColor: c.hairline }]}>
        <AgText variant="small">
          <AgText variant="small" color={c.inkStrong} style={{ fontFamily: 'NotoSans_600SemiBold' }}>{t('estimatorDirectTitle')}</AgText>{' '}
          {t('estimatorDirectBody')}
        </AgText>
      </View>

      <Button
        variant="primary"
        go
        block
        label={fare > 0 ? t('estimatorCtaFare', { fare: fare.toLocaleString('en-IN') }) : t('estimatorCta')}
        onPress={() =>
          router.push(
            `/category/driver?from=${encodeURIComponent(from.split(' ')[0])}&to=${encodeURIComponent(to.split(' ')[0])}&cab=${vehicle}` as never,
          )
        }
      />

      <AgSheet visible={picking !== null} onClose={() => setPicking(null)} title={picking === 'to' ? t('estimatorTo') : t('estimatorFrom')}>
        <View style={{ gap: 8 }}>
          {HUBS.map((hub) => (
            <Option key={hub} title={hub} on={hub === (picking === 'to' ? to : from)} onPress={() => pick(hub)} />
          ))}
        </View>
      </AgSheet>
    </Box>
  );
}

/** A place picker as the website's field: label, then a 56 pill with the accent icon. */
function Field({ label, value, icon, onPress }: { label: string; value: string; icon: IconName; onPress: () => void }) {
  const { c } = useAg();
  return (
    <View style={{ gap: 6 }}>
      <AgText variant="label">{label}</AgText>
      <Press accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} onPress={onPress}
        style={[styles.field, { borderColor: c.outline, backgroundColor: c.surface }]}>
        <Icon name={icon} size={18} color={c.r} />
        <AgText variant="input" numberOfLines={1} style={{ flex: 1 }}>{value}</AgText>
        <Icon name="down" size={18} color={c.inkStrong} />
      </Press>
    </View>
  );
}

function Metric({ label, children }: { label: string; children: React.ReactNode }) {
  const { c } = useAg();
  return (
    <View style={[styles.metric, { backgroundColor: c.surface, borderColor: c.hairline }]}>
      <AgText variant="eyebrow" color={c.inkMuted}>{label}</AgText>
      <View style={{ marginTop: 4 }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  field: { height: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, borderRadius: 999, borderWidth: 1 },
  metrics: { flexDirection: 'row', gap: 8 },
  metric: { flex: 1, padding: 12, borderRadius: 18, borderWidth: 1 },
  band: { padding: 12, borderRadius: 18, borderWidth: 1 },
  bandHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  notice: { padding: 12, borderRadius: 18, borderWidth: 1 },
});
