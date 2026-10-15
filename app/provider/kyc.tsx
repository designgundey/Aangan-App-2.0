import React, { useCallback, useEffect, useState } from 'react';
import { ArrowsClockwise, Trash } from 'phosphor-react-native';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ApiError } from '@/api/client';
import { deleteKycDocument, providerProfile, uploadKycDocument } from '@/api/endpoints';
import type { KycDocDTO, ProviderProfileDTO } from '@/api/types';
import {
  Badge,
  Body,
  Card,
  ProgressBar,
  Screen,
  ScreenHeader,
  Slab,
  Touch,
  Txt,
} from '@/components';
import { kycDocLabel, kycStateLabel } from '@/lib/kycLabels';
import { PickCancelled, pickDocument } from '@/media/pick';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors, radius } from '@/theme';

/**
 * P10 · VERIFICATION — the KYC checklist, uploadable from the phone.
 *
 * Which documents are required depends on the business type, and that matrix lives server-side
 * (KYC_REQUIREMENTS). The checklist is therefore read from /providers/me/profile rather than
 * hardcoded here — a driver needs a licence, an RC and a permit; a homestay needs property proof
 * and a tourism registration. Duplicating that list on the client is how the two drift apart.
 */
export default function ProviderKyc() {
  const { t } = useI18n();
  const { state, usingApi } = useStore();

  const [profile, setProfile] = useState<ProviderProfileDTO | null>(null);
  const [loading, setLoading] = useState(usingApi && state.signedIn);
  const [error, setError] = useState<string | null>(null);
  const [busyDoc, setBusyDoc] = useState<string | null>(null);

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

  const upload = async (docType: string) => {
    setError(null);
    try {
      const file = await pickDocument();
      setBusyDoc(docType);
      await uploadKycDocument({ doc_type: docType, file: file.dataUrl, filename: file.filename });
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
              onPress={() => upload(doc.doc_type)}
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
              <Txt font="bodySemi" size={13} style={{ flex: 1 }} color={colors.textBody}>
                {item.label}
              </Txt>
              {item.required ? null : (
                <Txt size={10.5} color={colors.textFaint}>
                  {t('optionalDoc')}
                </Txt>
              )}
              {docType ? (
                <Touch
                  accessibilityRole="button"
                  disabled={busyDoc === docType}
                  onPress={() => upload(docType)}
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
                // not here — pointing at an upload button they cannot use would be worse.
                <Txt size={11} color={colors.textFaint}>
                  {t('fixInListing')}
                </Txt>
              )}
            </Card>
          );
        })}

        {error ? (
          <Txt size={12.5} lineHeight={18} color={colors.danger} style={{ marginTop: 4 }}>
            {error}
          </Txt>
        ) : null}

        <Txt size={11} lineHeight={17} color={colors.textFaint} style={{ marginTop: 6 }}>
          {t('kycPrivacyNote')}
        </Txt>
      </Body>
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
    width: 34,
    height: 34,
    borderRadius: radius.tile,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  uploadBtn: {
    backgroundColor: colors.green,
    borderRadius: radius.chip,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
});
