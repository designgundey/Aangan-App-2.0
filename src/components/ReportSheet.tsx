import React, { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { ApiError } from '@/api/client';
import { blockUser, reportContent, type ReportReason } from '@/api/endpoints';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n/strings';
import { radius } from '@/theme';

import { Sheet } from './Sheet';
import { Slab, Txt } from './Txt';
import { FilterPill, PrimaryButton, SecondaryButton } from './ui';
import { useToast } from './Toast';
import { useAgStyles, useAg, type Ag } from '@/ag';

const REASONS: { id: ReportReason; label: StringKey }[] = [
  { id: 'fake', label: 'reportReasonFake' },
  { id: 'offensive', label: 'reportReasonOffensive' },
  { id: 'unsafe', label: 'reportReasonUnsafe' },
  { id: 'spam', label: 'reportReasonSpam' },
  { id: 'other', label: 'reportReasonOther' },
];
const MAX_DETAILS = 1000;

export type ReportTarget =
  | { type: 'listing'; id: string }
  | { type: 'review' | 'post' | 'plan'; id: string; authorId: string; authorName: string };

/**
 * Report a listing or a review, and for a review, block the person who wrote it. App Store and
 * Google Play both require this for content people post. Reports go to the aangan team; a block
 * hides that person's reviews from this account straight away.
 */
export function ReportSheet({
  target,
  onClose,
  onBlocked,
  onNeedsAccount,
}: {
  target: ReportTarget | null;
  onClose: () => void;
  /** After a block, so the screen can reload its reviews without that person's. */
  onBlocked?: () => void;
  onNeedsAccount?: () => void;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const toast = useToast();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState<'report' | 'block' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setReason(null);
    setDetails('');
    setError(null);
    onClose();
  };

  const fail = (err: unknown) => {
    if (err instanceof ApiError && err.isAuth) {
      close();
      onNeedsAccount?.();
      return;
    }
    setError((err as Error).message);
  };

  const submit = async () => {
    if (!target || !reason || busy) return;
    setBusy('report');
    setError(null);
    try {
      await reportContent({ target_type: target.type, target_id: target.id, reason, details: details.trim() || undefined });
      toast.success(t('reportSent'));
      close();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  };

  const block = async () => {
    if (!target || target.type === 'listing' || busy) return;
    setBusy('block');
    setError(null);
    try {
      await blockUser(target.authorId);
      toast.success(t('blockDone', { name: target.authorName }));
      close();
      onBlocked?.();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Sheet
      visible={target !== null}
      onClose={close}
      title={target?.type === 'review' ? t('reportReviewTitle') : target?.type === 'post' ? t('reportPostTitle') : target?.type === 'plan' ? t('plReport') : t('reportListingTitle')}
      footer={
        <View style={styles.footer}>
          <SecondaryButton label={t('cancel')} onPress={close} style={{ flex: 1 }} />
          <PrimaryButton
            label={busy === 'report' ? t('reportSending') : t('reportSend')}
            disabled={!reason || busy !== null}
            onPress={() => void submit()}
            style={{ flex: 1.3 }}
          />
        </View>
      }
    >
      <View style={{ paddingTop: 6 }}>
        <Txt size={13} lineHeight={19} color={c.inkMuted}>
          {t('reportIntro')}
        </Txt>
        <Slab size={10} style={{ marginTop: 16 }}>
          {t('reportReasonLabel')}
        </Slab>
        <View style={styles.reasons}>
          {REASONS.map((r) => (
            <FilterPill key={r.id} label={t(r.label)} active={reason === r.id} onPress={() => setReason(r.id)} />
          ))}
        </View>
        <Slab size={10} style={{ marginTop: 16 }}>
          {t('reportDetailsLabel')}
        </Slab>
        <TextInput
          value={details}
          onChangeText={(v) => setDetails(v.slice(0, MAX_DETAILS))}
          placeholder={t('reportDetailsHint')}
          placeholderTextColor={c.inkFaint}
          accessibilityLabel={t('reportDetailsLabel')}
          multiline
          style={styles.input}
        />

        {target && target.type !== 'listing' ? (
          <View style={styles.blockBox}>
            <Txt size={12.5} lineHeight={18} color={c.inkMuted}>
              {t('blockExplain', { name: target.authorName })}
            </Txt>
            <SecondaryButton
              label={busy === 'block' ? t('blocking') : t('blockPerson', { name: target.authorName })}
              onPress={() => void block()}
              disabled={busy !== null}
              style={{ marginTop: 10 }}
            />
          </View>
        ) : null}

        {error ? (
          <Txt size={12} lineHeight={18} color={c.fail} style={{ marginTop: 10 }}>
            {error}
          </Txt>
        ) : null}
      </View>
    </Sheet>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  footer: { flexDirection: 'row', gap: 10 },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  input: {
    fontFamily: 'NotoSans_500Medium',
    fontSize: 14,
    color: c.inkStrong,
    marginTop: 6,
    minHeight: 70,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: c.hairline,
    backgroundColor: c.page,
    borderRadius: radius.tile,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  blockBox: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: c.hairline,
  },
});
