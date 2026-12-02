import * as AppleAuthentication from 'expo-apple-authentication';
import * as AuthSession from 'expo-auth-session';
import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import { useRouter } from 'expo-router';
import { Compass, ShieldCheck, Storefront } from 'phosphor-react-native';
import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ApiError, isApiEnabled } from '@/api/client';
import { appleSignIn, googleSignIn, myProvider, sendWhatsAppOtp, verifyOtp } from '@/api/endpoints';
import type { UserDTO } from '@/api/types';
import { useI18n } from '@/i18n';
import { OTP_COUNTRIES, otpPhone, type OtpCountry } from '@/lib/phoneRegions';
import { useStore } from '@/state/store';
import { colors, radius } from '@/theme';

import { PrimaryButton } from './ui';
import { Slab, Txt } from './Txt';
import { openLegal } from '@/lib/legal';
import { getPendingInvite } from '@/provider/pendingInvite';

WebBrowser.maybeCompleteAuthSession();

const GOOGLE_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '';
const OTP_LENGTH = 6;
// The store reviewer's fixed code (REVIEW_OTP on the server) is at least 10 digits, so the box
// also takes a longer code. A 6-digit box made the reviewer sign-in impossible from the app.
const REVIEW_CODE_MIN = 10;
const REVIEW_CODE_MAX = 24;
/** Matches the server's OTP_TTL_SECONDS default (backend/src/config.ts). The server decides. */
const OTP_EXPIRY_SECONDS = 600;
const RESEND_SECONDS = 30;

export type LoginPhase = 'phone' | 'otp';

/**
 * Sign in with a phone number and a WhatsApp code. One form behind both the home-screen popup
 * (LoginModal) and the full sign-in screen that gated screens send guests to, so the two cannot
 * drift apart.
 *
 * There is no mock path. Every code is checked by the server; a server that cannot send one is
 * an error the user sees, not a silent skip to the code step.
 *
 * The first step asks only for the number. The server says whether that number already has an
 * account, and only a new one is asked for a name, on the code step, since the server needs it
 * to create the account.
 */
export type LoginRole = 'tourist' | 'provider';

export function LoginForm({
  onSignedIn,
  onPhaseChange,
  initialRole = 'tourist',
}: {
  /** `role` is the side picked above the number. A host's screen has already been opened. */
  onSignedIn: (user: UserDTO, role: LoginRole) => void;
  /** Which card is picked at first (a "List your business" link opens it on Host). */
  initialRole?: LoginRole;
  /** `display` is the number as shown to the user, dial code included, e.g. `+91 98832 41067`. */
  onPhaseChange?: (phase: LoginPhase, display: string) => void;
}) {
  const { t } = useI18n();
  const { startSession, setMode } = useStore();
  const router = useRouter();
  const live = isApiEnabled();
  // Board, Login flow: WhatsApp, then "As Traveller" or "As a Host" (the website's two cards).
  const [role, setRole] = useState<LoginRole>(initialRole);

  /**
   * After any sign-in: Host opens the business side (the dashboard for a business that exists,
   * the sign-up for one that does not); Traveller carries on where they were.
   */
  const finish = async (user: UserDTO) => {
    await startSession(user);
    if (role === 'provider') {
      const business = await myProvider().catch(() => null);
      if (business) {
        setMode('provider');
        router.replace('/(provider)/dashboard' as never);
      } else {
        router.replace('/provider/join' as never);
      }
    } else {
      setMode('tourist');
    }
    onSignedIn(user, role);
  };

  const [phase, setPhaseState] = useState<LoginPhase>('phone');
  // India, Nepal, Bangladesh or Bhutan, as on the website's sign-in.
  const [country, setCountry] = useState<OtpCountry>(OTP_COUNTRIES[0]);
  const [pickingCountry, setPickingCountry] = useState(false);
  const [phone, setPhone] = useState('');
  // Filled in when the host came from a shortcut link with an invite code.
  const [invite, setInvite] = useState(() => getPendingInvite());
  const [isNew, setIsNew] = useState(false);
  const [name, setName] = useState('');
  const [otp, setOtp] = useState('');
  const [resendIn, setResendIn] = useState(0);
  const [expiresIn, setExpiresIn] = useState(OTP_EXPIRY_SECONDS);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  // Sign in with Apple: required on iPhone because Google sign-in is offered (App Store 4.8).
  const [appleAvailable, setAppleAvailable] = useState(false);
  const [appleBusy, setAppleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const otpRef = useRef<TextInput>(null);

  const e164 = otpPhone(phone, country);
  const phoneValid = e164 !== null;
  const expired = phase === 'otp' && expiresIn <= 0;
  const nameValid = !isNew || name.trim().length > 0;
  const codeComplete = otp.length === OTP_LENGTH || otp.length >= REVIEW_CODE_MIN;
  const canVerify = codeComplete && phoneValid && nameValid && !expired && !busy;

  const setPhase = (next: LoginPhase) => {
    setPhaseState(next);
    onPhaseChange?.(next, `${country.code} ${formatPhone(phone, country.digits)}`);
  };

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  useEffect(() => {
    if (phase !== 'otp' || expiresIn <= 0) return;
    const timer = setTimeout(() => setExpiresIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [phase, expiresIn]);

  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: GOOGLE_CLIENT_ID,
      redirectUri: AuthSession.makeRedirectUri({
        ...(Platform.OS !== 'web' ? { scheme: 'aangan' } : {}),
      }),
      scopes: ['openid', 'profile', 'email'],
    },
    AuthSession.useAutoDiscovery('https://accounts.google.com'),
  );

  useEffect(() => {
    if (response?.type !== 'success' || !response.params.id_token) return;
    const idToken = response.params.id_token;
    setGoogleBusy(true);
    setError(null);
    googleSignIn(idToken)
      .then(async (res) => {
        await finish(res.user);
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setGoogleBusy(false));
    // Only a new response should start a sign-in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [response]);

  useEffect(() => {
    if (Platform.OS !== 'ios' || !live) return;
    AppleAuthentication.isAvailableAsync()
      .then(setAppleAvailable)
      .catch(() => setAppleAvailable(false));
  }, [live]);

  const signInWithApple = async () => {
    if (appleBusy) return;
    setAppleBusy(true);
    setError(null);
    try {
      // Apple gets the hash of a one-time value and the server gets the value itself, so the
      // token can only be used for this sign-in.
      const rawNonce = Crypto.randomUUID();
      const nonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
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
    if (!e164 || busy || !live) return;
    setBusy(true);
    setError(null);
    try {
      const res = await sendWhatsAppOtp(e164);
      setIsNew(!res.exists);
      setOtp('');
      setResendIn(RESEND_SECONDS);
      setExpiresIn(OTP_EXPIRY_SECONDS);
      setPhase('otp');
      setTimeout(() => otpRef.current?.focus(), 250);
    } catch (err) {
      setError(
        err instanceof ApiError && (err.status === 0 || err.status >= 500)
          ? t('whatsappDeliveryFailed')
          : (err as Error).message,
      );
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (!canVerify || !e164) return;
    setBusy(true);
    setError(null);
    try {
      const res = await verifyOtp({
        phone: e164,
        otp,
        ...(isNew ? { name: name.trim() } : {}),
        ...(invite.trim() ? { referral_code: invite.trim() } : {}),
      });
      await finish(res.user);
    } catch (err) {
      setError((err as Error).message || 'That code did not work. Check it and try again.');
    } finally {
      setBusy(false);
    }
  };

  const mmss = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  if (!live) {
    return (
      <View style={styles.notice}>
        <Txt size={13} lineHeight={19} color={colors.textBody}>
          Signing in needs the aangan server, and this build is not connected to one.
        </Txt>
      </View>
    );
  }

  if (phase === 'phone') {
    return (
      <View>
        <View style={styles.roleRow} accessibilityRole="radiogroup">
          {([
            { key: 'tourist' as const, Icon: Compass, title: t('loginRoleTraveller'), body: t('loginRoleTravellerBody') },
            { key: 'provider' as const, Icon: Storefront, title: t('loginRoleHost'), body: t('loginRoleHostBody') },
          ]).map(({ key, Icon, title, body }) => {
            const on = role === key;
            return (
              <Pressable key={key} onPress={() => setRole(key)} accessibilityRole="radio" accessibilityState={{ checked: on }}
                accessibilityLabel={title} testID={`role-${key}`} style={[styles.roleCard, on && styles.roleCardOn]}>
                <Icon size={22} color={on ? colors.green : colors.textMuted} weight={on ? 'fill' : 'regular'} />
                <Txt font="bodyBold" size={13.5} color={on ? colors.green : colors.ink} style={{ marginTop: 6 }}>{title}</Txt>
                <Txt size={11.5} lineHeight={15} color={colors.textMuted} style={{ marginTop: 2 }}>{body}</Txt>
              </Pressable>
            );
          })}
        </View>
        <Slab size={9.5} color={colors.textMuted} style={{ marginTop: 16 }}>
          {t('loginPhoneLabel').toUpperCase()}
        </Slab>
        <View style={[styles.phoneRow, { marginTop: 6 }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Country code ${country.country} ${country.code}. Change`}
            accessibilityState={{ expanded: pickingCountry }}
            onPress={() => setPickingCountry((v) => !v)}
            style={styles.dialCode}
            testID="login-country"
          >
            <Txt font="bodyBold" size={15} color={colors.ink}>
              {country.iso} {country.code} ▾
            </Txt>
          </Pressable>
          <View style={styles.inputBox}>
            <TextInput
              value={phone}
              onChangeText={(v) => setPhone(formatPhone(v, country.digits, country.code))}
              onSubmitEditing={requestCode}
              keyboardType="phone-pad"
              textContentType="telephoneNumber"
              autoComplete="tel"
              placeholder="Mobile number"
              placeholderTextColor={colors.textFaint}
              accessibilityLabel="Mobile number"
              style={styles.phoneInput}
            />
          </View>
        </View>

        {pickingCountry ? (
          <View style={styles.countryList} testID="login-country-list">
            {OTP_COUNTRIES.map((c) => (
              <Pressable
                key={c.iso}
                accessibilityRole="button"
                accessibilityState={{ selected: c.iso === country.iso }}
                onPress={() => {
                  setCountry(c);
                  setPhone((v) => formatPhone(v, c.digits, c.code));
                  setPickingCountry(false);
                }}
                style={[styles.countryRow, c.iso === country.iso && styles.countryRowOn]}
              >
                <Txt size={14} color={colors.ink}>
                  {c.flag} {c.country}
                </Txt>
                <Txt font="bodyBold" size={14} color={colors.textMuted}>
                  {c.code}
                </Txt>
              </Pressable>
            ))}
          </View>
        ) : null}

        <Txt size={11.5} lineHeight={16} color={colors.textMuted} style={{ marginTop: 8 }}>
          {t('loginPhoneHint')}
        </Txt>

        {error ? <ErrorText>{error}</ErrorText> : null}

        <PrimaryButton
          label={busy ? t('sending') : t('sendCode')}
          onPress={requestCode}
          disabled={!phoneValid || busy}
          style={{ marginTop: 18 }}
        />

        {GOOGLE_CLIENT_ID ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void promptAsync()}
            disabled={!request || googleBusy || busy}
            style={({ pressed }) => [styles.googleBtn, pressed && { opacity: 0.7 }]}
          >
            <Txt font="bodySemi" size={14} color={colors.ink}>
              {googleBusy ? t('verifying') : 'Continue with Google'}
            </Txt>
          </Pressable>
        ) : null}

        {appleAvailable ? (
          <View style={{ marginTop: 10, opacity: appleBusy || busy ? 0.6 : 1 }} pointerEvents={appleBusy || busy ? 'none' : 'auto'}>
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
              cornerRadius={24}
              style={styles.appleBtn}
              onPress={() => void signInWithApple()}
            />
          </View>
        ) : null}

        <Txt size={11.5} color={colors.textFaint} center style={{ marginTop: 14 }}>
          {t('legal')}
        </Txt>
      </View>
    );
  }

  return (
    <View>
      <Pressable
        style={styles.otpRow}
        onPress={() => otpRef.current?.focus()}
        accessibilityRole="button"
        accessibilityLabel={t('otpLabel', { count: OTP_LENGTH })}
      >
        {otp.length > OTP_LENGTH ? (
          <View style={[styles.otpBox, styles.otpBoxFilled, styles.otpLong]}>
            <Txt font="displayBlack" size={18} color={colors.ink} numberOfLines={1}>
              {otp}
            </Txt>
          </View>
        ) : (
          Array.from({ length: OTP_LENGTH }).map((_, i) => (
            <View key={i} style={[styles.otpBox, i < otp.length && styles.otpBoxFilled]}>
              <Txt font="displayBlack" size={20} color={colors.ink}>
                {otp[i] ?? ''}
              </Txt>
            </View>
          ))
        )}
        <TextInput
          ref={otpRef}
          value={otp}
          onChangeText={(v) => setOtp(v.replace(/\D/g, '').slice(0, REVIEW_CODE_MAX))}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          maxLength={REVIEW_CODE_MAX}
          accessibilityLabel="One time code"
          style={styles.hiddenInput}
        />
      </Pressable>

      <View style={styles.timerRow}>
        <Txt size={12} color={expired ? colors.danger : colors.textMuted}>
          {expired ? 'Code expired. Ask for a new one.' : `Code expires in ${mmss(expiresIn)}`}
        </Txt>
        {resendIn > 0 ? (
          <Txt size={12} color={colors.textFaint}>
            {t('otpResendIn')} {resendIn}s
          </Txt>
        ) : (
          <Pressable accessibilityRole="button" onPress={requestCode} disabled={busy} hitSlop={8}>
            <Txt font="bodyBold" size={12} color={colors.green}>
              {t('otpResend')}
            </Txt>
          </Pressable>
        )}
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => {
          setPhase('phone');
          setOtp('');
          setError(null);
        }}
        hitSlop={8}
        style={{ marginTop: 10, alignSelf: 'flex-start' }}
      >
        <Txt font="bodySemi" size={12} color={colors.green}>
          ← {t('changeNumber')}
        </Txt>
      </Pressable>

      {isNew ? (
        <View style={[styles.inputBox, styles.inviteBox, { marginTop: 16 }]}>
          <Slab size={9.5} color={colors.textMuted}>
            {t('loginNameLabel').toUpperCase()}
          </Slab>
          <TextInput
            value={name}
            onChangeText={setName}
            autoCapitalize="words"
            textContentType="name"
            autoComplete="name"
            placeholder={t('loginNamePlaceholder')}
            placeholderTextColor={colors.textFaint}
            accessibilityLabel="Your name"
            style={styles.inviteInput}
          />
        </View>
      ) : null}
      {isNew ? (
        <View style={[styles.inputBox, styles.inviteBox, { marginTop: 12 }]}>
          <Slab size={9.5} color={colors.textMuted}>
            {t('loginReferralLabel').toUpperCase()}
          </Slab>
          <TextInput
            value={invite}
            onChangeText={(v) => setInvite(v.toUpperCase())}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={12}
            placeholder="ANG26-XXXXXX"
            placeholderTextColor={colors.textFaint}
            accessibilityLabel="Referral code"
            style={styles.inviteInput}
          />
        </View>
      ) : null}

      {error ? <ErrorText>{error}</ErrorText> : null}

      {/* Above the terms, not under them: with the number keyboard open the button used to sit
          half-hidden behind it, and the person had to know to scroll or dismiss the keyboard. */}
      <PrimaryButton
        label={busy ? t('verifying') : t('verifyContinue')}
        onPress={verify}
        disabled={!canVerify}
        style={{ marginTop: 18 }}
      />

      {/* Shown in full, not folded away: agreeing happens on this tap. */}
      <View style={styles.legal}>
        <View style={styles.legalHead}>
          <ShieldCheck size={16} color={colors.green} />
          <Txt font="bodyBold" size={12.5} color={colors.ink}>
            Terms of Service and Privacy Policy
          </Txt>
        </View>
        <Txt size={12} lineHeight={17} color={colors.textMuted} style={{ marginTop: 6 }}>
          By verifying your number you agree to aangan's Terms of Service and Privacy Policy. We use
          your number to sign you in and to put you in touch with hosts you book.
        </Txt>
        <View style={styles.legalLinks}>
          <Pressable accessibilityRole="link" onPress={() => void openLegal('terms', 'Could not open the terms')}>
            <Txt font="bodyBold" size={12} color={colors.green} style={styles.link}>
              Terms of Service ↗
            </Txt>
          </Pressable>
          <Pressable
            accessibilityRole="link"
            onPress={() => void openLegal('privacy', 'Could not open the privacy policy')}
          >
            <Txt font="bodyBold" size={12} color={colors.green} style={styles.link}>
              Privacy Policy ↗
            </Txt>
          </Pressable>
        </View>
      </View>

    </View>
  );
}

function ErrorText({ children }: { children: string }) {
  return (
    <Txt size={12.5} color={colors.danger} style={{ marginTop: 10 }}>
      {children}
    </Txt>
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

const styles = StyleSheet.create({
  roleRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  roleCard: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.tile, padding: 12, backgroundColor: colors.surface },
  roleCardOn: { borderColor: colors.green, backgroundColor: 'rgba(133,111,64,0.06)' },
  notice: {
    padding: 14,
    borderRadius: radius.card,
    backgroundColor: colors.mist,
  },
  phoneRow: { flexDirection: 'row', gap: 10 },

  countryList: { marginTop: 8, borderRadius: radius.input, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, overflow: 'hidden' },
  countryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 12 },
  countryRowOn: { backgroundColor: colors.mist },
  dialCode: {
    height: 52,
    paddingHorizontal: 14,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputBox: {
    flex: 1,
    minHeight: 52,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bg,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  phoneInput: {
    fontFamily: 'NotoSans_600SemiBold',
    fontSize: 16,
    letterSpacing: 0.6,
    color: colors.ink,
    paddingVertical: 12,
  },
  inviteBox: { flex: 0, marginTop: 12, paddingVertical: 10, gap: 2 },
  inviteInput: {
    fontFamily: 'NotoSans_600SemiBold',
    fontSize: 15,
    letterSpacing: 1,
    color: colors.ink,
    padding: 0,
    paddingVertical: 4,
  },
  // Apple's own button: a fixed height and full width, as its guidelines ask.
  appleBtn: { width: '100%', height: 48 },
  googleBtn: {
    marginTop: 12,
    height: 48,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },

  otpRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  otpBox: {
    width: 46,
    height: 54,
    borderRadius: radius.card,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpBoxFilled: { borderColor: colors.green, backgroundColor: colors.surface },
  otpLong: { flex: 1, width: undefined, paddingHorizontal: 12 },
  hiddenInput: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  timerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },

  legal: {
    marginTop: 16,
    padding: 14,
    borderRadius: radius.card,
    backgroundColor: colors.mist,
    borderWidth: 1,
    borderColor: colors.greenTintBorder,
  },
  legalHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legalLinks: { flexDirection: 'row', gap: 18, marginTop: 10 },
  link: { textDecorationLine: 'underline' },
});
