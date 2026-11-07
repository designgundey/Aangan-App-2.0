import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import {
  ArrowRight,
  Car,
  Clock,
  Lightning,
  MapPin,
  Mountains,
  NavigationArrow,
  ShieldCheck,
} from 'phosphor-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useRouteEstimate } from '@/data/useRouteEstimate';
import { useI18n } from '@/i18n';
import { button as buttonSize, colors, radius, touch } from '@/theme';

import { Sheet } from '../Sheet';
import { Txt } from '../Txt';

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
    <LinearGradient colors={['#14201A', '#1F332A']} style={styles.card}>
      <View style={styles.head}>
        <View style={styles.badge}>
          <Car size={20} color="#FFFFFF" />
        </View>
        <View style={{ flex: 1 }}>
          <Txt font="displayBlack" size={10} color={colors.flag} style={styles.kicker}>
            {t('estimatorTag')}
          </Txt>
          <Txt font="displayBlack" size={20} lineHeight={24} color="#FFFFFF">
            {t('estimatorTitle')}
          </Txt>
        </View>
      </View>

      {estimate?.driverCount ? (
        <View style={styles.drivers}>
          <Lightning size={14} color={colors.gold} weight="fill" />
          <Txt font="displayBlack" size={12} color={colors.gold}>
            {t('estimatorDrivers', { count: estimate.driverCount })}
          </Txt>
        </View>
      ) : null}

      <Field
        label={t('estimatorFrom')}
        value={from}
        icon={<MapPin size={16} color={colors.pineLight} />}
        onPress={() => setPicking('from')}
      />
      <Field
        label={t('estimatorTo')}
        value={to}
        icon={<NavigationArrow size={16} color={colors.flag} />}
        onPress={() => setPicking('to')}
      />

      {/* Distance and time side by side, the fare band across the width below —
          the site's 2×2 at phone size. */}
      <View style={styles.metrics}>
        <Metric label={t('estimatorDistance')}>
          <Txt font="displayBlack" size={20} color="#FFFFFF">
            {estimate?.distanceKm ?? '—'}{' '}
            <Txt size={12} color="rgba(255,255,255,0.6)">
              km
            </Txt>
          </Txt>
        </Metric>
        <Metric label={t('estimatorTime')}>
          <View style={styles.inline}>
            <Clock size={16} color={colors.gold} />
            <Txt font="displayBlack" size={20} color="#FFFFFF">
              {estimate?.durationHours ?? '—'}{' '}
              <Txt size={12} color="rgba(255,255,255,0.6)">
                hrs
              </Txt>
            </Txt>
          </View>
        </Metric>
      </View>

      <View style={styles.band}>
        <View style={styles.bandHead}>
          <View style={styles.inline}>
            <ShieldCheck size={13} color={colors.gold} />
            <Txt font="displayBlack" size={10} color={colors.gold} style={styles.kicker}>
              {t('estimatorFareRange')}
            </Txt>
          </View>
          {estimate?.terrainDifficulty ? (
            <View style={styles.inline}>
              <Mountains size={11} color="rgba(255,255,255,0.6)" />
              <Txt font="bodySemi" size={10} color="rgba(255,255,255,0.6)">
                {estimate.terrainDifficulty}
              </Txt>
            </View>
          ) : null}
        </View>
        <Txt font="displayBlack" size={20} color="#FFFFFF" style={{ marginTop: 4 }}>
          {estimate
            ? `₹${estimate.minFare.toLocaleString('en-IN')} – ₹${estimate.maxFare.toLocaleString('en-IN')}`
            : '—'}
        </Txt>
      </View>

      <Vehicle
        label={t('estimatorHatchback')}
        fare={estimate?.hatchbackFare}
        on={vehicle === 'hatchback'}
        tone="white"
        onPress={() => setVehicle('hatchback')}
      />
      <Vehicle
        label={t('estimatorSuv')}
        fare={estimate?.suvFare}
        on={vehicle === 'suv'}
        tone="gold"
        onPress={() => setVehicle('suv')}
      />

      {estimate?.routeNote ? (
        <View style={[styles.inline, { marginTop: 12 }]}>
          <View style={styles.dot} />
          <Txt size={12} color="rgba(255,255,255,0.7)" style={{ flex: 1 }}>
            {estimate.routeNote}
          </Txt>
        </View>
      ) : null}

      {/* The site is explicit that this is a referral, not a dispatch. */}
      <View style={styles.notice}>
        <Txt size={12} lineHeight={18} color="rgba(255,255,255,0.8)">
          <Txt font="displayBlack" size={12} color="#FFFFFF">
            {t('estimatorDirectTitle')}
          </Txt>{' '}
          {t('estimatorDirectBody')}
        </Txt>
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() =>
          router.push(
            `/category/driver?from=${encodeURIComponent(from.split(' ')[0])}&to=${encodeURIComponent(
              to.split(' ')[0],
            )}&cab=${vehicle}` as never,
          )
        }
        style={({ pressed }) => [styles.cta, pressed && styles.pressed]}
      >
        <Txt font="bodyBold" size={buttonSize.main.font} color="#FFFFFF">
          {fare > 0
            ? t('estimatorCtaFare', { fare: fare.toLocaleString('en-IN') })
            : t('estimatorCta')}
        </Txt>
        <ArrowRight size={18} color="#FFFFFF" weight="bold" />
      </Pressable>

      <Sheet
        visible={picking !== null}
        onClose={() => setPicking(null)}
        title={picking === 'to' ? t('estimatorTo') : t('estimatorFrom')}
      >
        {HUBS.map((hub) => {
          const on = hub === (picking === 'to' ? to : from);
          return (
            <Pressable
              key={hub}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => pick(hub)}
              style={({ pressed }) => [styles.hub, pressed && { opacity: 0.6 }]}
            >
              <Txt font={on ? 'bodyBold' : 'body'} size={15} color={on ? colors.pine : colors.ink}>
                {hub}
              </Txt>
            </Pressable>
          );
        })}
      </Sheet>
    </LinearGradient>
  );
}

function Field({
  label,
  value,
  icon,
  onPress,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  onPress: () => void;
}) {
  return (
    <View style={{ marginTop: 14 }}>
      <Txt font="bodyBold" size={11} color="rgba(255,255,255,0.6)" style={styles.kicker}>
        {label.toUpperCase()}
      </Txt>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        onPress={onPress}
        style={({ pressed }) => [styles.field, pressed && { opacity: 0.7 }]}
      >
        {icon}
        <Txt font="bodySemi" size={14} color="#FFFFFF" numberOfLines={1} style={{ flex: 1 }}>
          {value}
        </Txt>
      </Pressable>
    </View>
  );
}

function Metric({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.metric}>
      <Txt font="bodyBold" size={10} color="rgba(255,255,255,0.6)" style={styles.kicker}>
        {label.toUpperCase()}
      </Txt>
      <View style={{ marginTop: 4 }}>{children}</View>
    </View>
  );
}

function Vehicle({
  label,
  fare,
  on,
  tone,
  onPress,
}: {
  label: string;
  fare?: number;
  on: boolean;
  tone: 'white' | 'gold';
  onPress: () => void;
}) {
  const { t } = useI18n();
  const bg = on ? (tone === 'gold' ? colors.gold : '#FFFFFF') : 'rgba(255,255,255,0.05)';
  const fg = on ? colors.ink : 'rgba(255,255,255,0.8)';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.vehicle,
        { backgroundColor: bg, borderColor: on ? bg : 'rgba(255,255,255,0.1)' },
        pressed && styles.pressed,
      ]}
    >
      <Txt font={on ? 'displayBlack' : 'bodySemi'} size={12} color={fg} numberOfLines={1} style={{ flex: 1 }}>
        {label}
      </Txt>
      {fare ? (
        <Txt font="bodyBold" size={12} color={fg}>
          {t('estimatorRef', { fare: fare.toLocaleString('en-IN') })}
        </Txt>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.panel,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  badge: {
    width: 40,
    height: 40,
    borderRadius: radius.card,
    backgroundColor: 'rgba(44,94,59,0.5)',
    borderWidth: 1,
    borderColor: colors.pine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kicker: { letterSpacing: 1.3 },
  drivers: {
    marginTop: 12,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(240,185,11,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(240,185,11,0.4)',
  },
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
    backgroundColor: 'rgba(0,0,0,0.4)',
    minHeight: touch,
  },

  metrics: { flexDirection: 'row', gap: 12, marginTop: 18 },
  metric: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: radius.card,
    padding: 12,
  },
  band: {
    marginTop: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: radius.card,
    padding: 12,
  },
  bandHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 5 },

  vehicle: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: radius.input,
    borderWidth: 1,
    minHeight: touch,
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.gold, marginTop: 6 },
  notice: {
    marginTop: 12,
    padding: 12,
    borderRadius: radius.card,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  cta: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: buttonSize.main.height,
    borderRadius: radius.pill,
    backgroundColor: colors.button,
  },
  hub: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
});
