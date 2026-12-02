import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AgSheet, AgText, Button, FieldError, Icon, Option, TextArea, useAg, useAgStyles, type Ag } from '@/ag';
import { useI18n } from '@/i18n';
import type { Booking } from '@/state/store';

import { HOST_REASONS, REASON_LABEL } from './bookingStage';

/**
 * The host's side of the website's cancel sheet (frontend/src/components/CancelSheet.tsx, modes
 * `host_decline` and `host_cancel`): pick a reason, add a note, read what happens next, then
 * decline or cancel. `onSubmit` does the call; its error shows here and the sheet stays open.
 */
export function HostCancelSheet({
  booking: b,
  visible,
  mode,
  onSubmit,
  onClose,
}: {
  booking: Booking;
  visible: boolean;
  mode: 'host_decline' | 'host_cancel';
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

  const decline = mode === 'host_decline';
  const title = decline ? t('agBkCxHDecline') : t('agBkCxHHost');
  const info = decline ? t('agBkCxIDecline') : t('agBkCxIHost');
  const go = decline ? t('agBkCxDoDecline') : t('agBkCxGo');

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
          <Button variant="stop" label={busy ? t('agBkLoading') : go} disabled={busy} onPress={() => void submit()} testID={`booking-cancel-yes-${b.id}`} />
          <Button label={t('agBkCxKeep')} disabled={busy} onPress={onClose} testID="cancel-keep" />
        </View>
      }
    >
      <View style={{ gap: 12 }}>
        <AgText variant="small">{b.title}{b.dates ? ` · ${b.dates}` : ''}</AgText>
        <View accessibilityRole="radiogroup" accessibilityLabel={title} style={{ gap: 8 }}>
          {HOST_REASONS.map((r) => (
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
        <View style={styles.info} testID="cancel-info">
          <Icon name="check" size={18} color={c.ok} />
          <AgText variant="small" color={c.ink7} style={{ flex: 1 }}>{info}</AgText>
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
