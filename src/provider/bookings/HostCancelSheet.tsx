import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AgSheet, AgText, Button, FieldError, Icon, Option, TextArea, useAg, useAgStyles, type Ag } from '@/ag';
import { useI18n } from '@/i18n';
import { GUEST_REASONS, HOST_REASONS, REASON_LABEL } from './bookingStage';

export type CancelMode = 'host_decline' | 'host_cancel' | 'guest_withdraw' | 'guest_cancel' | 'guest_request';

/**
 * The website's cancel sheet (frontend/src/components/CancelSheet.tsx), for both sides: the host
 * declines or cancels (`host_decline`, `host_cancel`); the traveller withdraws a request, cancels an
 * accepted one, or asks the host to cancel a confirmed one (`guest_*`). Pick a reason, add a note,
 * read what happens next (with the late warning under 24 hours), then go. `onSubmit` does the call;
 * its error shows here and the sheet stays open.
 */
export function HostCancelSheet({
  booking: b,
  visible,
  mode,
  late = false,
  submitTestID,
  onSubmit,
  onClose,
}: {
  booking: { id: string; title: string; dates?: string };
  visible: boolean;
  mode: CancelMode;
  /** Under 24 hours before the trip (a traveller's cancel counts as late). */
  late?: boolean;
  submitTestID?: string;
  onSubmit: (reason: string, note: string) => Promise<void>;
  onClose: () => void;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Each opening starts blank, as the website's sheet (it mounts afresh).
  useEffect(() => {
    if (!visible) return;
    setReason('');
    setNote('');
    setErr(null);
    setBusy(false);
  }, [visible]);

  const host = mode === 'host_decline' || mode === 'host_cancel';
  const reasons = host ? HOST_REASONS : GUEST_REASONS;
  const warn = late && (mode === 'guest_request' || mode === 'guest_cancel');
  const title = mode === 'host_decline' ? t('agBkCxHDecline') : mode === 'host_cancel' ? t('agBkCxHHost') : t('agBkCxHGuest');
  const info = mode === 'host_decline' ? t('agBkCxIDecline')
    : mode === 'host_cancel' ? t('agBkCxIHost')
    : mode === 'guest_withdraw' ? t('agBkCxIPre')
    : mode === 'guest_cancel' ? t('agBkCxIAccepted')
    : t('agBkCxIPost');
  const go = mode === 'host_decline' ? t('agBkCxDoDecline') : mode === 'guest_request' ? t('agBkCxDoSend') : t('agBkCxGo');

  const submit = async () => {
    if (busy) return;
    if (!reason) {
      setErr(t('agBkCxPick'));
      return;
    }
    setErr(null);
    setBusy(true);
    try {
      await onSubmit(reason, note.trim());
    } catch (e) {
      setErr((e as Error)?.message || t('agBkCxFailed'));
      setBusy(false);
    }
  };

  return (
    <AgSheet
      visible={visible}
      onClose={busy ? undefined : onClose}
      title={title}
      testID={`cancel-sheet-${b.id}`}
      footer={
        <View style={styles.btns}>
          <Button variant="stop" label={busy ? t('agBkLoading') : go} disabled={busy} onPress={() => void submit()} testID={submitTestID ?? `booking-cancel-yes-${b.id}`} />
          <Button label={t('agBkCxKeep')} disabled={busy} onPress={onClose} testID="cancel-keep" />
        </View>
      }
    >
      <View style={{ gap: 12 }}>
        <AgText variant="small">{b.title}{b.dates ? ` · ${b.dates}` : ''}</AgText>
        <View accessibilityRole="radiogroup" accessibilityLabel={title} style={{ gap: 8 }}>
          {reasons.map((r) => (
            <Option
              key={r}
              on={reason === r}
              title={t(REASON_LABEL[r])}
              onPress={() => {
                setReason(r);
                setErr(null);
              }}
              testID={`cancel-reason-${r}`}
            />
          ))}
        </View>
        <TextArea label={t('agBkCxNote')} value={note} onChangeText={setNote} maxLength={200} numberOfLines={2} testID="cancel-note" />
        <View style={[styles.info, warn && { backgroundColor: c.pendingBg }]} testID="cancel-info">
          <Icon name={warn ? 'bell' : 'check'} size={18} color={warn ? c.pending : c.ok} />
          <AgText variant="small" color={c.ink7} style={{ flex: 1 }}>
            {info}
            {warn ? <AgText variant="small" color={c.inkStrong} style={{ fontFamily: 'NotoSans_500Medium' }}>{`
${t('agBkCxLateWarn')}`}</AgText> : null}
          </AgText>
        </View>
        <FieldError testID="cancel-error">{err}</FieldError>
      </View>
    </AgSheet>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  // .ag-cx-info: a soft line with a green tick.
  info: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14, backgroundColor: c.soft },
  // .ag-cx-btns
  btns: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
