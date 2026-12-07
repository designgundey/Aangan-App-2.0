import React, { useEffect, useState } from 'react';
import { View } from 'react-native';

import { AgText, Button, FieldError, Status } from '@/ag';
import { providerProfile, uploadKycDocument } from '@/api/endpoints';
import type { KycDocDTO } from '@/api/types';
import { useI18n } from '@/i18n';
import { PickCancelled, pickDocument } from '@/media/pick';

const DOC_TYPE = 'driving_license';

/**
 * A photo or PDF of the driving licence, next to the licence number on a car's listing, as the
 * website's components/provider/LicenceUpload.tsx. It is the same Verification document as on the
 * Documents screen (doc_type driving_license), so uploading here or there is one and the same file.
 */
export function LicenceUpload() {
  const { t } = useI18n();
  const [doc, setDoc] = useState<KycDocDTO | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    // No profile yet (404) or a failed load just leaves the button as "Upload".
    providerProfile()
      .then((p) => setDoc(p.documents.find((d) => d.doc_type === DOC_TYPE) ?? null))
      .catch(() => {});
  }, []);

  const pick = async () => {
    setErr(null);
    try {
      const file = await pickDocument();
      setBusy(true);
      setDoc(await uploadKycDocument({ doc_type: DOC_TYPE, file: file.dataUrl, filename: file.filename }));
    } catch (e) {
      if (!(e instanceof PickCancelled)) setErr((e as Error)?.message || t('kvUploadFailed'));
    } finally {
      setBusy(false);
    }
  };

  const status = doc?.status;
  const tone = status === 'approved' ? 'ok' : status === 'rejected' ? 'no' : 'pending';
  const label = status === 'approved' ? t('kvVerified') : status === 'rejected' ? t('kvRejected') : t('kvInReview');

  return (
    <View style={{ gap: 6 }} testID="profile-licence-upload">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <Button
          size="sm"
          icon="download"
          label={busy ? t('kvUploading') : doc ? t('h3LicenceReplace') : t('h3LicenceUpload')}
          accessibilityLabel={t('h3LicenceUpload')}
          disabled={busy}
          onPress={() => void pick()}
          testID="listing-licence-upload"
        />
        {doc ? <Status tone={tone}>{label}</Status> : null}
      </View>
      <AgText variant="small">{t('h3LicenceHint')}</AgText>
      <FieldError>{err}</FieldError>
    </View>
  );
}
