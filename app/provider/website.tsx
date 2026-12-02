import { useRouter } from 'expo-router';
import { ArrowDown, ArrowUp, CaretRight, Check } from 'phosphor-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { useAg, useAgStyles, type Ag } from '@/ag';
import { myProvider, saveBusinessProfile } from '@/api/endpoints';
import type { ProviderDTO } from '@/api/types';
import { PrimaryButton, Screen, ScreenHeader, Touch, Txt, useToast } from '@/components';
import { useNavClearance } from '@/components/useNavClearance';
import { useMyListings } from '@/data/useMyListings';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n';
import { businessAccent, isThemeKey, PALETTES } from '@/lib/businessTheme';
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
 * which listing Request to book opens, and the business colour. Saved as `profile.site` and
 * `profile.theme` through PATCH /providers/me (backend lib/hostProfile.ts siteRule, themeOf). The
 * website picks the colour on its theme page ("For my business"); the app has none, so it is here.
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
  // The business colour (profile.theme): a palette key, a "#RRGGBB" typed in, or '' for aangan's own.
  const [theme, setTheme] = useState('');
  const [ownColour, setOwnColour] = useState('');
  // Whether to say, under the field, that the colour code typed in is not one.
  const [colourTried, setColourTried] = useState(false);
  // Only a colour the host changed here is sent, so a colour set elsewhere is never wiped.
  const [colourTouched, setColourTouched] = useState(false);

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
        const stored = isThemeKey(extras.theme) ? extras.theme : '';
        setTheme(stored);
        setOwnColour(stored.startsWith('#') ? stored : '');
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
    // A colour typed in wins over the swatches; it must be a full colour code.
    const typed = ownColour.trim();
    if (typed && !isThemeKey(typed)) {
      setColourTried(true);
      setError(t('siteColourBad'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      // '' clears the colour, so the page follows aangan's own again.
      // A featured listing that no longer exists is dropped (once the listings are known).
      const featuredGone = !!form.featured && !listingsError && own.length > 0 && !own.some((l) => l.id === form.featured);
      const site = sitePatch(featuredGone ? { ...form, featured: '' } : form);
      const profile: Record<string, unknown> = { site };
      if (colourTouched) profile.theme = typed || theme;
      const updated = await saveBusinessProfile({ profile });
      if (featuredGone) set({ featured: '' });
      setColourTouched(false);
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

          {/* The business colour, as the website's theme page "For my business". */}
          <Card title={t('siteColour')} note={t('siteColourNote')} testID="site-colour">
            <View style={styles.swatches} accessibilityRole="radiogroup" accessibilityLabel={t('siteColour')}>
              {[{ key: '', name: t('siteColourNone'), en: t('siteColourNone'), accent: c.r }, ...PALETTES].map((pal) => {
                const on = !ownColour.trim() && theme === pal.key;
                return (
                  <Touch
                    key={pal.key || 'none'}
                    accessibilityRole="radio"
                    accessibilityLabel={pal.key === 'studio1947' ? pal.en : pal.name}
                    accessibilityState={{ selected: on }}
                    onPress={() => {
                      setSaved(false);
                      setColourTouched(true);
                      setOwnColour('');
                      setTheme(pal.key);
                    }}
                    style={[styles.swatch, on && { borderColor: c.inkStrong }]}
                    testID={`site-colour-${pal.key || 'none'}`}
                  >
                    <View style={[styles.swatchDot, { backgroundColor: pal.key ? businessAccent(pal.key)! : pal.accent }]}>
                      {/* White on the swatch: a business colour, darkened to carry white. */}
                      {on ? <Check size={16} color="#FFFFFF" weight="bold" /> : null}
                    </View>
                    <Txt size={11} color={c.ink7} numberOfLines={1} center>{pal.key === 'studio1947' ? 'Studio 1947' : pal.name}</Txt>
                  </Touch>
                );
              })}
            </View>
            <Field
              label={t('siteColourOwn')}
              hint={t('siteColourOwnHint')}
              value={ownColour}
              maxLength={7}
              placeholder="#947C47" // an example colour code to type, not a colour on screen
              onChange={(v) => {
                setSaved(false);
                setColourTouched(true);
                setOwnColour(v);
              }}
              testID="site-colour-own"
            />
            {(colourTried || ownColour.trim().length >= 7) && ownColour.trim() && !isThemeKey(ownColour.trim()) ? (
              <Txt size={13} lineHeight={19} color={c.fail} testID="site-colour-bad">{t('siteColourBad')}</Txt>
            ) : null}
          </Card>

          {/* The look: cover, photo and story are set on the business profile. */}
          <Card title={t('siteLook')} note={t('siteLookNote')} testID="site-look">
            <Touch accessibilityRole="link" onPress={() => router.push('/provider/profile')} style={styles.link} testID="site-to-profile">
              <Txt font="bodyBold" size={14} color={c.inkStrong} style={{ flex: 1 }}>{t('hpOpen')}</Txt>
              <CaretRight size={18} color={c.ink7} />
            </Touch>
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
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swatch: { width: 72, alignItems: 'center', gap: 4, paddingVertical: 6, borderRadius: radius.card, borderWidth: 2, borderColor: 'transparent' },
  swatchDot: { width: touch, height: touch, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, minHeight: touch, borderRadius: radius.card, borderWidth: 1, borderColor: c.hairline },
});
