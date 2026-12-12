import { useRouter } from 'expo-router';
import { ArrowDown } from 'phosphor-react-native/src/icons/ArrowDown';
import { ArrowUp } from 'phosphor-react-native/src/icons/ArrowUp';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { Button, useAg, useAgStyles, type Ag } from '@/ag';
import { myProvider, saveBusinessProfile } from '@/api/endpoints';
import type { ProviderDTO } from '@/api/types';
import { PrimaryButton, Screen, ScreenHeader, Touch, Txt, useToast } from '@/components';
import { useNavClearance } from '@/components/useNavClearance';
import { useMyListings } from '@/data/useMyListings';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n';
import {
  HIDEABLE_SECTIONS,
  MAX_NOTICE,
  MAX_TAGLINE,
  moveSection,
  siteForm,
  sitePatch,
  type SiteForm,
  type SiteSection,
} from '@/lib/hostSite';
import { Card, Chips, Field, makeFormStyles, ToggleRow } from '@/provider/profileFields';
import { useStore } from '@/state/store';
import { formMax, radius, touch } from '@/theme';

/**
 * Customise your page: how the host's public page (app/host/[type]/[slug].tsx, HostMiniSite) reads
 * to travellers, the same as the website's /provider/website (pages/ProviderWebsite.tsx). A headline
 * under the name, a notice at the top ("Closed 1-5 Jan"), which parts show and in what order, and
 * which listing Request to book opens. Saved as `profile.site` through PATCH /providers/me
 * (backend lib/hostProfile.ts siteRule).
 *
 * The colour is picked on the theme page's "For my business" side (app/theme.tsx?for=business), and
 * the cover, photo and story on the business profile; this screen links to both, as the website. Reviews can be
 * moved but never hidden: travellers must always be able to read them.
 */

const SECTION_KEY: Record<SiteSection, StringKey> = {
  offers: 'siteSecOffers',
  services: 'siteSecServices',
  about: 'siteSecAbout',
  photos: 'siteSecPhotos',
  reviews: 'siteSecReviews',
};

export default function CustomisePage() {
  const router = useRouter();
  const { t } = useI18n();
  const toast = useToast();
  const navClear = useNavClearance();
  const styles = useAgStyles(makeStyles);
  const formStyles = useAgStyles(makeFormStyles);
  const { c } = useAg();
  const { syncProvider } = useStore();
  const { listings: myListings, error: listingsError } = useMyListings();

  const [p, setP] = useState<ProviderDTO | null>(null);
  const [form, setForm] = useState<SiteForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const alive = React.useRef(true);
  useEffect(() => () => {
    alive.current = false;
  }, []);
  const load = () => {
    setLoading(true);
    setLoadFailed(false);
    myProvider()
      .then((dto) => {
        if (!alive.current) return;
        // A host account with no business yet has no page to customise: start the sign-up.
        if (!dto) {
          router.replace('/provider/join' as never);
          return;
        }
        setP(dto);
        const extras = (dto.extras ?? {}) as Record<string, unknown>;
        setForm(siteForm(extras.site));
      })
      .catch(() => alive.current && setLoadFailed(true))
      .finally(() => alive.current && setLoading(false));
  };
  useEffect(load, []);

  // This business's own listings, oldest first: the server's "first listing".
  const own = useMemo(
    () =>
      myListings
        .filter((l) => l.id && (!p?.id || !l.provider_id || l.provider_id === p.id))
        .sort((a, b) => String(a.created_at ?? '').localeCompare(String(b.created_at ?? ''))),
    [myListings, p?.id]
  );

  const set = (patch: Partial<SiteForm>) => {
    setSaved(false);
    setForm((f) => (f ? { ...f, ...patch } : f));
  };

  const save = async () => {
    if (!form) return;
    setSaving(true);
    setError(null);
    try {
      // A featured listing that no longer exists is dropped (once the listings are known).
      const featuredGone = !!form.featured && !listingsError && own.length > 0 && !own.some((l) => l.id === form.featured);
      const site = sitePatch(featuredGone ? { ...form, featured: '' } : form);
      const profile: Record<string, unknown> = { site };
      const updated = await saveBusinessProfile({ profile });
      if (featuredGone) set({ featured: '' });
      setP((prev) => (prev ? { ...prev, ...updated } : updated));
      void syncProvider().catch(() => {});
      setSaved(true);
      toast.success(t('siteSaved'));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (loading || !form) {
    return (
      <Screen>
        <ScreenHeader title={t('siteTitle')} />
        <View style={styles.centre}>
          {loadFailed ? (
            <View style={{ gap: 12, alignItems: 'center' }} testID="site-load-failed">
              <Txt size={14} lineHeight={20} color={c.fail} center>{t('siteLoadFailed')}</Txt>
              <Touch accessibilityRole="button" onPress={load} style={formStyles.smallBtn} testID="site-retry">
                <Txt font="bodyBold" size={13} color={c.inkStrong}>{t('retry')}</Txt>
              </Touch>
            </View>
          ) : (
            <ActivityIndicator color={c.r} />
          )}
        </View>
      </Screen>
    );
  }

  const shownCount = form.order.filter((k) => !form.hidden.includes(k)).length;

  return (
    <Screen>
      <ScreenHeader title={t('siteTitle')} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.body, { paddingBottom: navClear + 32 }]}
          keyboardShouldPersistTaps="handled"
          testID="provider-website"
        >
          <Txt size={15} lineHeight={22} color={c.ink7}>
            {t('siteSubtitle')}
          </Txt>

          {/* Words at the top of the page: a headline under the name, and a notice above the cover. */}
          <Card title={t('siteWords')} testID="site-words">
            <Field
              label={t('siteTagline')}
              hint={t('siteTaglineHint')}
              value={form.tagline}
              maxLength={MAX_TAGLINE}
              onChange={(v) => set({ tagline: v })}
              testID="site-tagline"
            />
            <Field
              label={t('siteNotice')}
              hint={t('siteNoticeHint')}
              value={form.notice}
              maxLength={MAX_NOTICE}
              multiline
              onChange={(v) => set({ notice: v })}
              testID="site-notice"
            />
          </Card>

          {/* Which parts show, and in what order. */}
          <Card title={`${t('siteSections')} · ${shownCount}`} note={t('siteSectionsNote')} testID="site-sections">
            {form.order.map((k, i) => {
              const hideable = HIDEABLE_SECTIONS.includes(k);
              const on = !form.hidden.includes(k);
              const name = t(SECTION_KEY[k]);
              return (
                <View key={k} style={[formStyles.row, { gap: 10 }, i > 0 && formStyles.divider]} testID={`site-section-${k}`}>
                  <View style={{ flexDirection: 'row', gap: 4 }}>
                    <MoveButton dir="up" label={t('siteMoveUp', { name })} disabled={i === 0}
                      onPress={() => set({ order: moveSection(form.order, k, -1) })} testID={`site-up-${k}`} />
                    <MoveButton dir="down" label={t('siteMoveDown', { name })} disabled={i === form.order.length - 1}
                      onPress={() => set({ order: moveSection(form.order, k, 1) })} testID={`site-down-${k}`} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <ToggleRow
                      label={name}
                      note={hideable ? t(on ? 'siteShown' : 'siteHidden') : t('siteAlways')}
                      value={on}
                      disabled={!hideable}
                      onChange={(v) => set({ hidden: v ? form.hidden.filter((x) => x !== k) : [...form.hidden, k] })}
                      testID={`site-show-${k}`}
                    />
                  </View>
                </View>
              );
            })}
          </Card>

          {listingsError ? (
            <Txt size={13} lineHeight={19} color={c.ink7} testID="site-listings-failed">
              {t('siteListingsFailed')}
            </Txt>
          ) : null}

          {/* Which listing the page's Ask to book (and home delivery) opens. */}
          {own.length > 1 ? (
            <Card title={t('siteFeatured')} note={t('siteFeaturedNote')} testID="site-featured">
              <Chips
                options={['', ...own.map((l) => String(l.id))]}
                selected={[own.some((l) => l.id === form.featured) ? form.featured : '']}
                onChange={(v) => set({ featured: v[v.length - 1] ?? '' })}
                label={(id) => (id ? own.find((l) => l.id === id)?.title ?? id : t('siteFeaturedFirst'))}
              />
            </Card>
          ) : null}

          {/* The look: colour, cover, photo and story are set on their own pages (the colour on the
              theme page, opened on its "For my business" side). */}
          <Card title={t('mlLook')} note={t('mlLookNote')} testID="site-look">
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Button size="sm" go label={t('mlThemeColour')} onPress={() => router.push('/theme?for=business' as never)} testID="site-to-theme" />
              <Button size="sm" go label={t('mlBusinessProfile')} onPress={() => router.push('/provider/profile')} testID="site-to-profile" />
            </View>
          </Card>

          {error ? (
            <Txt size={13} lineHeight={19} color={c.fail} testID="site-error">
              {error}
            </Txt>
          ) : null}
          <PrimaryButton label={saving ? '…' : t('siteSave')} arrow onPress={() => void save()} disabled={saving} />
          {saved && p?.page_path ? (
            <Touch accessibilityRole="link" onPress={() => router.push(`/host${p.page_path}` as never)} style={{ alignSelf: 'center', padding: 8 }} testID="site-open-page">
              <Txt font="bodyBold" size={13} color={c.r} style={{ textDecorationLine: 'underline' }}>
                {t('siteOpenPage')}
              </Txt>
            </Touch>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

/** One arrow of a section's Move up / Move down pair. */
function MoveButton({ dir, label, disabled, onPress, testID }: { dir: 'up' | 'down'; label: string; disabled: boolean; onPress: () => void; testID: string }) {
  const Icon = dir === 'up' ? ArrowUp : ArrowDown;
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.move, disabled && { opacity: 0.35 }]}
      testID={testID}
    >
      <Icon size={16} color={c.inkStrong} />
    </Touch>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 16, paddingTop: 8, gap: 16, width: '100%', maxWidth: formMax, alignSelf: 'center' },
  move: { width: touch, height: touch, borderRadius: radius.pill, borderWidth: 1, borderColor: c.hairline, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface },
});
