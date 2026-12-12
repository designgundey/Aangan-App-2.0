import { router, usePathname } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';

import { AgText, Button, Icon, IconButton, Press, TextArea, useAg } from '@/ag';
import { GlassPanel, useGlassDim } from '@/components/GlassPanel';
import { ApiError, ApiUnconfiguredError } from '@/api/client';
import { sendAppFeedback } from '@/api/endpoints';
import { useI18n } from '@/i18n';
import { useStoreSelect } from '@/state/store';

/**
 * The footer's feedback section: a note (and an optional 1-5 rating) for the aangan team, sent to
 * POST /api/feedback/aangan. In the footer it is a "Feedback" link; the form opens in a glass popup.
 * The route needs a signed-in sender, so a signed-out visitor is offered Log in, coming back here.
 */
/** The footer box's colours: its fill, main text, softer text, rule, and whether it is the dark-mode (white) box. */
export type FootTone = { bg: string; fg: string; soft: string; rule: string; dark: boolean };

export function FooterFeedback({ tone, leading }: {
  tone: FootTone;
  /** What sits on the left of the bottom line (the "Operated by …" text); "Feedback ↗" sits on its right. */
  leading?: React.ReactNode;
}) {
  const { t } = useI18n();
  const { c } = useAg();
  const dim = useGlassDim();
  const here = usePathname();
  const signedIn = useStoreSelect((s) => s.signedIn);
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const close = () => {
    setOpen(false);
    setError(null);
  };
  const login = () => router.push(`/(onboarding)/login?next=${encodeURIComponent(here)}` as never);

  const send = async () => {
    const text = message.trim();
    if (text.length < 5) {
      setError(t('fbTooShort'));
      return;
    }
    setSending(true);
    setError(null);
    try {
      await sendAppFeedback(text, rating);
      setSent(true);
      setOpen(false);
      setMessage('');
      setRating(null);
    } catch (err) {
      if (err instanceof ApiError && err.isAuth) login();
      else setError(err instanceof ApiUnconfiguredError ? t('fbOffline') : (err as Error).message || t('fbFailed'));
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={styles.wrap} testID="footer-feedback">
      {/* The bottom line: "Operated by …" on the left, then "Feedback" and a small round arrow on the right. */}
      <View style={styles.line}>
        <View style={{ flex: 1 }}>{leading}</View>
        <Press accessibilityRole="button" accessibilityLabel={signedIn ? t('fbOpen') : t('fbLogin')} accessibilityState={{ expanded: open }}
          onPress={() => (signedIn ? (setSent(false), setOpen(true)) : login())}
          hitSlop={8} style={({ pressed }: { pressed: boolean }) => [styles.trigger, pressed && { opacity: 0.7 }]} testID="footer-feedback-open">
          <AgText variant="buttonCompact" color={tone.fg}>{t('fbTitle')}</AgText>
          <View style={[styles.circle, { borderColor: tone.fg }]}>
            <Icon name="arrowne" size={13} color={tone.fg} />
          </View>
        </Press>
      </View>

      {sent ? (
        <AgText variant="meta" color={tone.fg} accessibilityRole="alert" testID="footer-feedback-sent">{t('agBkFeedbackSentBody')}</AgText>
      ) : null}

      {/* The form opens as a glass popup over the screen (light glass in light mode, dark in dark). */}
      <Modal visible={open} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
        <View style={[styles.backdrop, { backgroundColor: dim }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel={t('agClose')} />
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.center} pointerEvents="box-none">
            <GlassPanel style={styles.card} testID="footer-feedback-popup">
              <View style={styles.head}>
                <AgText variant="section" accessibilityRole="header" style={{ flex: 1 }}>{t('fbTitle')}</AgText>
                <IconButton small label={t('agClose')} icon="close" onPress={close} testID="footer-feedback-close" />
              </View>
              <View style={styles.stars} accessibilityRole="radiogroup" accessibilityLabel={t('fbRate')}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Press key={n} accessibilityRole="radio" accessibilityLabel={`${n} / 5`} accessibilityState={{ checked: rating === n }}
                    onPress={() => setRating(rating === n ? null : n)} hitSlop={4} style={styles.star} testID={`footer-feedback-star-${n}`}>
                    <Icon name="star" size={26} color={rating != null && n <= rating ? c.r : c.outline} />
                  </Press>
                ))}
              </View>
              <TextArea value={message} onChangeText={setMessage} placeholder={t('fbPh')} maxLength={2000}
                accessibilityLabel={t('fbTitle')} error={error ?? undefined} style={{ minHeight: 110 }} testID="footer-feedback-input" />
              <View style={styles.row}>
                <Button size="sm" variant="primary" go label={sending ? t('feedbackSending') : t('feedbackSend')}
                  onPress={() => void send()} disabled={sending} testID="footer-feedback-send" />
                <Button size="sm" variant="text" label={t('agBkFeedbackCancel')} onPress={close} testID="footer-feedback-cancel" />
              </View>
            </GlassPanel>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  trigger: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 28 },
  // A small round arrow (24), its tap area padded by hitSlop.
  circle: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.25, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stars: { flexDirection: 'row', gap: 4 },
  star: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  backdrop: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 },
  card: { width: '100%', maxWidth: 480, padding: 20, gap: 14 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
