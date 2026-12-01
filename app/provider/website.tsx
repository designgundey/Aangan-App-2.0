import { useRouter } from 'expo-router';
import { ArrowDown, ArrowUp, CaretRight } from 'phosphor-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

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
import { Card, Chips, Field, formStyles, ToggleRow } from '@/provider/profileFields';
import { useStore } from '@/state/store';
import { colors, formMax, radius, touch } from '@/theme';

/**
 * Customise your page: how the host's public page (app/host/[type]/[slug].tsx, HostMiniSite) reads
 * to travellers, the same as the website's /provider/website (pages/ProviderWebsite.tsx). A headline
 * under the name, a notice at the top ("Closed 1-5 Jan"), which parts show and in what order, and
 * which listing Ask to book opens. Saved as `profile.site` through PATCH /providers/me (backend
 * lib/hostProfile.ts siteRule).
 *
 * The cover, photo and story stay on the business profile; this screen links to it. Reviews can be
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
        if (!dto) {
          setLoadFailed(true);
          return;
        }
        setP(dto);
        setForm(siteForm((dto.extras as Record<string, unknown> | undefined)?.site));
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
      const updated = await saveBusinessProfile({ profile: { site: sitePatch(form) } });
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
              <Txt size={14} lineHeight={20} color={colors.danger} center>{t('siteLoadFailed')}</Txt>
              <Touch accessibilityRole="button" onPress={load} style={formStyles.smallBtn} testID="site-retry">
                <Txt font="bodyBold" size={13} color={colors.ink}>{t('retry')}</Txt>
              </Touch>
            </View>
          ) : (
            <ActivityIndicator color={colors.pine} />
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
          <Txt size={15} lineHeight={22} color={colors.inkSoft}>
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
            <Txt size={13} lineHeight={19} color={colors.inkSoft} testID="site-listings-failed">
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

          {/* The look: cover, photo and story are set on the business profile. */}
          <Card title={t('siteLook')} note={t('siteLookNote')} testID="site-look">
            <Touch accessibilityRole="link" onPress={() => router.push('/provider/profile')} style={styles.link} testID="site-to-profile">
              <Txt font="bodyBold" size={14} color={colors.ink} style={{ flex: 1 }}>{t('hpOpen')}</Txt>
              <CaretRight size={18} color={colors.inkSoft} />
            </Touch>
          </Card>

          {error ? (
            <Txt size={13} lineHeight={19} color={colors.danger} testID="site-error">
              {error}
            </Txt>
          ) : null}
          <PrimaryButton label={saving ? '…' : t('siteSave')} arrow onPress={() => void save()} disabled={saving} />
          {saved && p?.page_path ? (
            <Touch accessibilityRole="link" onPress={() => router.push(`/host${p.page_path}` as never)} style={{ alignSelf: 'center', padding: 8 }} testID="site-open-page">
              <Txt font="bodyBold" size={13} color={colors.pine} style={{ textDecorationLine: 'underline' }}>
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
      <Icon size={16} color={colors.ink} />
    </Touch>
  );
}

const styles = StyleSheet.create({
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 16, paddingTop: 8, gap: 16, width: '100%', maxWidth: formMax, alignSelf: 'center' },
  move: { width: touch, height: touch, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  link: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, minHeight: touch, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line },
});
