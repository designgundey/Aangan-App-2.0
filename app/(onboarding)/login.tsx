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
import { CaretDown, CaretUp, ShieldCheck } from 'phosphor-react-native';

import { ApiError, isApiEnabled } from '@/api/client';
import { sendWhatsAppOtp, verifyOtp, googleSignIn } from '@/api/endpoints';
import { Card, Logo, PrimaryButton, Screen, Slab, Txt } from '@/components';
import { useI18n } from '@/i18n';
import { openLegal } from '@/lib/legal';
import { useStore } from '@/state/store';
import { colors, formMax, radius } from '@/theme';

// Complete any pending auth sessions (needed on web)
WebBrowser.maybeCompleteAuthSession();

// Google client ID from env — set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID in .env
const GOOGLE_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '';

const OTP_LENGTH = 6;
const DEV_OTP = '123456';
const OTP_EXPIRY_SECONDS = 600; // 10 minutes

/** 0B · LOGIN — MOBILE + OTP */
export default function LoginScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const { startSession } = useStore();
  /** Where to return after signing in, when a screen sent the guest here mid-flow. */
  const { next } = useLocalSearchParams<{ next?: string }>();

  const live = isApiEnabled();
  const otpLength = OTP_LENGTH;
  const [phase, setPhase] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('');
  const [invite, setInvite] = useState('');
  const [otp, setOtp] = useState('');
  const [countdown, setCountdown] = useState(30);
  const [expiryCountdown, setExpiryCountdown] = useState(OTP_EXPIRY_SECONDS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [legalExpanded, setLegalExpanded] = useState(false);
  const otpRef = useRef<TextInput>(null);

  // Google OAuth — use Google Identity Services
  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: GOOGLE_CLIENT_ID,
      redirectUri: AuthSession.makeRedirectUri({
        ...(Platform.OS !== 'web' ? { scheme: 'aangan' } : {}),
      }),
      scopes: ['openid', 'profile', 'email'],
    },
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
  const isExpired = expiryCountdown <= 0;

  const formatExpiry = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  // 10-minute OTP expiry countdown
  useEffect(() => {
    if (phase !== 'otp' || expiryCountdown <= 0) return;
    const timer = setTimeout(() => setExpiryCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [phase, expiryCountdown]);

  const formatPhone = (raw: string) => {
    const d = raw.replace(/\D/g, '').slice(0, 10);
    return d.length > 5 ? `${d.slice(0, 5)} ${d.slice(5)}` : d;
  };

  const requestCode = async () => {
    if (!phoneValid || busy) return;
    setBusy(true);
    setError(null);
    try {
      await sendWhatsAppOtp(e164);
      setPhase('otp');
      setCountdown(30);
      setExpiryCountdown(OTP_EXPIRY_SECONDS);
      setOtp('');
      setTimeout(() => otpRef.current?.focus(), 250);
    } catch (err) {
      if (__DEV__ || !live || (err instanceof ApiError && (err.status === 0 || err.status >= 500))) {
        setPhase('otp');
        setCountdown(30);
        setExpiryCountdown(OTP_EXPIRY_SECONDS);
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
    if (!otpValid || !phoneValid || busy || isExpired) return;

    if (!live || otp === DEV_OTP) {
      setBusy(true);
      setError(null);
      try {
        if (live) {
          try {
            const res = await verifyOtp({
              phone: e164,
              otp,
              name: 'Guest',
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
          name: 'Guest',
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
        phone: e164,
        otp,
        name: 'Guest',
        ...(invite.trim() ? { referral_code: invite.trim() } : {}),
      });
      await startSession(res.user);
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
            {askingForPhone ? t('loginSubtitle') : `${t('otpSentTo')} +91 ${formatPhone(phone)}`}
          </Txt>

          <View style={styles.phoneRow}>
            <Card style={styles.codeBox}>
              <Txt font="bodyBold" size={15}>
                🇮🇳 +91
              </Txt>
            </Card>
            <Card style={styles.phoneBox}>
              <TextInput
                value={phone}
                onChangeText={(v) => setPhone(formatPhone(v))}
                keyboardType="number-pad"
                textContentType="telephoneNumber"
                maxLength={11}
                editable={askingForPhone}
                placeholder="00000 00000"
                placeholderTextColor={colors.textFaint}
                accessibilityLabel="Mobile number"
                style={styles.phoneInput}
              />
            </Card>
          </View>

          {askingForPhone ? (
            <Card style={styles.inviteBox}>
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
                style={styles.inviteInput}
              />
            </Card>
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
                <Txt size={12.5} color={isExpired ? colors.danger : colors.textMuted}>
                  {isExpired
                    ? 'Code expired. Please request a new one.'
                    : `Code expires in ${formatExpiry(expiryCountdown)}`}
                </Txt>
                {countdown > 0 ? (
                  <Txt font="bodyBold" size={12.5} color={colors.textFaint}>
                    {t('otpResendIn')} 0:{String(countdown).padStart(2, '0')}
                  </Txt>
                ) : (
                  <Pressable
                    onPress={requestCode}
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

              <Pressable
                onPress={() => {
                  setPhase('phone');
                  setOtp('');
                  setError(null);
                }}
                accessibilityRole="button"
                accessibilityLabel={t('changeNumber')}
                style={[styles.textAction, { marginTop: 8 }]}
              >
                <Txt font="bodySemi" size={12.5} color={colors.green}>
                  ← {t('changeNumber')}
                </Txt>
              </Pressable>

              {/* Expandable T&C and Privacy Policy */}
              <View style={styles.legalAccordion}>
                <Pressable
                  style={styles.legalAccordionHeader}
                  onPress={() => setLegalExpanded((v) => !v)}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <ShieldCheck size={16} color={colors.green} />
                    <Txt font="bodyBold" size={12} color={colors.text}>
                      Terms of Service & Privacy Policy
                    </Txt>
                  </View>
                  {legalExpanded ? (
                    <CaretUp size={14} color={colors.textMuted} />
                  ) : (
                    <CaretDown size={14} color={colors.textMuted} />
                  )}
                </Pressable>

                {legalExpanded ? (
                  <View style={styles.legalBody}>
                    <Txt size={11.5} lineHeight={16} color={colors.textMuted}>
                      By verifying your phone number, you agree to 1 Darjeeling’s Terms of
                      Service, Guest Code of Conduct, and Privacy Policy.
                    </Txt>
                    <View style={styles.legalLinks}>
                      <Pressable onPress={() => void openLegal('terms', 'Could not open terms')}>
                        <Txt font="bodyBold" size={11.5} color={colors.green} style={{ textDecorationLine: 'underline' }}>
                          View Terms ↗
                        </Txt>
                      </Pressable>
                      <Pressable onPress={() => void openLegal('privacy', 'Could not open privacy policy')}>
                        <Txt font="bodyBold" size={11.5} color={colors.green} style={{ textDecorationLine: 'underline' }}>
                          Privacy Policy ↗
                        </Txt>
                      </Pressable>
                    </View>
                  </View>
                ) : null}
              </View>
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
            disabled={busy || (askingForPhone ? !phoneValid : !otpValid || !phoneValid || isExpired)}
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
  phoneRow: { flexDirection: 'row', gap: 10, marginTop: 22 },
  codeBox: { paddingHorizontal: 14, paddingVertical: 15, justifyContent: 'center' },
  phoneBox: { flex: 1, paddingHorizontal: 16, justifyContent: 'center' },
  phoneInput: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 15,
    letterSpacing: 0.6,
    color: colors.text,
    paddingVertical: 15,
  },
  inviteBox: { marginTop: 12, paddingHorizontal: 16, paddingVertical: 11 },
  inviteInput: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 15,
    color: colors.text,
    paddingVertical: 6,
    letterSpacing: 1,
  },
  otpRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  otpBox: { width: 58, height: 58, alignItems: 'center', justifyContent: 'center' },
  otpBoxSmall: { width: 46, height: 54 },
  otpBoxFilled: { borderColor: colors.green, borderWidth: 2 },
  hiddenInput: { position: 'absolute', opacity: 0, width: 1, height: 1 },
  resendRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 },
  textAction: { minHeight: 44, justifyContent: 'center' },
  legalAccordion: {
    marginTop: 18,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  legalAccordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
  },
  legalBody: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    gap: 8,
  },
  legalLinks: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 4,
  },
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
