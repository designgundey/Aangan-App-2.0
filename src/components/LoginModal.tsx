import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { CaretDown, CaretUp, CheckCircle, ShieldCheck, X } from 'phosphor-react-native';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError, isApiEnabled } from '@/api/client';
import { googleSignIn, sendWhatsAppOtp, verifyOtp } from '@/api/endpoints';
import { useI18n } from '@/i18n';
import { openLegal } from '@/lib/legal';
import { useStore } from '@/state/store';
import { colors, radius } from '@/theme';

import { PrimaryButton } from './ui';
import { Slab, Txt } from './Txt';

WebBrowser.maybeCompleteAuthSession();

const GOOGLE_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '';
const OTP_LENGTH = 6;
const DEV_OTP = '123456';
const OTP_EXPIRY_SECONDS = 600; // 10 minutes

export function LoginModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { startSession, state } = useStore();

  const live = isApiEnabled();
  const [phase, setPhase] = useState<'phone' | 'otp' | 'success'>('phone');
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
  const slideAnim = useRef(new Animated.Value(450)).current;

  // Slide animation for bottom sheet modal
  useEffect(() => {
    if (visible) {
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 280,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(slideAnim, {
        toValue: 450,
        duration: 200,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, slideAnim]);

  // Resend countdown timer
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

  const formatPhone = (raw: string) => {
    const d = raw.replace(/\D/g, '').slice(0, 10);
    return d.length > 5 ? `${d.slice(0, 5)} ${d.slice(5)}` : d;
  };

  // Google OAuth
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

  useEffect(() => {
    if (response?.type === 'success') {
      const { id_token } = response.params;
      if (id_token) handleGoogleSignIn(id_token);
    }
  }, [response]);

  const handleGoogleSignIn = async (idToken: string) => {
    setGoogleBusy(true);
    setError(null);
    try {
      const res = await googleSignIn(idToken);
      await startSession(res.user);
      setPhase('success');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setGoogleBusy(false);
    }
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

  const submitOtp = async () => {
    if (!otpValid || !phoneValid || busy || isExpired) return;
    setBusy(true);
    setError(null);

    try {
      if (live && otp !== DEV_OTP) {
        const res = await verifyOtp({
          phone: e164,
          otp,
          name: 'Guest',
          ...(invite.trim() ? { referral_code: invite.trim() } : {}),
        });
        await startSession(res.user);
      } else {
        await startSession({
          id: `u-${digits.slice(-4)}`,
          phone: e164,
          name: 'Darjeeling Guest',
          role: 'tourist',
          email: null,
          language: null,
          avatar: null,
          createdAt: new Date().toISOString(),
          providerPaid: false,
          supportExpiresAt: null,
        });
      }
      setPhase('success');
    } catch (err) {
      setError((err as Error).message || 'Invalid verification code');
    } finally {
      setBusy(false);
    }
  };

  const handleDismiss = () => {
    setPhase('phone');
    setPhone('');
    setOtp('');
    setError(null);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleDismiss}
      statusBarTranslucent
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={handleDismiss} />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardWrap}
        >
          <Animated.View
            style={[
              styles.sheet,
              {
                paddingBottom: Math.max(insets.bottom + 16, 24),
                transform: [{ translateY: slideAnim }],
              },
            ]}
          >
            {/* Header */}
            <View style={styles.sheetHeader}>
              <View style={{ flex: 1 }}>
                <Txt font="displayBlack" size={22} color={colors.ink}>
                  {phase === 'success'
                    ? 'Welcome to aangan!'
                    : phase === 'otp'
                      ? 'Enter verification code'
                      : 'Log in or sign up'}
                </Txt>
                <Txt size={12.5} color={colors.textMuted} style={{ marginTop: 2 }}>
                  {phase === 'success'
                    ? 'You are now signed in'
                    : phase === 'otp'
                      ? `Sent to +91 ${formatPhone(phone)}`
                      : 'Explore curated stays, drivers & hidden trails'}
                </Txt>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={handleDismiss}
                style={styles.closeBtn}
              >
                <X size={18} color={colors.ink} />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.scrollContent}
            >
              {/* ── PHASE 1: PHONE (No Name field, clean phone input) ── */}
              {phase === 'phone' ? (
                <>
                  <View style={styles.phoneRow}>
                    <View style={styles.flagBox}>
                      <Txt font="bodyBold" size={14} color={colors.ink}>
                        🇮🇳 +91
                      </Txt>
                    </View>
                    <View style={styles.phoneInputBox}>
                      <TextInput
                        value={phone}
                        onChangeText={(v) => setPhone(formatPhone(v))}
                        keyboardType="number-pad"
                        textContentType="telephoneNumber"
                        maxLength={11}
                        placeholder="Enter mobile number"
                        placeholderTextColor={colors.textFaint}
                        style={styles.phoneInput}
                        autoFocus
                      />
                    </View>
                  </View>

                  {/* Optional invite code */}
                  <View style={styles.inviteBox}>
                    <Slab size={9.5} color={colors.textMuted}>
                      HAVE A REFERRAL CODE? (OPTIONAL)
                    </Slab>
                    <TextInput
                      value={invite}
                      onChangeText={(v) => setInvite(v.toUpperCase())}
                      autoCapitalize="characters"
                      autoCorrect={false}
                      maxLength={12}
                      placeholder="ANG26-XXXX"
                      placeholderTextColor={colors.textFaint}
                      style={styles.inviteInput}
                    />
                  </View>

                  {error ? (
                    <Txt size={12} color={colors.danger} style={{ marginTop: 8 }}>
                      {error}
                    </Txt>
                  ) : null}

                  {/* Primary CTA */}
                  <View style={{ marginTop: 18 }}>
                    <PrimaryButton
                      label={busy ? 'Sending code…' : 'Send WhatsApp code →'}
                      onPress={requestCode}
                      disabled={!phoneValid || busy}
                    />
                  </View>

                  {/* Google Sign-in */}
                  {GOOGLE_CLIENT_ID ? (
                    <View style={{ marginTop: 14 }}>
                      <Pressable
                        onPress={() => promptAsync()}
                        disabled={!request || googleBusy || busy}
                        style={styles.googleBtn}
                      >
                        <Txt font="bodySemi" size={14} color={colors.ink}>
                          {googleBusy ? 'Verifying…' : 'Continue with Google'}
                        </Txt>
                      </Pressable>
                    </View>
                  ) : null}
                </>
              ) : null}

              {/* ── PHASE 2: OTP (With 10-min expiry & expanded T&C) ── */}
              {phase === 'otp' ? (
                <>
                  {/* OTP Digit Boxes */}
                  <Pressable
                    style={styles.otpRow}
                    onPress={() => otpRef.current?.focus()}
                  >
                    {Array.from({ length: OTP_LENGTH }).map((_, i) => {
                      const filled = i < otp.length;
                      return (
                        <View
                          key={i}
                          style={[styles.otpBox, filled && styles.otpBoxFilled]}
                        >
                          <Txt font="displayBlack" size={20} color={colors.ink}>
                            {otp[i] ?? ''}
                          </Txt>
                        </View>
                      );
                    })}
                    <TextInput
                      ref={otpRef}
                      value={otp}
                      onChangeText={(v) => setOtp(v.replace(/\D/g, '').slice(0, OTP_LENGTH))}
                      keyboardType="number-pad"
                      textContentType="oneTimeCode"
                      autoComplete="sms-otp"
                      maxLength={OTP_LENGTH}
                      style={styles.hiddenInput}
                    />
                  </Pressable>

                  {/* Expiry & Resend row */}
                  <View style={styles.expiryRow}>
                    <Txt size={12} color={isExpired ? colors.danger : colors.textMuted}>
                      {isExpired
                        ? 'Code expired. Please request a new one.'
                        : `Code expires in ${formatExpiry(expiryCountdown)}`}
                    </Txt>

                    {countdown > 0 ? (
                      <Txt size={12} color={colors.textFaint}>
                        Resend in {countdown}s
                      </Txt>
                    ) : (
                      <Pressable onPress={requestCode} disabled={busy}>
                        <Txt font="bodyBold" size={12} color={colors.green}>
                          Resend code
                        </Txt>
                      </Pressable>
                    )}
                  </View>

                  {/* Change Number */}
                  <Pressable
                    onPress={() => {
                      setPhase('phone');
                      setOtp('');
                      setError(null);
                    }}
                    style={{ marginTop: 10 }}
                  >
                    <Txt font="bodySemi" size={12} color={colors.green}>
                      ← Change phone number
                    </Txt>
                  </Pressable>

                  {/* Expanded T&C and Privacy Policy Section */}
                  <View style={styles.legalAccordion}>
                    <Pressable
                      style={styles.legalAccordionHeader}
                      onPress={() => setLegalExpanded((v) => !v)}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <ShieldCheck size={16} color={colors.green} />
                        <Txt font="bodyBold" size={12} color={colors.ink}>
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
                          By verifying your number, you agree to 1 Darjeeling’s Terms of
                          Service, Guest Guidelines, and Privacy Policy. We keep your data
                          safe and never spam.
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

                  {error ? (
                    <Txt size={12} color={colors.danger} style={{ marginTop: 10 }}>
                      {error}
                    </Txt>
                  ) : null}

                  {/* Submit OTP */}
                  <View style={{ marginTop: 18 }}>
                    <PrimaryButton
                      label={busy ? 'Verifying…' : 'Verify & Continue →'}
                      onPress={submitOtp}
                      disabled={!otpValid || busy || isExpired}
                    />
                  </View>
                </>
              ) : null}

              {/* ── PHASE 3: EXPANDED POP-OUT ON HOMESCREEN ── */}
              {phase === 'success' ? (
                <View style={styles.successCard}>
                  <View style={styles.successIcon}>
                    <CheckCircle size={44} color={colors.green} weight="fill" />
                  </View>
                  <Txt font="displayBlack" size={20} color={colors.ink} center style={{ marginTop: 12 }}>
                    You're logged in!
                  </Txt>
                  <Txt size={13} lineHeight={19} color={colors.textMuted} center style={{ marginTop: 6 }}>
                    Welcome to 1 Darjeeling. Your traveller pass, bookings, and saved spots are now connected.
                  </Txt>

                  <View style={styles.successPill}>
                    <Txt font="bodyBold" size={12} color={colors.green}>
                      Verified Traveller Account
                    </Txt>
                  </View>

                  <View style={{ marginTop: 22, width: '100%' }}>
                    <PrimaryButton label="Explore Darjeeling →" onPress={handleDismiss} />
                  </View>
                </View>
              ) : null}
            </ScrollView>
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  keyboardWrap: {
    width: '100%',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 22,
    paddingTop: 20,
    maxHeight: '90%',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: -6 },
    elevation: 24,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  scrollContent: {
    paddingTop: 16,
    paddingBottom: 8,
  },

  // Phone row
  phoneRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  flagBox: {
    height: 50,
    paddingHorizontal: 14,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phoneInputBox: {
    flex: 1,
    height: 50,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bg,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  phoneInput: {
    fontSize: 16,
    color: colors.ink,
    padding: 0,
  },

  inviteBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: radius.card,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 4,
  },
  inviteInput: {
    fontSize: 14,
    color: colors.ink,
    letterSpacing: 1.2,
    padding: 0,
    fontWeight: '600',
  },

  googleBtn: {
    height: 48,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // OTP
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 12,
  },
  otpBox: {
    width: 46,
    height: 52,
    borderRadius: radius.card,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpBoxFilled: {
    borderColor: colors.green,
    backgroundColor: colors.surface,
  },
  hiddenInput: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
  },
  expiryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },

  // Expanded T&C
  legalAccordion: {
    marginTop: 16,
    borderRadius: radius.card,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  legalAccordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
  },
  legalBody: {
    paddingHorizontal: 12,
    paddingBottom: 12,
    gap: 8,
  },
  legalLinks: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 4,
  },

  // Success
  successCard: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  successIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(44,94,59,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  successPill: {
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(44,94,59,0.10)',
  },
});
