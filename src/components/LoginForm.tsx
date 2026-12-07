import * as AppleAuthentication from 'expo-apple-authentication';
import * as AuthSession from 'expo-auth-session';
import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { AgText, Box, Button, FieldError, Icon, PageHead, Press, Status, TextField, useAg, useAgStyles, type Ag } from '@/ag';
import { ApiError, isApiEnabled } from '@/api/client';
import { appleSignIn, googleSignIn, myProvider, sendWhatsAppOtp, verifyOtp } from '@/api/endpoints';
import type { UserDTO } from '@/api/types';
import { useI18n } from '@/i18n';
import { openLegal } from '@/lib/legal';
import { clearLoginPrefill, readLoginPrefill } from '@/lib/loginPrefill';
import { OTP_COUNTRIES, otpPhone, type OtpCountry } from '@/lib/phoneRegions';
import { getPendingInvite } from '@/provider/pendingInvite';
import { useStore } from '@/state/store';

WebBrowser.maybeCompleteAuthSession();

const GOOGLE_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '';
/** Seconds before "Resend code" opens, as on the website. */
const RESEND_SECONDS = 30;

/** 1 the phone number, 2 the code, 3 a new account's name and referral code. */
export type LoginPhase = 'phone' | 'otp' | 'details';
export type LoginRole = 'tourist' | 'provider';

/**
 * Sign in as the website's (frontend/src/pages/Login.tsx), in three steps:
 *   1. "Your phone number": the number, the I Agree box (Terms, Privacy Policy, 18 or older), and
 *      Continue. Nothing goes out, no code and no Google or Apple prompt, until it is ticked.
 *   2. "Enter the code": the code alone. An existing account signs in here.
 *   3. "One last step": only for a new number, once the code is accepted (the server answers
 *      `name_required` without using the code up): the name and an optional referral code.
 * There is no Traveller / Host question: the side comes from where they came from (`initialRole`).
 * One form behind both the home-screen dialog (LoginModal) and the sign-in screen.
 */
export function LoginForm({
  onSignedIn,
  onPhaseChange,
  initialRole = 'tourist',
  showHead = true,
}: {
  onSignedIn: (user: UserDTO, role: LoginRole) => void;
  initialRole?: LoginRole;
  /** `display` is the number with its dial code, e.g. `+919883241067`. */
  onPhaseChange?: (phase: LoginPhase, display: string) => void;
  /** The dialog draws its own title; the screen shows the website's page heads. */
  showHead?: boolean;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const { startSession, setMode } = useStore();
  const router = useRouter();
  const live = isApiEnabled();
  const role = initialRole;

  const [phase, setPhaseState] = useState<LoginPhase>('phone');
  const [country, setCountry] = useState<OtpCountry>(OTP_COUNTRIES[0]);
  const [pickingCountry, setPickingCountry] = useState(false);
  // The host sign-up hands over the WhatsApp number it asked for and whether I Agree was ticked
  // there (website Login.tsx readLoginPrefill), so the host does not type it twice. Still editable.
  const [prefill] = useState(readLoginPrefill);
  const [phone, setPhone] = useState(() => prefill.phone || '');
  const [agreed, setAgreed] = useState(() => !!prefill.agreed);
  const [otp, setOtp] = useState('');
  const [name, setName] = useState('');
  // Filled in when the person came from an invite link with a code.
  const [referral, setReferral] = useState(() => getPendingInvite());
  const [mockOtp, setMockOtp] = useState('');
  const [sentChannel, setSentChannel] = useState('');
  const [resendIn, setResendIn] = useState(0);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  // Sign in with Apple: required on iPhone because Google sign-in is offered (App Store 4.8).
  const [appleAvailable, setAppleAvailable] = useState(false);
  const [appleBusy, setAppleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const e164 = otpPhone(phone, country);

  const setPhase = (next: LoginPhase) => {
    setPhaseState(next);
    onPhaseChange?.(next, e164 ?? '');
  };

  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  /** A business goes on to its dashboard (or the sign-up); a traveller carries on where they were. */
  const finish = async (user: UserDTO) => {
    clearLoginPrefill();
    await startSession(user);
    if (role === 'provider') {
      const business = await myProvider().catch(() => null);
      setMode('provider');
      router.replace((business ? '/(provider)/dashboard' : '/provider/join') as never);
    } else {
      setMode('tourist');
    }
    onSignedIn(user, role);
  };

  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: GOOGLE_CLIENT_ID,
      redirectUri: AuthSession.makeRedirectUri({ ...(Platform.OS !== 'web' ? { scheme: 'aangan' } : {}) }),
      scopes: ['openid', 'profile', 'email'],
    },
    AuthSession.useAutoDiscovery('https://accounts.google.com'),
  );

  useEffect(() => {
    if (response?.type !== 'success' || !response.params.id_token) return;
    setGoogleBusy(true);
    setError(null);
    googleSignIn(response.params.id_token)
      .then((res) => finish(res.user))
      .catch((err) => setError((err as Error).message || t('lgGoogleFailed')))
      .finally(() => setGoogleBusy(false));
    // Only a new response should start a sign-in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [response]);

  useEffect(() => {
    if (Platform.OS !== 'ios' || !live) return;
    AppleAuthentication.isAvailableAsync().then(setAppleAvailable).catch(() => setAppleAvailable(false));
  }, [live]);

  const needAgree = () => {
    if (agreed) return false;
    setError(t('lgAgreeNeeded'));
    return true;
  };

  const signInWithApple = async () => {
    if (appleBusy || needAgree()) return;
    setAppleBusy(true);
    setError(null);
    try {
      // Apple gets the hash of a one-time value and the server the value itself, so the token
      // can only be used for this sign-in.
      const rawNonce = Crypto.randomUUID();
      const nonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
        nonce,
      });
      if (!credential.identityToken) throw new Error('Apple did not return a sign-in token. Please try again.');
      const fullName = [credential.fullName?.givenName, credential.fullName?.familyName].filter(Boolean).join(' ');
      const res = await appleSignIn({ identityToken: credential.identityToken, rawNonce, name: fullName || null });
      await finish(res.user);
    } catch (err) {
      // Closing Apple's sheet is a choice, not an error.
      if ((err as { code?: string })?.code !== 'ERR_REQUEST_CANCELED') setError((err as Error).message);
    } finally {
      setAppleBusy(false);
    }
  };

  const requestCode = async () => {
    if (!e164 || busy || !live || needAgree()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await sendWhatsAppOtp(e164);
      setMockOtp(res.mock_otp || '');
      setSentChannel(res.channel || '');
      setOtp('');
      setResendIn(RESEND_SECONDS);
      setPhase('otp');
    } catch (err) {
      setError((err as Error).message || t('lgSendFailed'));
    } finally {
      setBusy(false);
    }
  };

  // Step 2: the code alone. A new number with the right code moves on to step 3.
  const verify = async () => {
    if (!e164 || busy || otp.length < 6) return;
    setBusy(true);
    setError(null);
    try {
      const res = await verifyOtp({ phone: e164, otp, role, consent: agreed });
      await finish(res.user);
    } catch (err) {
      const nameRequired = err instanceof ApiError
        && (err.code === 'name_required' || err.message === 'Name is required for registration');
      if (nameRequired) setPhase('details');
      else setError((err as Error).message || t('lgInvalidOtp'));
    } finally {
      setBusy(false);
    }
  };

  // Step 3: the new account's name and an optional referral code, with the code already accepted.
  const createAccount = async () => {
    if (!e164 || busy) return;
    if (!name.trim()) { setError(t('lgBadName')); return; }
    setBusy(true);
    setError(null);
    try {
      const res = await verifyOtp({
        phone: e164, otp, name: name.trim(), role, consent: agreed,
        ...(referral.trim() ? { referral_code: referral.trim() } : {}),
      });
      await finish(res.user);
    } catch (err) {
      // The code ran out while the name was being typed: say so; "Send a new code" is below.
      setError((err as Error).message || t('lgInvalidOtp'));
    } finally {
      setBusy(false);
    }
  };

  if (!live) {
    return (
      <Box flat>
        <AgText variant="small" color={c.ink7}>Signing in needs the aangan server, and this build is not connected to one.</AgText>
      </Box>
    );
  }

  const err = error ? <AgText variant="small" color={c.fail} accessibilityRole="alert" testID="login-error">{error}</AgText> : null;

  if (phase === 'phone') {
    return (
      <View style={styles.form} testID="login-step-1">
        {showHead ? <PageHead title={t('lgPhoneQ')} sub={t('lgLead')} /> : null}
        <View style={{ gap: 6 }}>
          <AgText variant="label" color={c.inkStrong}>{t('lgPhoneLabel')}</AgText>
          <View style={styles.phoneRow}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${t('lgCountryCode')} ${country.country} ${country.code}`}
              accessibilityState={{ expanded: pickingCountry }} onPress={() => setPickingCountry((v) => !v)}
              style={[styles.dial, { borderColor: c.outline, backgroundColor: c.surface }]} testID="login-country">
              <AgText variant="body" color={c.inkStrong}>{country.iso} {country.code} ▾</AgText>
            </Pressable>
            <View style={{ flex: 1, minWidth: 0 }}>
              <TextField value={phone} onChangeText={(v) => setPhone(formatPhone(v, country.digits, country.code))}
                onSubmitEditing={() => void requestCode()} keyboardType="phone-pad" textContentType="telephoneNumber" autoComplete="tel"
                placeholder={'0'.repeat(country.digits)} accessibilityLabel={t('lgPhoneLabel')} testID="login-phone" />
            </View>
          </View>
          {pickingCountry ? (
            <View style={[styles.countryList, { borderColor: c.hairline, backgroundColor: c.surface }]} testID="login-country-list">
              {OTP_COUNTRIES.map((opt) => (
                <Pressable key={opt.iso} accessibilityRole="button" accessibilityState={{ selected: opt.iso === country.iso }}
                  onPress={() => { setCountry(opt); setPhone(''); setPickingCountry(false); }}
                  style={[styles.countryRow, opt.iso === country.iso && { backgroundColor: c.soft }]}>
                  <AgText variant="body" color={c.inkStrong}>{opt.iso} {opt.code}</AgText>
                  <AgText variant="small">{opt.country}</AgText>
                </Pressable>
              ))}
            </View>
          ) : null}
          <AgText variant="small" style={{ fontSize: 12, lineHeight: 16 }} testID="login-phone-hint">{t('lgPhoneHint')}</AgText>
        </View>

        {/* Consent, asked for plainly rather than assumed from "by continuing". */}
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: agreed }} onPress={() => { setAgreed((v) => !v); setError(null); }}
          style={styles.agree} testID="login-consent">
          <View style={[styles.box, { borderColor: agreed ? c.r : c.outline, backgroundColor: agreed ? c.r : c.surface }]} testID="login-agree">
            {agreed ? <Icon name="check" size={14} color={c.onR} /> : null}
          </View>
          <AgText variant="small" color={c.ink7} style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>
            <AgText variant="small" color={c.inkStrong} style={styles.b}>{t('lgAgree')}</AgText>{' '}
            {t('lgAgreeTo')}{' '}
            <AgText variant="small" color={c.ink7} style={styles.link} onPress={() => void openLegal('terms', 'Could not open the terms')}>{t('lgTerms')}</AgText>{' '}
            {t('lgAnd')}{' '}
            <AgText variant="small" color={c.ink7} style={styles.link} onPress={() => void openLegal('privacy', 'Could not open the privacy policy')}>{t('lgPrivacy')}</AgText>.
          </AgText>
        </Pressable>

        <Button variant="primary" go label={busy ? t('agBkLoading') : t('lgContinue')} disabled={busy || !e164 || !agreed}
          onPress={() => void requestCode()} style={styles.self} testID="login-send-otp" />
        {GOOGLE_CLIENT_ID ? (
          <Button icon="google" label={googleBusy ? t('agBkLoading') : t('lgGoogle')} disabled={!request || googleBusy || busy || !agreed}
            onPress={() => { if (!needAgree()) void promptAsync(); }} style={styles.self} testID="login-google" />
        ) : null}
        {appleAvailable ? (
          <View style={{ opacity: appleBusy || busy || !agreed ? 0.6 : 1 }} pointerEvents={appleBusy || busy ? 'none' : 'auto'}>
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
              cornerRadius={24}
              style={styles.appleBtn}
              onPress={() => void signInWithApple()}
            />
          </View>
        ) : null}
        {err}
      </View>
    );
  }

  if (phase === 'otp') {
    return (
      <View style={styles.form} testID="login-step-2">
        {showHead ? <PageHead title={t('lgCodeQ')} /> : null}
        {sentChannel ? (
          <AgText variant="small" testID="login-sent-via">
            {t(sentChannel === 'whatsapp' ? 'lgSentWhatsApp' : 'lgSentSms', { phone: e164 ?? '' })}
          </AgText>
        ) : null}
        {mockOtp ? (
          <Box flat style={{ gap: 4 }}>
            <AgText variant="small" color={c.inkStrong}>
              <AgText variant="small" color={c.inkStrong} style={styles.b}>{t('lgMockOtp')}</AgText> {mockOtp}
            </AgText>
            <AgText variant="small">{t('lgMockNote')}</AgText>
          </Box>
        ) : null}
        {/* Up to 16 digits, not 6: the store reviewer signs in with a fixed longer code. */}
        <TextField autoFocus label={t('lgOtpLabel')} value={otp} onChangeText={(v) => setOtp(v.replace(/\D/g, '').slice(0, 16))}
          keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="sms-otp" maxLength={16} placeholder="––––––"
          onSubmitEditing={() => void verify()} style={{ letterSpacing: 4, fontSize: 18 }} testID="login-otp" />
        <Button variant="primary" go label={busy ? t('agBkLoading') : t('lgVerify')} disabled={busy || otp.length < 6}
          onPress={() => void verify()} style={styles.self} testID="login-verify" />
        <View style={styles.resend} testID="login-resend">
          <AgText variant="small">{t('lgResendPrompt')} </AgText>
          {resendIn > 0 ? (
            <AgText variant="small" style={{ fontVariant: ['tabular-nums'] }}>{t('lgResendIn', { seconds: resendIn })}</AgText>
          ) : (
            <Press accessibilityRole="button" onPress={() => void requestCode()} disabled={busy} testID="login-resend-btn">
              <AgText variant="small" color={c.r} style={styles.b}>{t('lgResend')}</AgText>
            </Press>
          )}
        </View>
        <Button variant="text" label={t('lgChangeNumber')} onPress={() => { setPhase('phone'); setOtp(''); setError(null); }}
          style={{ alignSelf: 'center' }} testID="login-change-number" />
        {err}
      </View>
    );
  }

  return (
    <View style={styles.form} testID="login-step-3">
      {showHead ? <PageHead title={t('lgDetailsH')} sub={t('lgDetailsS')} /> : null}
      <Status tone="ok" style={styles.self} testID="login-verified">{`✓ ${t('lgVerified')} · ${e164 ?? ''}`}</Status>
      <TextField label={t('lgNameQ')} value={name} onChangeText={setName} autoCapitalize="words" textContentType="name" autoComplete="name"
        maxLength={80} autoFocus testID="login-name" />
      <TextField label={t('lgReferralLabel')} value={referral} onChangeText={(v) => setReferral(v.toUpperCase().slice(0, 20))}
        autoCapitalize="characters" autoCorrect={false} autoComplete="off" placeholder="ANG26-XXXXXX" style={{ letterSpacing: 1 }} testID="login-referral" />
      <Button variant="primary" go label={busy ? t('agBkLoading') : t('lgContinue')} disabled={busy || !name.trim()}
        onPress={() => void createAccount()} style={styles.self} testID="login-create" />
      {error ? (
        <Button variant="text" label={t('lgNewCode')} disabled={busy} onPress={() => void requestCode()} style={{ alignSelf: 'center' }} testID="login-new-code" />
      ) : null}
      <FieldError testID="login-error">{error}</FieldError>
    </View>
  );
}

/**
 * Groups a national number as `98765 43210`. Autofill and paste deliver the whole international
 * number (`+91 98765 43210`), so when `dialCode` is given a leading country code is dropped first.
 */
export function formatPhone(raw: string, maxDigits = 10, dialCode?: string) {
  let d = raw.replace(/\D/g, '');
  const dial = dialCode?.replace(/\D/g, '');
  if (dial && d.startsWith(dial) && (raw.trim().startsWith('+') || d.length > maxDigits)) {
    d = d.slice(dial.length);
  }
  if (d.length > maxDigits && d.startsWith('0')) d = d.replace(/^0+/, '');
  d = d.slice(0, maxDigits);
  return d.length > 5 ? `${d.slice(0, 5)} ${d.slice(5)}` : d;
}

const makeStyles = (_: Ag) => StyleSheet.create({
  form: { gap: 16 },
  self: { alignSelf: 'flex-start' },
  phoneRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  dial: { height: 52, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  countryList: { borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  countryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 14, minHeight: 48 },
  agree: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, minHeight: 44 },
  box: { width: 20, height: 20, borderRadius: 4, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  b: { fontFamily: 'NotoSans_500Medium' },
  link: { textDecorationLine: 'underline' },
  resend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' },
  appleBtn: { width: '100%', height: 48 },
});
