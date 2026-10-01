import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { ShieldCheck } from 'phosphor-react-native';
import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ApiError, isApiEnabled } from '@/api/client';
import { googleSignIn, sendWhatsAppOtp, verifyOtp } from '@/api/endpoints';
import type { UserDTO } from '@/api/types';
import { useI18n } from '@/i18n';
import { openLegal } from '@/lib/legal';
import { OTP_COUNTRIES, otpPhone, type OtpCountry } from '@/lib/phoneRegions';
import { useStore } from '@/state/store';
import { colors, radius } from '@/theme';

import { PrimaryButton } from './ui';
import { Slab, Txt } from './Txt';

WebBrowser.maybeCompleteAuthSession();

const GOOGLE_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '';
const OTP_LENGTH = 6;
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
export function LoginForm({
  onSignedIn,
  onPhaseChange,
}: {
  onSignedIn: (user: UserDTO) => void;
  /** `display` is the number as shown to the user, dial code included, e.g. `+91 98832 41067`. */
  onPhaseChange?: (phase: LoginPhase, display: string) => void;
}) {
  const { t } = useI18n();
  const { startSession } = useStore();
  const live = isApiEnabled();

  const [phase, setPhaseState] = useState<LoginPhase>('phone');
  const [country, setCountry] = useState<OtpCountry>(OTP_COUNTRIES[0]);
  const [phone, setPhone] = useState('');
  const [invite, setInvite] = useState('');
  const [isNew, setIsNew] = useState(false);
  const [name, setName] = useState('');
  const [otp, setOtp] = useState('');
  const [resendIn, setResendIn] = useState(0);
  const [expiresIn, setExpiresIn] = useState(OTP_EXPIRY_SECONDS);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const otpRef = useRef<TextInput>(null);

  const e164 = otpPhone(phone, country);
  const phoneValid = e164 !== null;
  const expired = phase === 'otp' && expiresIn <= 0;
  const nameValid = !isNew || name.trim().length > 0;
  const canVerify = otp.length === OTP_LENGTH && phoneValid && nameValid && !expired && !busy;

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
        await startSession(res.user);
        onSignedIn(res.user);
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setGoogleBusy(false));
    // Only a new response should start a sign-in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [response]);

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
      await startSession(res.user);
      onSignedIn(res.user);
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
        <View style={styles.countryRow} accessibilityRole="radiogroup">
          {OTP_COUNTRIES.map((item) => (
            <Pressable
              key={item.code}
              accessibilityRole="radio"
              accessibilityState={{ selected: country.code === item.code }}
              accessibilityLabel={`${item.country} ${item.code}`}
              onPress={() => {
                setCountry(item);
                setPhone('');
              }}
              style={[styles.countryChoice, country.code === item.code && styles.countryChoiceSelected]}
            >
              <Txt font="bodyBold" size={12} color={colors.ink}>
                {item.flag} {item.code}
              </Txt>
            </Pressable>
          ))}
        </View>
        <View style={styles.phoneRow}>
          <View style={styles.dialCode}>
            <Txt font="bodyBold" size={15} color={colors.ink}>
              {country.flag} {country.code}
            </Txt>
          </View>
          <View style={styles.inputBox}>
            <TextInput
              value={phone}
              onChangeText={(v) => setPhone(formatPhone(v, country.digits))}
              onSubmitEditing={requestCode}
              keyboardType="number-pad"
              textContentType="telephoneNumber"
              autoComplete="tel"
              maxLength={country.digits + 1}
              placeholder="Mobile number"
              placeholderTextColor={colors.textFaint}
              accessibilityLabel="Mobile number"
              style={styles.phoneInput}
            />
          </View>
        </View>

        <View style={[styles.inputBox, styles.inviteBox]}>
          <Slab size={9.5} color={colors.textMuted}>
            REFERRAL CODE (IF YOU HAVE ONE)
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
        {Array.from({ length: OTP_LENGTH }).map((_, i) => (
          <View key={i} style={[styles.otpBox, i < otp.length && styles.otpBoxFilled]}>
            <Txt font="displayBlack" size={20} color={colors.ink}>
              {otp[i] ?? ''}
            </Txt>
          </View>
        ))}
        <TextInput
          ref={otpRef}
          value={otp}
          onChangeText={(v) => setOtp(v.replace(/\D/g, '').slice(0, OTP_LENGTH))}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          maxLength={OTP_LENGTH}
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
            YOUR NAME
          </Slab>
          <TextInput
            value={name}
            onChangeText={setName}
            autoCapitalize="words"
            textContentType="name"
            autoComplete="name"
            placeholder="So hosts know who is coming"
            placeholderTextColor={colors.textFaint}
            accessibilityLabel="Your name"
            style={styles.inviteInput}
          />
        </View>
      ) : null}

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

      {error ? <ErrorText>{error}</ErrorText> : null}

      <PrimaryButton
        label={busy ? t('verifying') : t('verifyContinue')}
        onPress={verify}
        disabled={!canVerify}
        style={{ marginTop: 18 }}
      />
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

export function formatPhone(raw: string, maxDigits = 10) {
  const d = raw.replace(/\D/g, '').slice(0, maxDigits);
  return d.length > 5 ? `${d.slice(0, 5)} ${d.slice(5)}` : d;
}

const styles = StyleSheet.create({
  notice: {
    padding: 14,
    borderRadius: radius.card,
    backgroundColor: colors.mist,
  },
  countryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  countryChoice: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.chip,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  countryChoiceSelected: { borderColor: colors.green, backgroundColor: colors.greenTint },
  phoneRow: { flexDirection: 'row', gap: 10 },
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
    fontFamily: 'DMSans_700Bold',
    fontSize: 16,
    letterSpacing: 0.6,
    color: colors.ink,
    paddingVertical: 12,
  },
  inviteBox: { flex: 0, marginTop: 12, paddingVertical: 10, gap: 2 },
  inviteInput: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 15,
    letterSpacing: 1,
    color: colors.ink,
    padding: 0,
    paddingVertical: 4,
  },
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
