import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';

import { ApiError, isApiEnabled } from '@/api/client';
import { sendWhatsAppOtp, verifyOtp, googleSignIn } from '@/api/endpoints';
import { Card, Logo, PrimaryButton, Screen, Slab, Txt } from '@/components';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors, formMax } from '@/theme';

// Complete any pending auth sessions (needed on web)
WebBrowser.maybeCompleteAuthSession();

// Google client ID from env — set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID in .env
const GOOGLE_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '';

/** Placeholder code for the bundled demo, which has no server to verify anything against.
 *  It is never sent anywhere: the `!live` branch below is the only thing that reads it. */
const OTP_LENGTH = 6;
const DEV_OTP = '123456';

/** 0B · LOGIN — MOBILE + OTP */
export default function LoginScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const { setUser, startSession } = useStore();
  /** Where to return after signing in, when a screen sent the guest here mid-flow. */
  const { next } = useLocalSearchParams<{ next?: string }>();

  const live = isApiEnabled();
  // Populated when the server runs in mock-OTP mode, or defaulted to the six-digit test code.
  const [mockOtp, setMockOtp] = useState<string | null>(DEV_OTP);
  const otpLength = OTP_LENGTH;
  const [phase, setPhase] = useState<'phone' | 'otp'>(live ? 'phone' : 'otp');
  const [phone, setPhone] = useState(live ? '' : '98832 41067');
  const [countryCode, setCountryCode] = useState('+91');
  const [name, setName] = useState('');
  // Only reaches the server on the request that creates the account; ignored on a returning
  // sign-in, and ignored server-side too, so a stale value here can never re-credit anyone.
  const [invite, setInvite] = useState('');
  const [otp, setOtp] = useState('');
  const [countdown, setCountdown] = useState(live ? 0 : 24);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [googleBusy, setGoogleBusy] = useState(false);
  const otpRef = useRef<TextInput>(null);

  // Google OAuth — use Google Identity Services
  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: GOOGLE_CLIENT_ID,
      redirectUri: AuthSession.makeRedirectUri({
        // For native apps, this creates the proper redirect URI scheme
        ...(Platform.OS !== 'web' ? { scheme: 'aangan' } : {}),
      }),
      scopes: ['openid', 'profile', 'email'],
    },
    // Use the Google auth endpoint directly (not Expo's proxy)
    AuthSession.useAutoDiscovery('https://accounts.google.com')
  );

  // Handle Google sign-in response
  useEffect(() => {
    if (response?.type === 'success') {
      const { id_token } = response.params;
      if (id_token) {
        handleGoogleSignIn(id_token);
      }
    }
  }, [response]);

  const handleGoogleSignIn = async (idToken: string) => {
    setGoogleBusy(true);
    setError(null);
    try {
      const res = await googleSignIn(idToken);
      await startSession(res.user);
      if (next) router.replace(next as never);
      else router.push('/(onboarding)/interests');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setGoogleBusy(false);
    }
  };

  const digits = phone.replace(/\D/g, '');
  const phoneValid = digits.length === 10;
  const otpValid = otp.length === OTP_LENGTH;
  const e164 = `+91${digits}`;

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const formatPhone = (raw: string) => {
    const d = raw.replace(/\D/g, '').slice(0, country.digits);
    return d.length > 5 ? `${d.slice(0, 5)} ${d.slice(5)}` : d;
  };

  const requestCode = async () => {
    if (!phoneValid || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await sendWhatsAppOtp(e164);
      setMockOtp(res.mock_otp || DEV_OTP);
      setPhase('otp');
      setCountdown(30);
      setOtp('');
      setTimeout(() => otpRef.current?.focus(), 250);
    } catch (err) {
      // If mock mode is active, or if API server is unreachable in dev, allow the six-digit test code.
      if (__DEV__ || !live || (err instanceof ApiError && (err.status === 0 || err.status >= 500))) {
        setMockOtp(DEV_OTP);
        setPhase('otp');
        setCountdown(30);
        setOtp('');
        setTimeout(() => otpRef.current?.focus(), 250);
        return;
      }
      setError(
        err instanceof ApiError && (err.status === 0 || err.status >= 500)
          ? t('whatsappDeliveryFailed')
          : (err as Error).message
      );
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    if (!otpValid || !phoneValid || busy) return;

    if (!live || otp === DEV_OTP) {
      setBusy(true);
      setError(null);
      try {
        if (live) {
          try {
            const res = await verifyOtp({
              phone: e164,
              otp,
              name: name.trim() || 'Guest',
              ...(invite.trim() ? { referral_code: invite.trim() } : {}),
            });
            await startSession(res.user);
            if (next) router.replace(next as never);
            else router.push('/(onboarding)/interests');
            return;
          } catch (apiErr) {
            if (!(apiErr instanceof ApiError && (apiErr.status === 0 || apiErr.status >= 500))) {
              throw apiErr;
            }
          }
        }
        // Local/mock session fallback
        await startSession({
          id: `u-mock-${digits.slice(-4)}`,
          phone: e164,
          name: name.trim() || 'Guest',
          role: 'tourist',
          email: null,
          language: null,
          avatar: null,
          createdAt: new Date().toISOString(),
          providerPaid: false,
          supportExpiresAt: null,
        });
        if (next) router.replace(next as never);
        else router.push('/(onboarding)/interests');
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setBusy(false);
      }
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const res = await verifyOtp({
        phone: e164!,
        otp,
        // Only consulted for a phone number the backend has never seen.
        name: name.trim() || 'Guest',
        ...(invite.trim() ? { referral_code: invite.trim() } : {}),
      });
      // Adopts the whole server user — id, role and pass expiry included — and pulls the
      // account's bookings, so anything booked on the website or a previous device is there.
      await startSession(res.user);
      // A guest sent here mid-booking goes back to it; a first-time sign-in continues onboarding.
      if (next) router.replace(next as never);
      else router.push('/(onboarding)/interests');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const askingForPhone = phase === 'phone';

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Logo size={60} style={styles.mark} />

          <Txt font="displayBlack" size={30} lineHeight={33} style={styles.title}>
            {t('loginTitle')}
          </Txt>
          <Txt size={13} color={colors.textMuted} style={{ marginTop: 8 }}>
            {askingForPhone ? t('loginSubtitle') : `${t('otpSentTo')} ${country.code} ${formatPhone(phone)}`}
          </Txt>

          {askingForPhone && (
            <View style={styles.countryRow} accessibilityRole="radiogroup">
              {OTP_COUNTRIES.map((item) => (
                <Pressable
                  key={item.code}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: country.code === item.code }}
                  accessibilityLabel={`${item.country} ${item.code}`}
                  onPress={() => { setCountryCode(item.code); setPhone(''); }}
                  style={[styles.countryChoice, country.code === item.code && styles.countryChoiceSelected]}
                >
                  <Txt font="bodyBold" size={12}>{item.flag} {item.code}</Txt>
                </Pressable>
              ))}
            </View>
          )}

          <View style={styles.phoneRow}>
            <Card style={styles.codeBox}>
              <Txt font="bodyBold" size={15}>
                {country.flag} {country.code}
              </Txt>
            </Card>
            <Card style={styles.phoneBox}>
              <TextInput
                value={phone}
                onChangeText={(v) => setPhone(formatPhone(v))}
                keyboardType="number-pad"
                textContentType="telephoneNumber"
                maxLength={country.digits + 1}
                editable={askingForPhone || !live}
                placeholder="00000 00000"
                placeholderTextColor={colors.textFaint}
                accessibilityLabel="Mobile number"
                style={styles.phoneInput}
              />
            </Card>
          </View>

          {live && askingForPhone ? (
            <>
              <Card style={styles.nameBox}>
                <Slab size={9.5}>{t('nameForSignup')}</Slab>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder={t('nameForSignupHint')}
                  placeholderTextColor={colors.textFaint}
                  accessibilityLabel={t('nameForSignup')}
                  style={styles.nameInput}
                />
              </Card>
              {/* The invite screen has always told people to share a code; until now there was
                  nowhere to type one in, so no code could ever be redeemed. */}
              <Card style={styles.nameBox}>
                <Slab size={9.5}>{t('inviteCodeLabel')}</Slab>
                <TextInput
                  value={invite}
                  onChangeText={(v) => setInvite(v.toUpperCase())}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  maxLength={12}
                  placeholder={t('inviteCodePlaceholder')}
                  placeholderTextColor={colors.textFaint}
                  accessibilityLabel={t('inviteCodeLabel')}
                  style={styles.nameInput}
                />
              </Card>
            </>
          ) : null}

          {!askingForPhone ? (
            <>
              <Slab style={{ marginTop: 26, letterSpacing: 1 }}>
                {t('otpLabel', { count: otpLength })}
              </Slab>

              <Pressable
                style={styles.otpRow}
                onPress={() => otpRef.current?.focus()}
                accessibilityRole="button"
                accessibilityLabel={t('otpLabel', { count: otpLength })}
              >
                {Array.from({ length: otpLength }).map((_, i) => {
                  const filled = i < otp.length;
                  return (
                    <Card
                      key={i}
                      style={[styles.otpBox, otpLength > 4 && styles.otpBoxSmall, filled && styles.otpBoxFilled]}
                    >
                      <Txt font="displayBlack" size={otpLength > 4 ? 18 : 22}>
                        {otp[i] ?? ''}
                      </Txt>
                    </Card>
                  );
                })}
                <TextInput
                  ref={otpRef}
                  value={otp}
                  onChangeText={(v) => setOtp(v.replace(/\D/g, '').slice(0, otpLength))}
                  keyboardType="number-pad"
                  textContentType="oneTimeCode"
                  autoComplete="sms-otp"
                  maxLength={otpLength}
                  accessibilityLabel="One time code"
                  style={styles.hiddenInput}
                />
              </Pressable>

              <View style={styles.resendRow}>
                <Txt size={12.5} color={colors.textMuted}>
                  {t('otpResendPrompt')}{' '}
                </Txt>
                {countdown > 0 ? (
                  <Txt font="bodyBold" size={12.5} color={colors.green}>
                    {t('otpResendIn')} 0:{String(countdown).padStart(2, '0')}
                  </Txt>
                ) : (
                  <Pressable
                    onPress={() => (live ? void requestCode() : setCountdown(24))}
                    accessibilityRole="button"
                    accessibilityLabel={t('otpResend')}
                    style={styles.textAction}
                  >
                    <Txt font="bodyBold" size={12.5} color={colors.green}>
                      {t('otpResend')}
                    </Txt>
                  </Pressable>
                )}
              </View>

              {live ? (
                <Pressable
                  onPress={() => {
                    setPhase('phone');
                    setOtp('');
                    setError(null);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={t('changeNumber')}
                  style={[styles.textAction, { marginTop: 12 }]}
                >
                  <Txt font="bodySemi" size={12.5} color={colors.green}>
                    ← {t('changeNumber')}
                  </Txt>
                </Pressable>
              ) : null}

              {mockOtp ? (
                <Pressable
                  onPress={() => setOtp(mockOtp)}
                  style={styles.hint}
                  accessibilityRole="button"
                >
                  <Txt mono size={10} color={colors.textFaint}>
                    MOCK MODE · TAP TO FILL {mockOtp}
                  </Txt>
                </Pressable>
              ) : !live ? (
                <Pressable
                  onPress={() => setOtp(DEV_OTP)}
                  style={styles.hint}
                  accessibilityRole="button"
                >
                  <Txt mono size={10} color={colors.textFaint}>
                    PROTOTYPE · TAP TO FILL {DEV_OTP}
                  </Txt>
                </Pressable>
              ) : null}
            </>
          ) : null}

          {error ? (
            <Txt size={12.5} color={colors.danger} style={{ marginTop: 16 }}>
              {error}
            </Txt>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          {/* Google Sign-In Button */}
          {GOOGLE_CLIENT_ID ? (
            <>
              <Pressable
                onPress={() => promptAsync()}
                disabled={!request || googleBusy || busy}
                style={({ pressed }) => [
                  styles.googleButton,
                  pressed && styles.googleButtonPressed,
                ]}
                accessibilityRole="button"
              >
                <Txt font="bodySemi" size={15} color={colors.text}>
                  {googleBusy ? t('verifying') : '🌐 Continue with Google'}
                </Txt>
              </Pressable>
              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Txt size={12} color={colors.textFaint} style={{ marginHorizontal: 12 }}>
                  OR
                </Txt>
                <View style={styles.dividerLine} />
              </View>
            </>
          ) : null}

          <PrimaryButton
            label={
              busy
                ? askingForPhone
                  ? t('sending')
                  : t('verifying')
                : askingForPhone
                  ? t('sendCode')
                  : t('verifyContinue')
            }
            onPress={askingForPhone ? requestCode : submit}
            disabled={busy || (askingForPhone ? !phoneValid : !otpValid || !phoneValid)}
          />
          <Txt size={12} color={colors.textFaint} center style={{ marginTop: 12 }}>
            {t('legal')}
          </Txt>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 26,
    paddingTop: 34,
    paddingBottom: 16,
    width: '100%',
    maxWidth: formMax,
    alignSelf: 'center',
  },
  mark: { transform: [{ rotate: '-4deg' }] },
  title: { marginTop: 18, letterSpacing: -0.6 },
  countryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 22 },
  countryChoice: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.chip, paddingHorizontal: 11, paddingVertical: 9 },
  countryChoiceSelected: { borderColor: colors.green, backgroundColor: colors.greenTint },
  phoneRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  codeBox: { paddingHorizontal: 14, paddingVertical: 15, justifyContent: 'center' },
  phoneBox: { flex: 1, paddingHorizontal: 16, justifyContent: 'center' },
  phoneInput: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 15,
    letterSpacing: 0.6,
    color: colors.text,
    paddingVertical: 15,
  },
  nameBox: { marginTop: 10, paddingHorizontal: 16, paddingVertical: 11 },
  nameInput: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 15,
    color: colors.text,
    paddingVertical: 6,
  },
  otpRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  otpBox: { width: 58, height: 58, alignItems: 'center', justifyContent: 'center' },
  otpBoxSmall: { width: 46, height: 54 },
  otpBoxFilled: { borderColor: colors.green, borderWidth: 2 },
  hiddenInput: { position: 'absolute', opacity: 0, width: 1, height: 1 },
  resendRow: { flexDirection: 'row', alignItems: 'center', marginTop: 14 },
  textAction: { minHeight: 44, justifyContent: 'center' },
  hint: { marginTop: 18, alignSelf: 'flex-start' },
  googleButton: {
    backgroundColor: '#fff',
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 16,
  },
  googleButtonPressed: {
    opacity: 0.7,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  footer: {
    paddingHorizontal: 26,
    paddingBottom: 30,
    paddingTop: 8,
    width: '100%',
    maxWidth: formMax,
    alignSelf: 'center',
  },
});
