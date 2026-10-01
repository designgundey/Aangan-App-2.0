import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';

import { Screen, Txt, Wordmark } from '@/components';
import { LoginForm, formatPhone } from '@/components/LoginForm';
import { useI18n } from '@/i18n';
import { colors, formMax } from '@/theme';

/**
 * 0B · LOGIN, as a screen. Screens that need an account (booking, the pass, saved places, the
 * host plan) send a guest here with `next`, and signing in returns them to it. The home screen
 * uses the same form in a centred dialog instead (LoginModal).
 */
export default function LoginScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [sentTo, setSentTo] = useState<string | null>(null);

  const done = () => {
    if (next) router.replace(next as never);
    else if (router.canGoBack()) router.back();
    else router.replace('/(tourist)/home');
  };

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Wordmark height={44} color={colors.green} />
          <Txt font="displayBlack" size={30} lineHeight={33} style={styles.title}>
            {t('loginTitle')}
          </Txt>
          <Txt size={13} color={colors.textMuted} style={{ marginTop: 8, marginBottom: 22 }}>
            {sentTo ? `${t('otpSentTo')} +91 ${formatPhone(sentTo)}` : t('loginSubtitle')}
          </Txt>

          <LoginForm
            onPhaseChange={(phase, phone) => setSentTo(phase === 'otp' ? phone : null)}
            onSignedIn={done}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 26,
    paddingTop: 34,
    paddingBottom: 30,
    width: '100%',
    maxWidth: formMax,
    alignSelf: 'center',
  },
  title: { marginTop: 18, letterSpacing: -0.6 },
});
