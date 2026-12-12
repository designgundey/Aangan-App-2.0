import { returnTo } from '@/lib/returnTo';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet } from 'react-native';

import { Screen } from '@/components';
import { LoginForm } from '@/components/LoginForm';
import { formMax } from '@/theme';

/**
 * Sign in, as the website's /login (frontend/src/pages/Login.tsx). Screens that need an account
 * (booking, the pass, saved places, the host plan) send a guest here with `next`, and signing in
 * returns them to it. There is no Traveller / Host question: arriving from List your business
 * (`next` under /provider) or with `role=provider` signs in on the business side.
 */
export default function LoginScreen() {
  const router = useRouter();
  const { next, role } = useLocalSearchParams<{ next?: string; role?: string }>();
  const side = role === 'provider' || role === 'tourist' ? role : (next || '').includes('provider') ? 'provider' : 'tourist';

  // A business's side has already been opened by the form.
  const done = (_user: unknown, picked: 'tourist' | 'provider') => {
    if (picked === 'provider') return;
    if (next) returnTo(router, next);
    else if (router.canGoBack()) router.back();
    else router.replace('/(tourist)/home');
  };

  return (
    <Screen>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <LoginForm onSignedIn={done} initialRole={side} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 24, paddingBottom: 30, width: '100%', maxWidth: formMax, alignSelf: 'center' },
});
