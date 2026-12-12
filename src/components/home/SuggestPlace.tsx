import { router, usePathname } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { AgText, Box, Button, Chip, Chips, FieldError, Icon, IconButton, Press, SelectField, Status, TextArea, TextField, useAg } from '@/ag';
import { ApiError, isApiEnabled } from '@/api/client';
import { mySuggestions, suggestPlace, type Suggestion } from '@/api/discovery';
import { uploadListingImage } from '@/api/endpoints';
import { useI18n } from '@/i18n';
import { HUBS } from '@/lib/discoveryFilters';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { capPrice, MAX_PRICE } from '@/lib/setupForm';
import { PickCancelled, pickImages } from '@/media/pick';
import { useStore } from '@/state/store';

/*
 * Suggest a place (the website's components/spots/SuggestPlace.tsx, prototype spots.js): a guest or a
 * host proposes a spot aangan is missing. Name, the town it is near, an area or landmark, a few lines,
 * the entry (free or a ticket price) and up to four photos. Sent to POST /api/spots/suggestions; the
 * aangan team reviews it in the admin console, and the sender sees where each one stands under
 * "My suggestions" (GET /api/spots/suggestions/mine). Shown on Home (under Offbeat Places) and at the
 * end of the Offbeat Places list.
 */

const MAX_PHOTOS = 4;
const MIN_DETAILS = 20;

/**
 * Signed out, the form opens and fills; only Send (or Add photos) asks them to log in. What they
 * typed waits here for the trip to the login screen and back, then the form reopens filled in.
 */
type Draft = { path: string; name: string; place: string; area: string; details: string; free: boolean; price: string };
let waitingDraft: Draft | null = null;

/** The explorer drawing on the box (the prototype's media/explorer.svg). */
function Explorer() {
  const { c } = useAg();
  const p = { stroke: c.r, strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <Svg width={44} height={44} viewBox="0 0 120 120" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d="M4 96 L26 70 L40 84 L58 60 L76 82 L92 66 L116 96" {...p} opacity={0.45} />
      <Path d="M4 104 H116" {...p} opacity={0.45} />
      <Path d="M38 40 Q60 30 82 40" {...p} />
      <Path d="M46 40 Q48 24 60 22 Q72 24 74 40" {...p} />
      <Path d="M46 40 Q44 56 50 62 Q60 70 70 62 Q76 56 74 40" {...p} />
      <Rect x={40} y={44} width={16} height={14} rx={4} {...p} />
      <Rect x={64} y={44} width={16} height={14} rx={4} {...p} />
      <Path d="M56 50 H64" {...p} />
      <Path d="M44 44 V40 M76 44 V40" {...p} />
      <Path d="M38 52 Q32 54 30 62 M82 52 Q88 54 90 62" {...p} />
      <Path d="M30 62 Q34 76 40 84 Q60 90 80 84 Q86 76 90 62" {...p} />
      <Path d="M40 84 L38 110 M80 84 L82 110" {...p} />
      <Path d="M52 68 Q60 74 68 68" {...p} />
      <Path d="M86 46 L100 38 M86 54 L102 54" {...p} opacity={0.6} />
    </Svg>
  );
}

const shortDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

/** One of my suggestions: name, where it stands, place · entry · date, photos, details. */
function SuggestionCard({ s }: { s: Suggestion }) {
  const { t } = useI18n();
  const { c } = useAg();
  const tone = s.status === 'approved' ? 'ok' : s.status === 'rejected' ? 'no' : 'pending';
  const label = s.status === 'approved' ? t('dxSuggAccepted') : s.status === 'rejected' ? t('dxSuggRejected') : t('dxSuggPending');
  const entry = s.entry_price ? t('dxSuggTicketN', { n: s.entry_price }) : t('dxSuggFree');
  return (
    <Box flat style={{ gap: 8 }} testID={`my-sugg-${s.id}`}>
      <View style={st.head}>
        <AgText variant="boxTitle" style={{ flex: 1 }}>{s.name}</AgText>
        <Status tone={tone} testID={`my-sugg-status-${s.id}`}>{label}</Status>
      </View>
      <AgText variant="small">{[s.place, entry, shortDate(s.created_at)].filter(Boolean).join(' · ')}</AgText>
      {s.photos.length ? (
        <View style={st.strip}>
          {s.photos.map((p) => <Image key={p} source={{ uri: fixMediaUrl(p) }} style={[st.thumb, { backgroundColor: c.soft }]} />)}
        </View>
      ) : null}
      <AgText variant="small">{s.details}</AgText>
      {s.status === 'approved' ? (
        s.live && s.listing_id ? (
          <Button variant="text" label={t('dxSuggLive')} onPress={() => router.push(`/listing/${s.listing_id}` as never)} testID={`my-sugg-live-${s.id}`} />
        ) : (
          <AgText variant="small">{t('dxSuggAcceptedS')}</AgText>
        )
      ) : null}
      {s.status === 'rejected' && s.review_note ? <AgText variant="small" testID={`my-sugg-note-${s.id}`}>{s.review_note}</AgText> : null}
    </Box>
  );
}

/** "My suggestions": the places this person suggested, newest first. Nothing when there are none. */
function MySuggestions({ items }: { items: Suggestion[] }) {
  const { t } = useI18n();
  const [all, setAll] = useState(false);
  if (!items.length) return null;
  // The three newest; the rest behind "Show all", so the box stays short on Home.
  const shown = all ? items : items.slice(0, 3);
  return (
    <View style={{ gap: 10 }} testID="my-suggestions">
      <AgText variant="boxTitle" accessibilityRole="header">{t('dxSuggMine')}</AgText>
      {shown.map((s) => <SuggestionCard key={s.id} s={s} />)}
      {items.length > shown.length ? (
        <Button variant="text" label={t('dxSuggShowAll', { n: items.length })} onPress={() => setAll(true)} testID="my-suggestions-all" />
      ) : null}
    </View>
  );
}

export function SuggestPlace() {
  const { t } = useI18n();
  const { c } = useAg();
  const pathname = usePathname();
  const { state } = useStore();
  const user = state.signedIn;
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [place, setPlace] = useState(HUBS[0]);
  const [area, setArea] = useState('');
  const [details, setDetails] = useState('');
  const [free, setFree] = useState(true);
  const [price, setPrice] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [sendState, setSendState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [err, setErr] = useState('');
  const [mine, setMine] = useState<Suggestion[]>([]);

  useEffect(() => {
    if (!user || !isApiEnabled()) {
      setMine([]);
      return undefined;
    }
    const ctl = new AbortController();
    mySuggestions(ctl.signal).then(setMine).catch(() => { /* the list is a courtesy; the form still works */ });
    return () => ctl.abort();
  }, [user]);

  // Back from logging in: reopen the form with what they typed.
  useEffect(() => {
    const v = waitingDraft;
    if (!v || v.path !== pathname) return;
    waitingDraft = null;
    setName(v.name);
    setArea(v.area);
    setDetails(v.details);
    if (HUBS.includes(v.place)) setPlace(v.place);
    setFree(v.free !== false);
    setPrice(v.price);
    setOpen(true);
    setSendState('idle');
  }, [pathname]);

  const toLogin = () => {
    waitingDraft = { path: pathname, name, place, area, details, free, price };
    router.push(`/(onboarding)/login?next=${encodeURIComponent(pathname)}` as never);
  };

  const addPhotos = async () => {
    if (uploading) return;
    setErr('');
    let picked: Awaited<ReturnType<typeof pickImages>>;
    try {
      picked = await pickImages(MAX_PHOTOS - photos.length);
    } catch (e) {
      if (!(e instanceof PickCancelled)) setErr(t('dxSuggUploadError'));
      return;
    }
    if (picked.skipped) setErr(picked.skipped);
    if (!picked.files.length) return;
    setUploading(true);
    try {
      const urls: string[] = [];
      for (const f of picked.files) urls.push(await uploadListingImage(f.dataUrl, f.filename));
      setPhotos((p) => [...p, ...urls].slice(0, MAX_PHOTOS));
    } catch (e) {
      setErr(e instanceof ApiError && e.message ? e.message : t('dxSuggUploadError'));
    } finally {
      setUploading(false);
    }
  };

  const send = async () => {
    if (sendState === 'sending' || uploading) return;
    if (name.trim().length < 3) {
      setErr(t('dxSuggNeedName'));
      return;
    }
    if (details.trim().length < MIN_DETAILS) {
      setErr(t('dxSuggNeedDetails'));
      return;
    }
    const n = Number(price);
    if (!free && (!price || !Number.isInteger(n) || n < 1)) {
      setErr(t('dxSuggNeedPrice'));
      return;
    }
    setErr('');
    if (!user) {
      toLogin();
      return;
    }
    setSendState('sending');
    try {
      const made = await suggestPlace({ name: name.trim(), place, area: area.trim(), details: details.trim(), entry_price: free ? null : n, photos });
      setMine((m) => [made, ...m]);
      setName('');
      setArea('');
      setDetails('');
      setFree(true);
      setPrice('');
      setPhotos([]);
      setOpen(false);
      setSendState('sent');
    } catch (e) {
      setSendState('idle');
      if (e instanceof ApiError && e.isAuth) {
        toLogin();
        return;
      }
      setErr(e instanceof ApiError && e.status > 0 && e.message ? e.message : t('dxSuggError'));
    }
  };

  return (
    <Box tone="blush" testID="home-suggest">
      <View style={st.row}>
        <Explorer />
        <View style={{ flex: 1, gap: 2 }}>
          <AgText variant="boxTitle" numberOfLines={1}>{sendState === 'sent' ? t('dxSuggSent') : t('dxSuggest')}</AgText>
          <AgText variant="small" numberOfLines={2}>{sendState === 'sent' ? t('dxSuggWait') : t('dxSuggestSub')}</AgText>
        </View>
        {/* Shorter card: the button sits on the same row, a small round arrow. */}
        {!open ? (
          <IconButton tint label={t('dxSuggest')} icon="arrowne" onPress={() => { setOpen(true); setSendState('idle'); }} testID="home-suggest-open" />
        ) : null}
      </View>

      {!open ? null : (
        <View style={{ gap: 12 }}>
          <TextField label={t('dxSuggName')} value={name} onChangeText={setName} maxLength={120} autoFocus testID="home-suggest-name" />
          <SelectField label={t('dxSuggPlace')} value={place} options={HUBS.map((h) => ({ value: h, label: h }))} onChange={(v) => v && setPlace(v)} testID="home-suggest-place" />
          <TextField label={t('dxSuggArea')} value={area} onChangeText={setArea} maxLength={80} testID="home-suggest-area" />
          <TextArea label={t('dxSuggDetails')} value={details} onChangeText={setDetails} maxLength={2000} placeholder={t('dxSuggDetailsPh')} testID="home-suggest-details" />

          <AgText variant="eyebrow">{t('dxSuggEntry')}</AgText>
          <Chips>
            <Chip label={t('dxSuggFree')} on={free} onPress={() => setFree(true)} testID="home-suggest-free" />
            <Chip label={t('dxSuggTicket')} on={!free} onPress={() => setFree(false)} testID="home-suggest-ticket" />
          </Chips>
          {!free ? (
            <TextField label={t('dxSuggTicketAmt')} value={price} keyboardType="number-pad" maxLength={String(MAX_PRICE).length}
              onChangeText={(v) => setPrice(capPrice(v))} testID="home-suggest-price" />
          ) : null}

          <AgText variant="eyebrow">{t('dxSuggPhotos')}</AgText>
          {photos.length ? (
            <View style={st.strip}>
              {photos.map((p, i) => (
                <View key={p}>
                  <Image source={{ uri: p }} style={[st.pic, { backgroundColor: c.soft }]} />
                  <Press accessibilityRole="button" accessibilityLabel={t('dxSuggRemovePhoto')} onPress={() => setPhotos((all) => all.filter((_, k) => k !== i))}
                    style={[st.rm, { backgroundColor: c.surface, borderColor: c.outline }]} testID={`home-suggest-rm-${i}`}>
                    <Icon name="close" size={14} color={c.inkStrong} />
                  </Press>
                </View>
              ))}
            </View>
          ) : null}
          {!user ? (
            <Button variant="tonal" size="sm" icon="download" label={t('dxSuggPhotosLogin')} onPress={toLogin} style={{ alignSelf: 'flex-start' }} testID="home-suggest-photos-login" />
          ) : photos.length < MAX_PHOTOS ? (
            <Button variant="tonal" size="sm" disabled={uploading} style={{ alignSelf: 'flex-start' }} testID="home-suggest-photos"
              icon={uploading ? <ActivityIndicator size="small" color={c.r} /> : 'download'}
              label={uploading ? t('dxSuggUploading') : t('dxSuggAddPhotos')} onPress={addPhotos} />
          ) : null}

          <FieldError testID="home-suggest-error">{err || null}</FieldError>
          {!user ? <AgText variant="small" testID="home-suggest-login-note">{t('dxSuggLoginNote')}</AgText> : null}
          <Button variant="primary" go label={user ? t('dxSuggSend') : t('dxSuggLoginSend')} disabled={sendState === 'sending' || uploading}
            onPress={send} style={{ alignSelf: 'flex-start' }} testID="home-suggest-send" />
        </View>
      )}
      <MySuggestions items={mine} />
    </Box>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  strip: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  thumb: { width: 56, height: 56, borderRadius: 12 },
  pic: { width: 76, height: 76, borderRadius: 14 },
  rm: { position: 'absolute', top: -6, right: -6, width: 26, height: 26, borderRadius: 13, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
