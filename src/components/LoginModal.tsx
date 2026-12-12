import type { ViewInstance } from 'react-native';
import { BlurTargetView, BlurView } from 'expo-blur';
import { CheckCircle } from 'phosphor-react-native/src/icons/CheckCircle';
import { X } from 'phosphor-react-native/src/icons/X';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Easing,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAg, useAgStyles, type Ag } from '@/ag';
import type { UserDTO } from '@/api/types';
import { useI18n } from '@/i18n';
import { hasRealName } from '@/lib/profile';
import { radius, touch } from '@/theme';

import { LoginForm, type LoginPhase } from './LoginForm';
import { PrimaryButton } from './ui';
import { Txt } from './Txt';

/**
 * Sign-in as a card that expands in the middle of the screen over a blurred view of the app, so
 * logging in never leaves the page you were on. Once the code is verified the card turns into a
 * short welcome and closes back onto the same screen.
 *
 * It is not a React Native `Modal`. A Modal is its own window, and on Android a blur can only see
 * views in the window it is drawn in, so the app behind a Modal could not be blurred. Instead the
 * provider wraps the whole app in a `BlurTargetView` and draws the dialog above it, in the same
 * window. Any screen opens it with `useLogin().open()`.
 */

const LoginContext = createContext<{ open: () => void }>({ open: () => {} });

export function useLogin() {
  return useContext(LoginContext);
}

export function LoginProvider({ children }: { children: React.ReactNode }) {
  const target = useRef<ViewInstance>(null);
  const [visible, setVisible] = useState(false);
  const open = useCallback(() => setVisible(true), []);
  const value = useMemo(() => ({ open }), [open]);

  return (
    <LoginContext.Provider value={value}>
      <BlurTargetView ref={target} style={{ flex: 1 }}>
        {children}
      </BlurTargetView>
      {visible ? <LoginDialog blurTarget={target} onClose={() => setVisible(false)} /> : null}
    </LoginContext.Provider>
  );
}

function LoginDialog({
  blurTarget,
  onClose,
}: {
  blurTarget: React.RefObject<ViewInstance | null>;
  onClose: () => void;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  // One value drives the whole entrance: the backdrop fades in and the card grows from 92%.
  const shown = useRef(new Animated.Value(0)).current;
  const closing = useRef(false);

  const [phase, setPhase] = useState<LoginPhase | 'done'>('phone');
  const [user, setUser] = useState<UserDTO | null>(null);

  useEffect(() => {
    Animated.spring(shown, { toValue: 1, useNativeDriver: true, bounciness: 5, speed: 14 }).start();
  }, [shown]);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(shown, {
      toValue: 0,
      duration: 180,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => onClose());
  }, [shown, onClose]);

  // Android's back gesture closes the dialog rather than leaving the screen behind it.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => sub.remove();
  }, [close]);

  // The website's step titles (pages/Login.tsx).
  const title =
    phase === 'done' ? 'You are in' : phase === 'otp' ? t('lgCodeQ') : phase === 'details' ? t('lgDetailsH') : t('lgPhoneQ');
  const subtitle =
    phase === 'done' ? 'Signed in with your number' : phase === 'details' ? t('lgDetailsS') : phase === 'otp' ? '' : t('lgLead');
  const firstName = user && hasRealName(user.name) ? user.name.trim().split(/\s+/)[0] : null;

  const scale = shown.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] });

  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: shown }]}>
        <BlurView
          blurTarget={blurTarget}
          blurMethod="dimezisBlurViewSdk31Plus"
          intensity={40}
          tint="dark"
          style={StyleSheet.absoluteFill}
        />
        {/* A light dim on top, so the card reads clearly even where the blur falls back. */}
        <View style={[StyleSheet.absoluteFill, styles.dim]} />
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close" />
      </Animated.View>

      <KeyboardAvoidingView
        behavior="padding"
        style={[styles.center, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}
        pointerEvents="box-none"
      >
        <Animated.View style={[styles.card, { opacity: shown, transform: [{ scale }] }]}>
          <View style={styles.head}>
            <View style={{ flex: 1 }}>
              <Txt font="displayBlack" size={22} color={c.inkStrong}>
                {title}
              </Txt>
              {subtitle ? (
                <Txt size={12.5} color={c.inkMuted} style={{ marginTop: 2 }}>
                  {subtitle}
                </Txt>
              ) : null}
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} style={styles.closeBtn}>
              <X size={18} color={c.inkStrong} />
            </Pressable>
          </View>

          <ScrollView
            key={phase === 'done' ? 'done' : 'form'}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingTop: 16, paddingBottom: 4 }}
          >
            {phase === 'done' ? (
              <View style={styles.done}>
                <View style={styles.doneIcon}>
                  <CheckCircle size={44} color={c.r} weight="fill" />
                </View>
                <Txt font="displayBlack" size={20} color={c.inkStrong} center style={{ marginTop: 12 }}>
                  {firstName ? `Welcome, ${firstName}` : 'Welcome to aangan'}
                </Txt>
                <Txt size={13} lineHeight={19} color={c.inkMuted} center style={{ marginTop: 6 }}>
                  Your trips, saved places and pass now follow you on any device you sign in on.
                </Txt>
                <PrimaryButton label="Start exploring" onPress={close} style={{ marginTop: 22, alignSelf: 'stretch' }} />
              </View>
            ) : (
              <LoginForm
                showHead={false}
                onPhaseChange={(next) => setPhase(next)}
                onSignedIn={(signedIn, picked) => {
                  // A host's dashboard or sign-up has already opened behind the dialog.
                  if (picked === 'provider') {
                    close();
                    return;
                  }
                  setUser(signedIn);
                  setPhase('done');
                }}
              />
            )}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  // A near-black scrim over the blurred app.
  dim: { backgroundColor: 'rgba(6,16,10,0.35)' },
  center: { flex: 1, justifyContent: 'center', paddingHorizontal: 18 },
  card: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '100%',
    alignSelf: 'center',
    backgroundColor: c.surface,
    borderRadius: radius.panel,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 20,
    shadowColor: '#000', // shadows stay black in both modes
    shadowOpacity: 0.3,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 12 },
    elevation: 24,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: c.hairline,
  },
  closeBtn: {
    width: touch,
    height: touch,
    borderRadius: touch / 2,
    backgroundColor: c.page,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  done: { alignItems: 'center', paddingVertical: 8 },
  doneIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: c.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
