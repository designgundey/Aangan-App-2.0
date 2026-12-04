import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AgSheet, AgText, Box, Button, FieldError, Icon, PageHead, Press, Status, TextField, useAg, useAgStyles, type Ag } from '@/ag';
import { ApiError } from '@/api/client';
import {
  deleteKycDocument,
  providerProfile,
  uploadKycDocument,
  uploadKycVideo,
  verifyLiveLocation,
  verifyLocation,
} from '@/api/endpoints';
import type { ChecklistItemDTO, KycDocDTO, ProviderProfileDTO } from '@/api/types';
import { Body, HostFeedbackCard, Screen, ScreenHeader } from '@/components';
import { PickCancelled, pickDocument, pickImage, pickVideo, type CaptureSource } from '@/media/pick';
import { captureLivePosition } from '@/location/live';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n';
import { DocThumb, localKind, PctBar, ReviewBanner, type LocalFile } from '@/provider/kyc/parts';
import { FIX_SECTION, fixListingId, isFixPart } from '@/provider/kyc/fixTarget';
import { useMyListings } from '@/data/useMyListings';
import { useStore } from '@/state/store';

/**
 * P10 · VERIFICATION — the documents screen, laid out like the website's Documents view
 * (ProviderDashboard `view === 'documents'` → KycSection): a page head saying how many things are
 * needed, then the "Verification (KYC)" box with the review banner and one row per document
 * (thumbnail, state, Upload / Replace, Remove). On the website the listing checklist moved to each
 * listing's page; the app keeps it here, below the documents, drawn like the website's
 * "Getting the Documents verified badge" box.
 *
 * Which documents are required depends on the business type, and that matrix lives server-side
 * (KYC_REQUIREMENTS). The checklist is therefore read from /providers/me/profile rather than
 * hardcoded here. Documents can be sent before the business profile is complete (2026-11-27).
 */
/** Photos of the person, which are better taken on the spot than scanned. */
const SELFIE_DOCS = new Set(['driver_vehicle_photo', 'owner_photo']);
/** Photos of the place, taken on the spot with the back camera. */
const PLACE_PHOTO_DOCS = new Set([
  'property_photo_front',
  'property_photo_room',
  'premises_photo_front',
  'premises_photo_inside',
]);

type CaptureKind = 'video' | 'selfie' | 'photo';

/**
 * What to say under a document that is captured rather than scanned. The wording belongs to the
 * document: a homestay's selfie used to be told to stand next to a vehicle with its number plate
 * showing, because there was one hint for every selfie.
 */
const DOC_HINT: Record<string, StringKey> = {
  owner_photo: 'kycHint_owner_photo',
  property_photo_front: 'kycHint_property_photo_front',
  property_photo_room: 'kycHint_property_photo_room',
  property_video: 'kycHint_property_video',
  premises_photo_front: 'kycHint_premises_photo_front',
  premises_photo_inside: 'kycHint_premises_photo_inside',
  premises_video: 'kycHint_premises_video',
  driver_vehicle_photo: 'kycSelfieHint',
  driver_vehicle_video: 'kycVideoHint',
};

const GENERIC_HINT: Record<CaptureKind, StringKey> = {
  video: 'kycVideoHint',
  selfie: 'kycSelfieHint',
  photo: 'kycPhotoHint',
};

/** The website's state labels and tones per checklist state (KycSection stateMeta). */
const STATE_META: Record<ChecklistItemDTO['state'], { label: StringKey; tone: 'ok' | 'pending' | 'no' }> = {
  done: { label: 'kvVerified', tone: 'ok' },
  in_review: { label: 'kvInReview', tone: 'pending' },
  rejected: { label: 'kvRejected', tone: 'no' },
  missing: { label: 'kvMissing', tone: 'pending' },
};

/** One document row: a checklist row, or a stored document the checklist no longer names. */
type DocItem = {
  key: string;
  label: string;
  required: boolean;
  state: ChecklistItemDTO['state'];
  video: boolean;
  doc?: KycDocDTO;
};

export default function ProviderKyc() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const router = useRouter();
  const { state, usingApi } = useStore();

  const [profile, setProfile] = useState<ProviderProfileDTO | null>(null);
  const [loading, setLoading] = useState(usingApi && state.signedIn);
  const [loadError, setLoadError] = useState<{ status?: number; message: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyDoc, setBusyDoc] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [chooser, setChooser] = useState<{ docType: string; label: string; kind: CaptureKind } | null>(null);
  // The file each document was last given from this phone, for its thumbnail.
  const [local, setLocal] = useState<Record<string, LocalFile>>({});
  const localRef = useRef(local);
  localRef.current = local;
  // Per document: how much of the upload has gone (0 to 100), for its bar (the website's KycSection).
  const [progress, setProgress] = useState<Record<string, number>>({});
  // The inline Google Maps link for a place with no listing yet (the website's LocationCheck).
  const [mapsUrl, setMapsUrl] = useState('');
  const [mapsError, setMapsError] = useState<string | null>(null);
  const [checkingMaps, setCheckingMaps] = useState(false);
  // The listings, so a checklist item's fix opens the right one in the listing editor.
  const { listings } = useMyListings();

  const load = useCallback(async () => {
    setProfile(await providerProfile());
  }, []);

  const loadInitial = useCallback(async () => {
    if (!usingApi || !state.signedIn) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      await load();
    } catch (err) {
      setLoadError({
        status: err instanceof ApiError ? err.status : undefined,
        message: (err as Error).message || t('kvLoadError'),
      });
    } finally {
      setLoading(false);
    }
  }, [usingApi, state.signedIn, load, t]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  const captureKind = (docType: string): CaptureKind | null => {
    if (profile?.checklist.some((row) => row.key === docType && row.media === 'video')) return 'video';
    if (SELFIE_DOCS.has(docType)) return 'selfie';
    return PLACE_PHOTO_DOCS.has(docType) ? 'photo' : null;
  };

  const hintFor = (docType: string, kind: CaptureKind): string => t(DOC_HINT[docType] ?? GENERIC_HINT[kind]);

  /** Documents go straight to the file picker; the selfie, place photos and the video ask camera or gallery. */
  const start = (docType: string, label: string) => {
    const kind = captureKind(docType);
    if (kind) setChooser({ docType, label, kind });
    else void upload(docType);
  };

  const upload = async (docType: string, source?: CaptureSource) => {
    setError(null);
    const onProgress = (pct: number) => setProgress((p) => ({ ...p, [docType]: pct }));
    const clearProgress = () => setProgress((p) => {
      const next = { ...p };
      delete next[docType];
      return next;
    });
    const previous = localRef.current[docType];
    const restore = () => setLocal((prev) => {
      const next = { ...prev };
      if (previous) next[docType] = previous; else delete next[docType];
      return next;
    });
    try {
      const kind = captureKind(docType);
      if (kind === 'video') {
        const video = await pickVideo(source ?? 'camera');
        setBusyDoc(docType);
        setProgress((p) => ({ ...p, [docType]: 0 }));
        setLocal((prev) => ({ ...prev, [docType]: { uri: '', kind: 'video' } }));
        await uploadKycVideo({
          doc_type: docType,
          video: video.blob,
          contentType: video.mime,
          filename: video.filename,
        }, onProgress);
      } else {
        const file =
          kind === 'selfie' || kind === 'photo'
            ? await pickImage({ source: source ?? 'camera', facing: kind === 'selfie' ? 'front' : 'back' })
            : await pickDocument();
        setBusyDoc(docType);
        setProgress((p) => ({ ...p, [docType]: 0 }));
        // The tile shows what was picked at once; the old one comes back if the upload fails.
        setLocal((prev) => ({ ...prev, [docType]: { uri: file.dataUrl, kind: localKind(file.dataUrl) } }));
        await uploadKycDocument({ doc_type: docType, file: file.dataUrl, filename: file.filename }, onProgress);
      }
    } catch (err) {
      setBusyDoc(null);
      clearProgress();
      if (err instanceof PickCancelled) return;
      restore();
      // 503 means object storage is down. That is not the provider's document being rejected,
      // and saying so stops them re-scanning a perfectly good file three times.
      if (err instanceof ApiError && err.status === 503) setError(t('kycStorageDown'));
      else setError((err as Error).message || t('kvUploadFailed'));
      return;
    }
    // The upload itself worked: a failure past this point is a reload problem, not an upload one,
    // and must not invite a second upload of a document that is already saved.
    try {
      await load();
    } catch {
      setError(t('kvReloadFailed'));
    } finally {
      setBusyDoc(null);
      clearProgress();
    }
  };

  /** The Google Maps link check for a place with no listing yet (POST /providers/me/location/verify). */
  const checkMapsLink = async () => {
    setMapsError(null);
    setCheckingMaps(true);
    try {
      await verifyLocation(mapsUrl.trim());
      await load();
    } catch (err) {
      setMapsError((err as Error).message);
    } finally {
      setCheckingMaps(false);
    }
  };

  /**
   * The live location check for a café or shop: one fresh GPS reading, taken now, sent as it is. It
   * has to be pressed from inside the premises, which is the whole point of doing it live.
   */
  const captureLocation = async () => {
    setError(null);
    setCapturing(true);
    try {
      const reading = await captureLivePosition();
      if (reading.mocked) {
        throw new Error('Your phone is using a mock location. Turn it off and try again.');
      }
      await verifyLiveLocation(reading);
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCapturing(false);
    }
  };

  const remove = async (docType: string) => {
    if (busyDoc) return;
    setBusyDoc(docType);
    setError(null);
    try {
      await deleteKycDocument(docType);
      setLocal((prev) => {
        const next = { ...prev };
        delete next[docType];
        return next;
      });
      await load();
    } catch (err) {
      setError((err as Error).message || t('kvRemoveFailed'));
    } finally {
      setBusyDoc((p) => (p === docType ? null : p));
    }
  };

  /** Where a listing item is fixed: the map check has its own ways, the rest live in the listing editor. */
  const fixFor = (item: ChecklistItemDTO): React.ReactNode => {
    if (item.key === 'location' && item.listing_id) {
      // Since 2026-11-26 each listing verifies its own place: open that listing's Location card.
      return (
        <View style={{ gap: 6 }}>
          <AgText variant="small">{t('lvIntro')}</AgText>
          <Button size="sm" icon="pin" go label={t('lvVerify')}
            onPress={() => router.push(`/provider/listing-editor?id=${item.listing_id}&section=location` as never)}
            testID="kyc-fix-location" />
        </View>
      );
    }
    if (item.key === 'location' && item.action === 'live_capture') {
      return (
        <View style={styles.locCheck} testID="location-check-live_capture">
          <AgText variant="small">{t('kvLiveHelp')}</AgText>
          <Button size="sm" icon="pin" label={capturing ? t('kvLocationChecking') : t('kvLiveCapture')}
            disabled={capturing} onPress={() => void captureLocation()} testID="kyc-capture-location" />
        </View>
      );
    }
    if (item.key === 'location' && item.action === 'maps_link') {
      // No listing to open yet: paste the Google Maps link right here, as on the website.
      return (
        <View style={styles.locCheck} testID="location-check-maps_link">
          <TextField
            hint={t('kvMapsLinkHelp')}
            accessibilityLabel={t('kvMapsLinkHelp')}
            value={mapsUrl}
            onChangeText={setMapsUrl}
            placeholder="https://maps.app.goo.gl/..."
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            testID="location-maps-url"
          />
          <Button size="sm" icon="pin" label={checkingMaps ? t('kvLocationChecking') : t('kvMapsLinkVerify')}
            disabled={checkingMaps || !mapsUrl.trim()} onPress={() => void checkMapsLink()} testID="location-check-run" />
          <FieldError testID="location-check-error">{mapsError}</FieldError>
        </View>
      );
    }
    if (item.key === 'location') {
      // An older server with no action: each listing verifies its own place, on its Location card
      // (the website's /provider/listings/:id#location).
      const first = listings.find((l) => !!l.id)?.id;
      if (!first) return null;
      return (
        <Button size="sm" icon="pin" go label={t('verifyLocationCta')}
          onPress={() => router.push(`/provider/listing-editor?id=${first}&section=location` as never)} testID="kyc-verify-location" />
      );
    }
    // A description, photos and prices are fixed on a listing: open the one that needs it.
    if (isFixPart(item.key) && !item.action) {
      const part = item.key;
      const target = fixListingId(part, listings);
      if (target) {
        return (
          <Press
            accessibilityRole="link"
            onPress={() => router.push(`/provider/listing-editor?id=${target}&section=${FIX_SECTION[part]}` as never)}
            style={styles.fixLink}
            testID={`kyc-fix-${part}`}
          >
            <AgText variant="buttonSmall" color={c.r}>{t(`kvFix_${part}`)}</AgText>
            <Icon name="arrowne" size={14} color={c.r} />
          </Press>
        );
      }
    }
    return <AgText variant="small">{t('fixInListing')}</AgText>;
  };

  // ── what the page shows ──
  const kycRows = profile?.checklist.filter((row) => row.kind === 'kyc') ?? [];
  const docsByType = new Map<string, KycDocDTO>((profile?.documents ?? []).map((d) => [d.doc_type, d]));
  // Required documents first (the website's list), then the optional ones the app also takes,
  // then anything stored that the checklist no longer names.
  const items: DocItem[] = [
    ...kycRows.filter((row) => row.required),
    ...kycRows.filter((row) => !row.required),
  ].map((row) => ({
    key: row.key,
    label: row.label,
    required: row.required,
    state: row.state,
    video: row.media === 'video',
    doc: docsByType.get(row.key),
  }));
  for (const doc of profile?.documents ?? []) {
    if (items.some((i) => i.key === doc.doc_type)) continue;
    items.push({
      key: doc.doc_type,
      label: docLabel(doc.doc_type),
      required: false,
      state: doc.status === 'approved' ? 'done' : doc.status === 'rejected' ? 'rejected' : 'in_review',
      video: false,
      doc,
    });
  }
  const required = items.filter((i) => i.required);
  const allDone = required.length > 0 && required.every((i) => i.state === 'done');
  const profileRows = profile?.checklist.filter((row) => row.kind === 'profile') ?? [];
  // Before the list loads, count what this type is asked for: homestays and drivers send 3 papers,
  // guides, cafés and shops 2 (the website's fallback, backend lib/kycRequirements).
  const businessType = profile?.business_type ?? state.provider?.role;
  const thingsCount = required.length || (businessType === 'homestay' || businessType === 'driver' ? 3 : 2);

  let content: React.ReactNode;
  if (loading) {
    content = (
      <Box testID="kyc-loading">
        <AgText variant="small">{t('kvLoading')}</AgText>
      </Box>
    );
  } else if (!usingApi || !state.signedIn) {
    content = (
      <Box>
        <AgText variant="small">{t('listingsNeedAccount')}</AgText>
      </Box>
    );
  } else if (loadError && loadError.status !== 404) {
    content = (
      <Box tone="blush" testID="kyc-load-error">
        <FieldError>{loadError.message}</FieldError>
        <Button size="sm" label={t('retry')} onPress={() => void loadInitial()} testID="kyc-retry" />
      </Box>
    );
  } else if (!profile) {
    // 404 is the honest answer for someone who has not finished registering, not a failure.
    content = (
      <Box testID="kyc-not-active">
        <AgText variant="small">{t('kvNotActiveYet')}</AgText>
      </Box>
    );
  } else {
    content = (
      <>
        <Box testID="kyc-section">
          <AgText variant="boxTitle" accessibilityRole="header">{t('kvBoxTitle')}</AgText>
          <FieldError testID="kyc-error">{error}</FieldError>
          {/* What the upload takes, before a host picks a file (the server's own limits). */}
          <AgText variant="small" testID="kyc-docs-help">{t('kvHelp')}</AgText>
          <ReviewBanner status={profile.verification?.status} allDone={allDone} />
          <View testID="kyc-docs">
            {items.length === 0 ? <AgText variant="small">{t('kycAllDone')}</AgText> : null}
            {items.map((item, index) => {
              const meta = STATE_META[item.state];
              const busy = busyDoc === item.key;
              const pct = progress[item.key];
              const uploading = busy && pct !== undefined;
              const submitted = item.state === 'in_review' && !!item.doc && !busy;
              const kind = captureKind(item.key);
              const verb = busy ? (uploading && pct >= 100 ? t('kvSaving') : t('kvUploading')) : item.state === 'missing' ? t('uploadDocument') : t('kvReplace');
              const a11y = busy
                ? t('kvUploadingA11y', { label: item.label })
                : item.state === 'missing'
                  ? t('kvUploadA11y', { label: item.label })
                  : t('kvReplaceA11y', { label: item.label });
              return (
                <View key={item.key} style={[styles.docRow, index === 0 && styles.docRowFirst]} testID={`kyc-doc-${item.key}`}>
                  <View style={styles.docTop}>
                    <View style={styles.who}>
                      <DocThumb doc={item.doc} local={local[item.key]} video={item.video}
                        verified={item.state === 'done'} label={item.label} />
                      <View style={styles.whoText}>
                        <AgText variant="body" style={styles.docName}>
                          {item.label}
                          {item.required ? null : <AgText variant="small">{`  ${t('optionalDoc')}`}</AgText>}
                        </AgText>
                        {/* While it uploads the button says so; otherwise where the check is. */}
                        {busy ? null : (
                          <Status tone={meta.tone} testID={`kyc-doc-state-${item.key}`}>
                            {item.state === 'done' ? `✓ ${t(meta.label)}` : t(meta.label)}
                          </Status>
                        )}
                        {/* A captured document says what to capture until it is in. */}
                        {kind && (item.state === 'missing' || item.state === 'rejected') && !busy ? (
                          <AgText variant="hint" style={{ marginTop: 2 }}>{hintFor(item.key, kind)}</AgText>
                        ) : null}
                      </View>
                    </View>
                    <View style={styles.acts}>
                      {/* Sent and waiting on the team: a Submitted tag, Replace stays as a quiet link. */}
                      {submitted ? (
                        <Status tone="info" testID={`kyc-doc-submitted-${item.key}`}>{`✓ ${t('kvSubmitted')}`}</Status>
                      ) : null}
                      <Button
                        size="sm"
                        variant={submitted ? 'text' : 'std'}
                        icon="download"
                        label={verb}
                        accessibilityLabel={a11y}
                        // One document at a time, so each upload finishes before the next.
                        disabled={busyDoc !== null}
                        onPress={() => start(item.key, item.label)}
                        testID={`kyc-doc-upload-${item.key}`}
                      />
                      {/* A verified document stays: removing it would take a live business off verified. */}
                      {item.doc && item.state !== 'done' ? (
                        <Press
                          accessibilityRole="button"
                          accessibilityLabel={t('kvRemoveA11y', { label: item.label })}
                          disabled={busyDoc !== null}
                          onPress={() => void remove(item.key)}
                          style={[styles.removeBtn, busyDoc !== null && { opacity: 0.45 }]}
                          testID={`kyc-doc-remove-${item.key}`}
                        >
                          <AgText variant="buttonSmall" color={c.fail}>{t('kvRemove')}</AgText>
                        </Press>
                      ) : null}
                    </View>
                  </View>
                  {/* While it uploads, the bar says how far (the website's per-file progress). */}
                  {uploading ? (
                    <PctBar pct={pct} label={t('kvUploadingA11y', { label: item.label })} testID={`kyc-doc-progress-${item.key}`} />
                  ) : null}
                  {item.state === 'rejected' && item.doc?.rejection_reason ? (
                    <AgText variant="small" color={c.fail}>
                      {t('kvRejectionReason', { reason: item.doc.rejection_reason })}
                    </AgText>
                  ) : null}
                </View>
              );
            })}
          </View>
        </Box>

        {/* The app keeps the listing checklist here (the website shows it on each listing's page). */}
        {profileRows.length > 0 ? (
          <Box testID="kyc-completion">
            <AgText variant="boxTitle" accessibilityRole="header">{t('kvVerifyProgress')}</AgText>
            <PctBar pct={profile.completion_percent} label={t('kvVerifyProgress')} />
            <AgText variant="small">{t('kvCompleteListing')}</AgText>
            <View style={{ gap: 6 }}>
              {profileRows.map((item) => {
                const done = item.state === 'done';
                return (
                  <View key={`${item.kind}:${item.key}`} style={styles.dotRow} testID={`kyc-check-${item.key}`}>
                    <View style={[styles.dot, done && styles.dotDone]}>
                      {done ? <Icon name="check" size={13} color={c.ok} /> : <AgText variant="tag" color={c.r}>•</AgText>}
                    </View>
                    <View style={styles.whoText}>
                      <AgText variant="body" style={[styles.dotLabel, done && styles.dotLabelDone]}>{item.label}</AgText>
                      {done ? null : fixFor(item)}
                    </View>
                  </View>
                );
              })}
            </View>
          </Box>
        ) : null}

        <AgText variant="hint">{t('kycPrivacyNote')}</AgText>
      </>
    );
  }

  return (
    <Screen>
      <ScreenHeader />
      <Body padded={false} contentContainerStyle={styles.page} testID="kyc-page">
        <PageHead title={t('kvDocsTitle', { count: thingsCount })} sub={t('kvDocsSub')} />
        {content}
        {/* The website's Documents screen ends with the feedback form for the aangan team. */}
        <HostFeedbackCard />
      </Body>

      <AgSheet visible={chooser !== null} onClose={() => setChooser(null)} title={chooser?.label} testID="kyc-capture-sheet">
        {chooser ? (
          <View style={{ gap: 10, paddingBottom: 6 }}>
            <AgText variant="small">{hintFor(chooser.docType, chooser.kind)}</AgText>
            {(['camera', 'library'] as const).map((source) => (
              <Button
                key={source}
                block
                center
                variant={source === 'camera' ? 'primary' : 'std'}
                label={
                  source === 'camera'
                    ? chooser.kind === 'video'
                      ? t('kycRecordVideo')
                      : chooser.kind === 'photo'
                        ? t('kycTakePhoto')
                        : t('kycTakeSelfie')
                    : chooser.kind === 'video'
                      ? t('kycChooseVideo')
                      : t('kycChoosePhoto')
                }
                onPress={() => {
                  const pending = chooser;
                  setChooser(null);
                  void upload(pending.docType, source);
                }}
                testID={`kyc-capture-${source}`}
              />
            ))}
          </View>
        ) : null}
      </AgSheet>
    </Screen>
  );
}

/** `driving_license` → "Driving license". The server sends labels for checklist rows but not
 *  for stored documents, so this is the fallback for those. */
function docLabel(docType: string): string {
  return docType.replace(/_/g, ' ').replace(/^./, (ch) => ch.toUpperCase());
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  page: { gap: 16, paddingTop: 4, paddingBottom: 28, paddingHorizontal: 16 },
  // .ag-host-docrow
  docRow: { gap: 8, paddingVertical: 10, borderTopWidth: 1, borderTopColor: c.warmline },
  docRowFirst: { borderTopWidth: 0, paddingTop: 0 },
  docTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minWidth: 0 },
  whoText: { flex: 1, minWidth: 0, gap: 4 },
  docName: { fontSize: 16, lineHeight: 24, color: c.inkStrong },
  acts: { flexShrink: 0, alignItems: 'flex-end', gap: 6 },
  removeBtn: { minHeight: 44, paddingHorizontal: 6, justifyContent: 'center' },
  // .ag-host-dots
  dotRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  dot: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: c.rTint },
  dotDone: { backgroundColor: c.okBg },
  dotLabel: { fontSize: 16, lineHeight: 24, color: c.ink7 },
  dotLabelDone: { color: c.inkMuted, textDecorationLine: 'line-through' },
  // The website's LocationCheck panel and .ag-host-fix link.
  locCheck: { gap: 8, marginTop: 4, padding: 12, borderRadius: 18, borderWidth: 1, borderColor: c.warmline, backgroundColor: c.surface },
  fixLink: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, minHeight: 44 },
});
