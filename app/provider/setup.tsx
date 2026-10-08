import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import {
  Card,
  PrimaryButton,
  ProgressBar,
  Screen,
  ScreenHeader,
  Slab,
  Txt,
} from '@/components';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors, radius } from '@/theme';

/** P2 · LISTING SETUP & VERIFICATION (KYC) */
export default function ProviderSetup() {
  const router = useRouter();
  const { t } = useI18n();
  const { state, setProvider } = useStore();

  const provider = state.provider;
  const [name, setName] = useState(provider?.businessName ?? '');
  const [location, setLocation] = useState(provider?.location ?? '');
  const [upi, setUpi] = useState(provider?.upi ?? '');
  // Required by POST /api/providers/onboard, and the first thing a guest reads about a place.
  const [description, setDescription] = useState('');

  const next = () => {
    if (!provider) return;
    setProvider({ ...provider, businessName: name.trim(), location: location.trim(), upi: upi.trim() });
    router.push(`/provider/plan?description=${encodeURIComponent(description.trim())}`);
  };

  const valid =
    name.trim().length > 1 &&
    location.trim().length > 1 &&
    description.trim().length > 9 &&
    upi.includes('@');

  return (
    <Screen>
      <ScreenHeader />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.titleRow}>
            <Txt font="displayBlack" size={23} style={{ flex: 1, letterSpacing: -0.5 }}>
              {t('setupTitle')}
            </Txt>
            <Slab>
              {t('step')} 2/3
            </Slab>
          </View>
          <View style={{ marginTop: 10 }}>
            <ProgressBar value={0.66} />
          </View>

          <Field label={t('fieldBusinessName')} value={name} onChange={setName} />
          <Field label={t('fieldLocation')} value={location} onChange={setLocation} trailing="📍" />
          <Field
            label={t('fieldDescription')}
            value={description}
            onChange={setDescription}
            multiline
          />

          <Slab style={{ marginTop: 13 }}>{t('fieldPhotos')}</Slab>
          <Card style={styles.nextStepCard}>
            <Txt size={12} lineHeight={18} color={colors.textMuted}>
              {t('setupPhotosLater')}
            </Txt>
          </Card>

          <Slab style={{ marginTop: 13 }}>{t('fieldVerification')}</Slab>
          <Card style={styles.nextStepCard}>
            <Txt size={12} lineHeight={18} color={colors.textMuted}>
              {t('setupVerificationLater')}
            </Txt>
          </Card>

          <Field label={t('fieldUpi')} value={upi} onChange={setUpi} keyboard="email-address" />

          <Txt size={11.5} lineHeight={17} color={colors.textFaint} style={{ marginTop: 10 }}>
            {t('verifyNote48')}
          </Txt>
        </ScrollView>

        <View style={styles.footer}>
          <PrimaryButton label={`${t('saveContinue')} →`} onPress={next} disabled={!valid} />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function Field({
  label,
  value,
  onChange,
  trailing,
  keyboard,
  multiline,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  trailing?: string;
  keyboard?: 'default' | 'email-address';
  multiline?: boolean;
}) {
  return (
    <Card style={styles.field}>
      <View style={{ flex: 1 }}>
        <Slab size={10}>{label}</Slab>
        <TextInput
          value={value}
          onChangeText={onChange}
          accessibilityLabel={label}
          keyboardType={keyboard ?? 'default'}
          autoCapitalize={keyboard === 'email-address' ? 'none' : 'sentences'}
          multiline={multiline}
          numberOfLines={multiline ? 3 : 1}
          style={[styles.input, multiline && styles.inputMulti]}
        />
      </View>
      {trailing ? <Txt size={16}>{trailing}</Txt> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 16 },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  field: {
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  input: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 14,
    color: colors.text,
    marginTop: 3,
    padding: 0,
  },
  inputMulti: { minHeight: 58, textAlignVertical: 'top' },
  nextStepCard: { marginTop: 7, paddingHorizontal: 14, paddingVertical: 11 },
  footer: { paddingHorizontal: 24, paddingBottom: 28, paddingTop: 8 },
});
