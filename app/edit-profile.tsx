import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { updateProfile } from '@/api/endpoints';
import { Avatar, Card, PrimaryButton, Screen, ScreenHeader, Slab, Touch, Txt, useToast } from '@/components';
import { useI18n } from '@/i18n';
import { hasRealName } from '@/lib/profile';
import { useProfilePhoto } from '@/media/useProfilePhoto';
import { useStore } from '@/state/store';
import { colors, formMax } from '@/theme';

/**
 * 14B · EDIT PROFILE.
 *
 * The fields PATCH /api/users/me will actually write: name, email and the profile photo. (It also
 * takes `language`, which the app no longer sends — aangan is English-only.)
 * The phone number is the account's identity and is changed by signing in with a different one,
 * so it is shown and not editable rather than offered as a field the server would ignore.
 */
export default function EditProfile() {
  const router = useRouter();
  const { t } = useI18n();
  const { state, setUser, refreshUser, usingApi } = useStore();
  const photo = useProfilePhoto();
  const toast = useToast();

  // The login placeholder is not a name to edit; start the field empty instead.
  const [name, setName] = useState(hasRealName(state.user.name) ? state.user.name : '');
  const [email, setEmail] = useState(state.user.email ?? '');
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
        });
        await refreshUser();
      } else {
        setUser({ name: name.trim(), email: email.trim() || null });
      }
      toast.success('Profile saved');
      router.back();
    } catch (err) {
      setError((err as Error).message);
      toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader title={t('editProfile')} />
      <KeyboardAvoidingView
        behavior="padding"
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Touch
            accessibilityRole="button"
            accessibilityLabel={state.user.avatar ? t('profilePhotoChange') : t('profilePhotoAdd')}
            onPress={photo.edit}
            disabled={photo.busy}
            style={styles.photo}
          >
            <View>
              <Avatar
                uri={state.user.avatar}
                letter={hasRealName(state.user.name) ? state.user.monogram : undefined}
                size={88}
              />
              {photo.busy ? (
                <View style={styles.photoBusy}>
                  <ActivityIndicator color={colors.cream} />
                </View>
              ) : null}
            </View>
            <Txt font="bodyBold" size={13} color={colors.green} style={{ marginTop: 10 }}>
              {photo.busy ? t('photoUploading') : state.user.avatar ? t('profilePhotoChange') : t('profilePhotoAdd')}
            </Txt>
          </Touch>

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
  photo: { alignItems: 'center', marginTop: 6, marginBottom: 10 },
  photoBusy: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 44,
    backgroundColor: 'rgba(20,32,26,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 14,
    color: colors.text,
    marginTop: 3,
    padding: 0,
  },
});
