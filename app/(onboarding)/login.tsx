import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet } from 'react-native';

import { Screen, Txt, Wordmark } from '@/components';
import { LoginForm } from '@/components/LoginForm';
import { useI18n } from '@/i18n';
import { useAg } from '@/ag';
import { formMax } from '@/theme';

/**
 * 0B · LOGIN, as a screen. Screens that need an account (booking, the pass, saved places, the
 * host plan) send a guest here with `next`, and signing in returns them to it. The home screen
 * uses the same form in a centred dialog instead (LoginModal).
 */
export default function LoginScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const { c } = useAg();
  const { next, role } = useLocalSearchParams<{ next?: string; role?: string }>();
  const [sentTo, setSentTo] = useState<string | null>(null);

  // A host's side has already been opened by the form.
  const done = (_user: unknown, picked: 'tourist' | 'provider') => {
    if (picked === 'provider') return;
    if (next) router.replace(next as never);
    else if (router.canGoBack()) router.back();
    else router.replace('/(tourist)/home');
  };

  return (
    <Screen>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Wordmark height={44} color={c.r} />
          <Txt font="displayBlack" size={30} lineHeight={33} style={styles.title}>
            {t('loginTitle')}
          </Txt>
          <Txt size={13} color={c.inkMuted} style={{ marginTop: 8, marginBottom: 22 }}>
            {sentTo ? `${t('otpSentTo')} ${sentTo}` : t('loginSubtitle')}
          </Txt>

          <LoginForm
            onPhaseChange={(phase, phone) => setSentTo(phase === 'otp' ? phone : null)}
            onSignedIn={done}
            initialRole={role === 'provider' ? 'provider' : 'tourist'}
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
