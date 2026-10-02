import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import {
  Badge,
  Card,
  Placeholder,
  PrimaryButton,
  ProgressBar,
  Screen,
  ScreenHeader,
  Slab,
  Touch,
  Txt,
} from '@/components';
import { useI18n } from '@/i18n';
import { useKeyboardOpen } from '@/components/useKeyboardOpen';
import { useStore } from '@/state/store';
import { colors, radius } from '@/theme';

const MIN_PHOTOS = 4;

/** P2 · LISTING SETUP & VERIFICATION (KYC) */
export default function ProviderSetup() {
  const keyboardOpen = useKeyboardOpen();
  const router = useRouter();
  const { t } = useI18n();
  const { state, setProvider } = useStore();

  const provider = state.provider;
  const [name, setName] = useState(provider?.businessName ?? '');
  const [location, setLocation] = useState(provider?.location ?? '');
  const [upi, setUpi] = useState(provider?.upi ?? '');
  // Required by POST /api/providers/onboard, and the first thing a guest reads about a place.
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState(3);
  const [registrationDone, setRegistrationDone] = useState(false);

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
        behavior="padding"
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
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

          <Field
            label={t('fieldBusinessName')}
            value={name}
            placeholder="e.g. Norbu's Heritage Homestay"
            onChange={setName}
          />
          <Field
            label={t('fieldLocation')}
            value={location}
            placeholder="e.g. Lebong Cart Road, Darjeeling"
            onChange={setLocation}
            trailing="📍"
          />
          <Field
            label={t('fieldDescription')}
            value={description}
            placeholder="Tell guests what makes your place special"
            onChange={setDescription}
            multiline
          />

          <Slab style={{ marginTop: 13 }}>{t('fieldPhotos')}</Slab>
          <View style={styles.photoRow}>
            {Array.from({ length: photos }).map((_, i) => (
              <Placeholder key={i} label={String(i + 1)} width={74} height={60} radius={12} />
            ))}
            <Touch
              accessibilityRole="button"
              accessibilityLabel="Add photo"
              onPress={() => setPhotos((p) => Math.min(8, p + 1))}
              style={styles.addPhoto}
            >
              <Txt size={20} color={colors.textFaint}>
                +
              </Txt>
            </Touch>
          </View>
          {photos < MIN_PHOTOS ? (
            <Txt size={11} color={colors.orangeInk} style={{ marginTop: 6 }}>
              {MIN_PHOTOS - photos} more photo{MIN_PHOTOS - photos === 1 ? '' : 's'} to meet the
              minimum
            </Txt>
          ) : null}

          <Slab style={{ marginTop: 13 }}>{t('fieldVerification')}</Slab>
          <Card style={styles.docRow}>
            <Txt font="bodySemi" size={13} style={{ flex: 1 }}>
              {t('docAadhaar')}
            </Txt>
            <Badge label={t('statusUploaded')} />
          </Card>
          <Touch accessibilityRole="button" onPress={() => setRegistrationDone(true)}>
            <Card style={styles.docRow}>
              <Txt font="bodySemi" size={13} style={{ flex: 1 }}>
                {t('docRegistration')}
              </Txt>
              {registrationDone ? (
                <Badge label={t('statusUploaded')} />
              ) : (
                <Badge
                  label={t('statusAdd')}
                  background={colors.orangeSoft}
                  color={colors.orangeInk}
                />
              )}
            </Card>
          </Touch>

          <Field
            label={t('fieldUpi')}
            value={upi}
            placeholder="e.g. yourname@bank"
            onChange={setUpi}
            keyboard="email-address"
          />

          <Txt size={11.5} lineHeight={17} color={colors.textFaint} style={{ marginTop: 10 }}>
            {t('verifyNote48')}
          </Txt>
        </ScrollView>

        <View style={[styles.footer, keyboardOpen && styles.footerTyping]}>
          <PrimaryButton label={`${t('saveContinue')} →`} onPress={next} disabled={!valid} />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function Field({
  label,
  value,
  placeholder,
  onChange,
  trailing,
  keyboard,
  multiline,
}: {
  label: string;
  value: string;
  placeholder?: string;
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
          placeholder={placeholder}
          placeholderTextColor={colors.textFaint}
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
  photoRow: { flexDirection: 'row', gap: 9, marginTop: 7 },
  addPhoto: {
    width: 74,
    height: 60,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.borderDashed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docRow: {
    marginTop: 7,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: radius.card,
  },
  footer: { paddingHorizontal: 24, paddingBottom: 70, paddingTop: 8 },
  // The lift is for the bottom of the screen; with the keyboard up it only hides the field.
  footerTyping: { paddingBottom: 12 },
});
