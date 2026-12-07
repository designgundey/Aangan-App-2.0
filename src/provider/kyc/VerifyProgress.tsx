import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AgText, Box, Button, FieldError, Icon, Press, TextField, useAg, useAgStyles, type Ag } from '@/ag';
import { providerProfile, verifyLiveLocation, verifyLocation } from '@/api/endpoints';
import type { ChecklistItemDTO, ProviderProfileDTO } from '@/api/types';
import { useI18n, type StringKey } from '@/i18n';
import { captureLivePosition } from '@/location/live';

import { PctBar } from './parts';

/** A listing's part each checklist item is fixed in, on the listing's own editor (the website's PART_ON_LISTING). */
export const PART_ON_LISTING: Record<string, string> = { description: 'details', photos: 'photos', price: 'prices', location: 'location' };
const FIX_LABEL: Record<string, StringKey> = { description: 'kvFix_description', photos: 'kvFix_photos', price: 'kvFix_price' };

/**
 * "Getting the Verified tick" on a listing's editor, as the website's VerifyProgress
 * (components/provider/dashboard/KycSection.tsx): the bar and what is left (description, photos,
 * price, location). A part of this listing opens in place through `openPart`; another listing's
 * place opens that listing; a place with no listing yet is checked right here.
 * Reloads whenever `version` changes (the editor bumps it after a save or a place check).
 */
export function VerifyProgress({ listingId, openPart, version = 0 }: { listingId: string; openPart: (part: string) => void; version?: number }) {
  const { t } = useI18n();
  const { c } = useAg();
  const styles = useAgStyles(makeStyles);
  const router = useRouter();
  const [profile, setProfile] = useState<ProviderProfileDTO | null>(null);
  const load = useCallback(() => providerProfile().then(setProfile), []);
  useEffect(() => {
    load().catch(() => setProfile(null));
  }, [load, listingId, version]);

  if (!profile) return null;
  const items = profile.checklist.filter((row) => row.kind === 'profile');
  if (!items.length) return null;
  const pct = Math.max(0, Math.min(100, Math.round(profile.completion_percent || 0)));

  const fix = (label: string, onPress: () => void, testID: string) => (
    <Press accessibilityRole="link" onPress={onPress} style={styles.fixLink} testID={testID}>
      <AgText variant="buttonSmall" color={c.r}>{label}</AgText>
      <Icon name="arrowne" size={14} color={c.r} />
    </Press>
  );

  const fixFor = (item: ChecklistItemDTO): React.ReactNode => {
    if (item.state === 'done') return null;
    if (!item.action && FIX_LABEL[item.key] && PART_ON_LISTING[item.key]) {
      return fix(t(FIX_LABEL[item.key]), () => openPart(PART_ON_LISTING[item.key]), `kyc-fix-${item.key}`);
    }
    // Each listing verifies its own place: this one here, another on its own page.
    if (item.action && item.listing_id === listingId) return fix(t('lvVerify'), () => openPart('location'), 'kyc-fix-location');
    if (item.action && item.listing_id) {
      return fix(t('lvVerify'), () => router.push(`/provider/listing-editor?id=${item.listing_id}&section=location` as never), 'kyc-fix-location');
    }
    if (item.action) return <LocationCheck action={item.action} onDone={async () => { await load().catch(() => {}); }} />;
    return null;
  };

  return (
    <Box testID="kyc-completion">
      <AgText variant="boxTitle" accessibilityRole="header">{t('kvVerifyProgress')}</AgText>
      <PctBar pct={pct} label={t('kvVerifyProgress')} />
      <AgText variant="small">{t('kvCompleteListing')}</AgText>
      <View style={{ gap: 6 }}>
        {items.map((item) => {
          const done = item.state === 'done';
          return (
            <View key={`${item.kind}:${item.key}`} style={styles.dotRow} testID={`kyc-check-${item.key}`}>
              <View style={[styles.dot, done && styles.dotDone]}>
                {done ? <Icon name="check" size={13} color={c.ok} /> : <AgText variant="tag" color={c.r}>•</AgText>}
              </View>
              <View style={styles.text}>
                <AgText variant="body" style={[styles.label, done && styles.labelDone]}>{item.label}</AgText>
                {fixFor(item)}
              </View>
            </View>
          );
        })}
      </View>
    </Box>
  );
}

/** The place check for a business with no listing to open yet (the website's LocationCheck). */
function LocationCheck({ action, onDone }: { action: 'maps_link' | 'live_capture'; onDone: () => Promise<void> }) {
  const { t } = useI18n();
  const styles = useAgStyles(makeStyles);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const run = async () => {
    setBusy(true);
    setErr(null);
    try {
      if (action === 'maps_link') await verifyLocation(url.trim());
      else {
        const reading = await captureLivePosition();
        if (reading.mocked) throw new Error('Your phone is using a mock location. Turn it off and try again.');
        await verifyLiveLocation(reading);
      }
      await onDone();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={styles.locCheck} testID={`location-check-${action}`}>
      {action === 'maps_link' ? (
        <TextField
          hint={t('kvMapsLinkHelp')}
          accessibilityLabel={t('kvMapsLinkHelp')}
          value={url}
          onChangeText={setUrl}
          placeholder="https://maps.app.goo.gl/..."
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
          testID="location-maps-url"
        />
      ) : (
        <AgText variant="small">{t('kvLiveHelp')}</AgText>
      )}
      <Button
        size="sm"
        icon="pin"
        label={busy ? t('kvLocationChecking') : action === 'maps_link' ? t('kvMapsLinkVerify') : t('kvLiveCapture')}
        disabled={busy || (action === 'maps_link' && !url.trim())}
        onPress={() => void run()}
        testID="location-check-run"
      />
      <FieldError testID="location-check-error">{err}</FieldError>
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  // .ag-host-dots
  dotRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  dot: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: c.rTint },
  dotDone: { backgroundColor: c.okBg },
  text: { flex: 1, minWidth: 0, gap: 4 },
  label: { fontSize: 16, lineHeight: 24, color: c.ink7 },
  labelDone: { color: c.inkMuted, textDecorationLine: 'line-through' },
  // The website's LocationCheck panel and .ag-host-fix link.
  locCheck: { gap: 8, marginTop: 4, padding: 12, borderRadius: 18, borderWidth: 1, borderColor: c.warmline, backgroundColor: c.surface },
  fixLink: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, minHeight: 44 },
});
