import { CaretRight } from 'phosphor-react-native/src/icons/CaretRight';
import { ChatCircle } from 'phosphor-react-native/src/icons/ChatCircle';
import React, { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { AgSheet, AgText, Button, Icon, useAg, useAgStyles, type Ag } from '@/ag';
import { isApiEnabled } from '@/api/client';
import { myHostFeedback, sendHostFeedback, type HostFeedbackDTO } from '@/api/endpoints';
import { useI18n } from '@/i18n';
import { radius } from '@/theme';

import { Txt } from './Txt';
import { PrimaryButton, Touch } from './ui';

/**
 * A note from the host to the aangan team, with the status of the latest one — the website
 * dashboard's feedback form (frontend/src/pages/ProviderDashboard.tsx, POST /host-feedback).
 */
export function HostFeedbackCard() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const [feedback, setFeedback] = useState<HostFeedbackDTO[]>([]);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  // "Feedback sent" (website FeedbackSent): the form closes and a sheet says it went.
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!isApiEnabled()) return;
    const controller = new AbortController();
    myHostFeedback(controller.signal).then(setFeedback).catch(() => {});
    return () => controller.abort();
  }, []);

  const send = async () => {
    if (message.trim().length < 10) {
      setError(t('feedbackTooShort'));
      return;
    }
    setSending(true);
    setError(null);
    try {
      const item = await sendHostFeedback(message.trim());
      setFeedback((items) => [item, ...items]);
      setMessage('');
      setOpen(false);
      setSent(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  };

  const sentSheet = (
    <AgSheet visible={sent} onClose={() => setSent(false)} testID="host-feedback-sent">
      <View style={styles.done} accessibilityRole="alert">
        <View style={[styles.tick, { backgroundColor: c.okBg }]}>
          <Icon name="check" size={32} color={c.ok} />
        </View>
        <AgText variant="section" accessibilityRole="header">{t('agBkFeedbackSent')}</AgText>
        <AgText variant="lead" style={{ textAlign: 'center' }}>{t('agBkFeedbackSentBody')}</AgText>
        <Button variant="primary" label={t('agBkFeedbackDone')} onPress={() => setSent(false)} testID="host-feedback-sent-done" />
      </View>
    </AgSheet>
  );

  if (!open) {
    return (
      <>
      <Touch accessibilityRole="button" onPress={() => setOpen(true)} style={styles.openRow} testID="host-feedback-open">
        <Txt font="bodyBold" size={14} color={c.r}>
          {t('feedbackOpen')}
        </Txt>
        <CaretRight size={16} color={c.r} weight="bold" />
      </Touch>
      {sentSheet}
      </>
    );
  }

  return (
    <View style={{ gap: 12, marginTop: 12 }} testID="host-feedback">
      <View style={styles.card}>
        <View style={[styles.row, { gap: 8 }]}>
          <ChatCircle size={20} color={c.r} />
          <Txt font="displayBold" size={16} color={c.inkStrong}>
            {t('feedbackTitle')}
          </Txt>
        </View>
        <TextInput
          value={message}
          onChangeText={setMessage}
          placeholder={t('feedbackPlaceholder')}
          placeholderTextColor={c.inkFaint}
          multiline
          maxLength={2000}
          accessibilityLabel={t('feedbackTitle')}
          testID="host-feedback-input"
          style={styles.input}
        />
        {error ? (
          <Txt size={12} color={c.fail} style={{ marginTop: 6 }}>
            {error}
          </Txt>
        ) : null}
        <PrimaryButton
          label={sending ? t('feedbackSending') : t('feedbackSend')}
          arrow
          onPress={() => void send()}
          disabled={sending}
          style={{ marginTop: 10, alignSelf: 'flex-start', paddingHorizontal: 20 }}
        />
        <Button variant="text" label={t('agBkFeedbackCancel')} onPress={() => setOpen(false)} testID="host-feedback-close" />
        {feedback[0] ? (
          <Txt size={12} color={c.ink7} style={{ marginTop: 10 }} testID="host-feedback-latest">
            {t('feedbackLatest', { status: feedback[0].status })}
          </Txt>
        ) : null}
      </View>
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  done: { alignItems: 'center', gap: 12, paddingVertical: 8 },
  tick: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  openRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 14, marginTop: 8 },
  card: { padding: 16, borderRadius: radius.card, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.surface, gap: 12 },
  input: {
    marginTop: 12,
    minHeight: 80,
    padding: 12,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: c.hairline,
    color: c.inkStrong,
    fontSize: 14,
    textAlignVertical: 'top',
  },
});
