import React, { useCallback, useEffect, useState } from 'react';
import { ArrowsClockwise, Trash } from 'phosphor-react-native';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ApiError } from '@/api/client';
import {
  deleteKycDocument,
  providerProfile,
  uploadKycDocument,
  uploadKycVideo,
  verifyLiveLocation,
} from '@/api/endpoints';
import type { KycDocDTO, ProviderProfileDTO } from '@/api/types';
import {
  Badge,
  Body,
  Card,
  ProgressBar,
  Screen,
  ScreenHeader,
  Sheet,
  Slab,
  Touch,
  Txt,
} from '@/components';
import { kycDocLabel, kycStateLabel } from '@/lib/kycLabels';
import { PickCancelled, pickDocument, pickImage, pickVideo, type CaptureSource } from '@/media/pick';
import { captureLivePosition } from '@/location/live';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { useRouter } from 'expo-router';
import type { StringKey } from '@/i18n';
import { button as buttonSize, colors, radius, touch } from '@/theme';

/**
 * P10 · VERIFICATION — the KYC checklist, uploadable from the phone.
 *
 * Which documents are required depends on the business type, and that matrix lives server-side
 * (KYC_REQUIREMENTS). The checklist is therefore read from /providers/me/profile rather than
 * hardcoded here — a driver needs Aadhaar, a licence, an RC and a plate photo; a homestay needs property proof
 * and a tourism registration. Duplicating that list on the client is how the two drift apart.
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

export default function ProviderKyc() {
  const { t } = useI18n();
  const router = useRouter();
  const { state, usingApi } = useStore();

  const [profile, setProfile] = useState<ProviderProfileDTO | null>(null);
  const [loading, setLoading] = useState(usingApi && state.signedIn);
  const [error, setError] = useState<string | null>(null);
  const [busyDoc, setBusyDoc] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [chooser, setChooser] = useState<{ docType: string; kind: CaptureKind } | null>(null);

  const load = useCallback(async () => {
    if (!usingApi || !state.signedIn) {
      setLoading(false);
      return;
    }
    try {
      setProfile(await providerProfile());
      setError(null);
    } catch (err) {
      // 404 is the honest answer for someone who has not finished registering, not a failure.
      if (err instanceof ApiError && err.status === 404) setProfile(null);
      else setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [usingApi, state.signedIn]);

  useEffect(() => {
    void load();
  }, [load]);

  const captureKind = (docType: string): CaptureKind | null => {
    if (profile?.checklist.some((c) => c.key === docType && c.media === 'video')) return 'video';
    if (SELFIE_DOCS.has(docType)) return 'selfie';
    return PLACE_PHOTO_DOCS.has(docType) ? 'photo' : null;
  };

  const hintFor = (docType: string, kind: CaptureKind): string => t(DOC_HINT[docType] ?? GENERIC_HINT[kind]);

  /** Documents go straight to the file picker; the selfie and the video ask camera or gallery. */
  const start = (docType: string) => {
    const kind = captureKind(docType);
    if (kind) setChooser({ docType, kind });
    else void upload(docType);
  };

  const upload = async (docType: string, source?: CaptureSource) => {
    setError(null);
    try {
      const kind = captureKind(docType);
      if (kind === 'video') {
        const video = await pickVideo(source ?? 'camera');
        setBusyDoc(docType);
        await uploadKycVideo({
          doc_type: docType,
          video: video.blob,
          contentType: video.mime,
          filename: video.filename,
        });
      } else {
        const file =
          kind === 'selfie' || kind === 'photo'
            ? await pickImage({ source: source ?? 'camera', facing: kind === 'selfie' ? 'front' : 'back' })
            : await pickDocument();
        setBusyDoc(docType);
        await uploadKycDocument({ doc_type: docType, file: file.dataUrl, filename: file.filename });
      }
      await load();
    } catch (err) {
      if (err instanceof PickCancelled) return;
      // 503 means object storage is down. That is not the provider's document being rejected,
      // and saying so stops them re-scanning a perfectly good file three times.
      if (err instanceof ApiError && err.status === 503) setError(t('kycStorageDown'));
      else setError((err as Error).message);
    } finally {
      setBusyDoc(null);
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
    setBusyDoc(docType);
    try {
      await deleteKycDocument(docType);
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyDoc(null);
    }
  };

  if (loading) {
    return (
      <Screen>
        <ScreenHeader title={t('fieldVerification')} />
        <View style={styles.centre}>
          <ActivityIndicator color={colors.green} />
        </View>
      </Screen>
    );
  }

  if (!profile) {
    return (
      <Screen>
        <ScreenHeader title={t('fieldVerification')} />
        <Body>
          <Card style={styles.empty}>
            <Txt size={13} lineHeight={20} color={colors.textMuted} center>
              {usingApi && state.signedIn ? t('kycNeedsActiveProvider') : t('listingsNeedAccount')}
            </Txt>
          </Card>
        </Body>
      </Screen>
    );
  }

  // The checklist covers the whole profile (photos, description, price); the documents are the
  // part this screen can act on, so they lead and the rest is shown as remaining work.
  const docsByType = new Map<string, KycDocDTO>(profile.documents.map((d) => [d.doc_type, d]));
  const outstanding = profile.checklist.filter((c) => c.state !== 'done');
  // The server labels every document its checklist asks for ("PAN card", not "Pan"); the
  // title-cased key is only for a stored type the checklist no longer mentions.
  const labelByType = new Map(
    profile.checklist.filter((c) => c.kind === 'kyc').map((c) => [c.key, c.label] as const)
  );

  return (
    <Screen>
      <ScreenHeader title={t('fieldVerification')} />
      <Body bottomPad={28} contentContainerStyle={{ gap: 12, paddingTop: 8 }}>
        <Card style={styles.progressCard}>
          <View style={styles.progressTop}>
            <Txt font="bodyBold" size={13} style={{ flex: 1 }}>
              {t('kycProgress')}
            </Txt>
            <Txt font="displayBlack" size={17} color={colors.green}>
              {profile.completion_percent}%
            </Txt>
          </View>
          <View style={{ marginTop: 9 }}>
            <ProgressBar value={profile.completion_percent / 100} />
          </View>
          <Txt size={11.5} color={colors.textMuted} style={{ marginTop: 8 }}>
            {t('kycStatusLabel')}: {kycStateLabel(t, profile.kyc_status)}
          </Txt>
        </Card>

        <Slab>{t('kycDocuments')}</Slab>

        {profile.documents.length === 0 && outstanding.length === 0 ? (
          <Card style={styles.empty}>
            <Txt size={13} color={colors.textMuted} center>
              {t('kycAllDone')}
            </Txt>
          </Card>
        ) : null}

        {/* Documents already uploaded, with whatever the reviewer said about them. */}
        {profile.documents.map((doc) => (
          <Card key={doc.id} style={styles.docRow}>
            <View style={{ flex: 1 }}>
              <Txt font="bodySemi" size={13}>
                {labelByType.get(doc.doc_type) ?? docLabel(doc.doc_type)}
              </Txt>
              {doc.rejection_reason ? (
                <Txt size={11.5} lineHeight={17} color={colors.danger} style={{ marginTop: 3 }}>
                  {doc.rejection_reason}
                </Txt>
              ) : null}
            </View>
            <Badge label={kycDocLabel(t, doc.status)} />
            <Touch
              accessibilityRole="button"
              accessibilityLabel={t('replaceDocument')}
              disabled={busyDoc === doc.doc_type}
              onPress={() => start(doc.doc_type)}
              style={styles.iconBtn}
            >
              {busyDoc === doc.doc_type ? (
                <ActivityIndicator size="small" color={colors.green} />
              ) : (
                <ArrowsClockwise size={15} color={colors.text} />
              )}
            </Touch>
            <Touch
              accessibilityRole="button"
              accessibilityLabel={t('removeDocument')}
              disabled={busyDoc === doc.doc_type}
              onPress={() => remove(doc.doc_type)}
              style={styles.iconBtn}
            >
              <Trash size={15} color={colors.danger} />
            </Touch>
          </Card>
        ))}

        {/* Everything still missing. Checklist ids that name a document are uploadable here. */}
        {outstanding.map((item) => {
          // A 'kyc' row's key is the doc_type itself; a 'profile' row is a completeness item
          // (photo, description, price) fixed in the listing editor rather than uploaded here.
          const docType = item.kind === 'kyc' ? item.key : null;
          if (docType && docsByType.has(docType)) return null;
          return (
            <Card key={`${item.kind}:${item.key}`} style={styles.docRow}>
              <View style={{ flex: 1 }}>
                <Txt font="bodySemi" size={13} color={colors.textBody}>
                  {item.label}
                </Txt>
                {docType && captureKind(docType) ? (
                  <Txt size={11} lineHeight={16} color={colors.textMuted} style={{ marginTop: 3 }}>
                    {hintFor(docType, captureKind(docType)!)}
                  </Txt>
                ) : null}
                {item.key === 'location' && item.listing_id ? (
                  <Txt size={11} lineHeight={16} color={colors.textMuted} style={{ marginTop: 3 }}>
                    {t('lvIntro')}
                  </Txt>
                ) : item.key === 'location' && item.action === 'live_capture' ? (
                  <Txt size={11} lineHeight={16} color={colors.textMuted} style={{ marginTop: 3 }}>
                    {t('kycLocationLiveHint')}
                  </Txt>
                ) : null}
              </View>
              {item.required ? null : (
                <Txt size={10.5} color={colors.textFaint}>
                  {t('optionalDoc')}
                </Txt>
              )}
              {docType ? (
                <Touch
                  accessibilityRole="button"
                  disabled={busyDoc === docType}
                  onPress={() => start(docType)}
                  style={styles.uploadBtn}
                >
                  {busyDoc === docType ? (
                    <ActivityIndicator size="small" color={colors.cream} />
                  ) : (
                    <Txt font="bodyBold" size={11.5} color={colors.cream}>
                      {t('uploadDocument')}
                    </Txt>
                  )}
                </Touch>
              ) : (
                // Profile completeness items (a photo, a price) are fixed in the listing editor,
                // not here — pointing at an upload button they cannot use would be worse. The map
                // check is the exception: it is done by pasting a Google Maps link, which lives on
                // the Edit business screen, so it gets a way straight there. Since 2026-11-26 each
                // listing verifies its own place: a row naming `listing_id` opens that listing's
                // Location card (its link, the phone, or both).
                item.key === 'location' && item.listing_id ? (
                  <Touch
                    accessibilityRole="button"
                    onPress={() => router.push(`/provider/listing-editor?id=${item.listing_id}&section=location` as never)}
                    style={styles.uploadBtn}
                    testID="kyc-fix-location"
                  >
                    <Txt font="bodyBold" size={buttonSize.small.font} color={colors.cream}>
                      {t('lvVerify')}
                    </Txt>
                  </Touch>
                ) : item.key === 'location' && item.action === 'live_capture' ? (
                  <Touch
                    accessibilityRole="button"
                    disabled={capturing}
                    onPress={() => void captureLocation()}
                    style={styles.uploadBtn}
                  >
                    {capturing ? (
                      <ActivityIndicator size="small" color={colors.cream} />
                    ) : (
                      <Txt font="bodyBold" size={11.5} color={colors.cream}>
                        {t('captureLocationCta')}
                      </Txt>
                    )}
                  </Touch>
                ) : item.key === 'location' ? (
                  <Touch
                    accessibilityRole="button"
                    onPress={() => router.push('/provider/edit' as never)}
                    style={styles.uploadBtn}
                  >
                    <Txt font="bodyBold" size={buttonSize.small.font} color={colors.cream}>
                      {t('verifyLocationCta')}
                    </Txt>
                  </Touch>
                ) : (
                  <Txt size={11} color={colors.textFaint}>
                    {t('fixInListing')}
                  </Txt>
                )
              )}
            </Card>
          );
        })}

        {busyDoc && captureKind(busyDoc) === 'video' ? (
          <Txt size={12} lineHeight={17} color={colors.textMuted}>
            {t('kycUploadingVideo')}
          </Txt>
        ) : null}

        {error ? (
          <Txt size={12.5} lineHeight={18} color={colors.danger} style={{ marginTop: 4 }}>
            {error}
          </Txt>
        ) : null}

        <Txt size={11} lineHeight={17} color={colors.textFaint} style={{ marginTop: 6 }}>
          {t('kycPrivacyNote')}
        </Txt>
      </Body>

      <Sheet visible={chooser !== null} onClose={() => setChooser(null)} title={chooser ? labelByType.get(chooser.docType) : undefined}>
        {chooser ? (
          <View style={{ gap: 10, paddingBottom: 6 }}>
            <Txt size={12.5} lineHeight={18} color={colors.textMuted}>
              {hintFor(chooser.docType, chooser.kind)}
            </Txt>
            {(['camera', 'library'] as const).map((source) => (
              <Touch
                key={source}
                accessibilityRole="button"
                onPress={() => {
                  const pending = chooser;
                  setChooser(null);
                  void upload(pending.docType, source);
                }}
                style={source === 'camera' ? styles.uploadBtnWide : styles.altBtnWide}
              >
                <Txt font="bodyBold" size={buttonSize.main.font} color={source === 'camera' ? colors.cream : colors.text}>
                  {source === 'camera'
                    ? chooser.kind === 'video'
                      ? t('kycRecordVideo')
                      : chooser.kind === 'photo'
                        ? t('kycTakePhoto')
                        : t('kycTakeSelfie')
                    : chooser.kind === 'video'
                      ? t('kycChooseVideo')
                      : t('kycChoosePhoto')}
                </Txt>
              </Touch>
            ))}
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}

/** `driving_license` → "Driving license". The server sends labels for checklist rows but not
 *  for stored documents, so this is the fallback for those. */
function docLabel(docType: string): string {
  return docType.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
}

const styles = StyleSheet.create({
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { padding: 20, marginTop: 8 },
  progressCard: { paddingHorizontal: 15, paddingVertical: 14 },
  progressTop: { flexDirection: 'row', alignItems: 'baseline' },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  iconBtn: {
    width: touch,
    height: touch,
    borderRadius: radius.tile,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  uploadBtnWide: {
    backgroundColor: colors.button,
    borderRadius: radius.chip,
    minHeight: buttonSize.main.height,
    alignItems: 'center',
    justifyContent: 'center',
  },
  altBtnWide: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.chip,
    minHeight: buttonSize.main.height,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadBtn: {
    backgroundColor: colors.button,
    borderRadius: radius.chip,
    paddingHorizontal: buttonSize.small.padX,
    minHeight: buttonSize.small.height,
    justifyContent: 'center',
  },
});
