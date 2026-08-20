import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { updateProfile } from '@/api/endpoints';
import { Card, PrimaryButton, Screen, ScreenHeader, Slab, Txt } from '@/components';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors, formMax } from '@/theme';

/**
 * 14B · EDIT PROFILE.
 *
 * Only the four fields PATCH /api/users/me will actually write — name, email, language, avatar.
 * The phone number is the account's identity and is changed by signing in with a different one,
 * so it is shown and not editable rather than offered as a field the server would ignore.
 */
export default function EditProfile() {
  const router = useRouter();
  const { t, lang } = useI18n();
  const { state, setUser, refreshUser, usingApi } = useStore();

  const [name, setName] = useState(state.user.name);
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const valid = name.trim().length >= 2;

  const save = async () => {
    setError(null);
    if (!valid || saving) return;
    setSaving(true);
    try {
      if (usingApi && state.signedIn) {
        await updateProfile({
          name: name.trim(),
          email: email.trim() || undefined,
          // The app's language belongs on the account, so the website greets them the same way.
          language: lang,
        });
        await refreshUser();
      } else {
        setUser({ name: name.trim() });
      }
      router.back();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader title={t('editProfile')} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Card style={styles.field}>
            <View style={{ flex: 1 }}>
              <Slab size={10}>{t('fieldName')}</Slab>
              <TextInput
                value={name}
                onChangeText={setName}
                accessibilityLabel={t('fieldName')}
                style={styles.input}
              />
            </View>
          </Card>

          <Card style={styles.field}>
            <View style={{ flex: 1 }}>
              <Slab size={10}>{t('fieldEmail')}</Slab>
              <TextInput
                value={email}
                onChangeText={setEmail}
                accessibilityLabel={t('fieldEmail')}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder={t('fieldEmailOptional')}
                placeholderTextColor={colors.textFaint}
                style={styles.input}
              />
            </View>
          </Card>

          <Card style={[styles.field, styles.readOnly]}>
            <View style={{ flex: 1 }}>
              <Slab size={10}>{t('fieldPhone')}</Slab>
              <Txt font="bodyBold" size={14} color={colors.textMuted} style={{ marginTop: 3 }}>
                {state.user.phone}
              </Txt>
            </View>
            <Txt size={11} color={colors.textFaint}>
              {t('phoneNotEditable')}
            </Txt>
          </Card>

          {error ? (
            <Txt size={12.5} lineHeight={18} color={colors.danger} style={{ marginTop: 12 }}>
              {error}
            </Txt>
          ) : null}

          <View style={{ marginTop: 20 }}>
            <PrimaryButton
              label={saving ? t('savingListing') : t('saveChanges')}
              onPress={save}
              disabled={!valid || saving}
              haptic="success"
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 40,
    width: '100%',
    maxWidth: formMax,
    alignSelf: 'center',
  },
  field: {
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  readOnly: { backgroundColor: colors.bg },
  input: {
    fontFamily: 'Instrument_700Bold',
    fontSize: 14,
    color: colors.text,
    marginTop: 3,
    padding: 0,
  },
});
