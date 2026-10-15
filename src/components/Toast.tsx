import { CheckCircle, Info, WarningCircle } from 'phosphor-react-native';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@/theme';

import { Txt } from './Txt';

/**
 * Brief, non-blocking feedback. Replaces `Alert.alert` for outcomes ("Photo updated", "Upload
 * failed") that need a sentence, not a decision. One toast at a time: a new one replaces the old.
 */

export type ToastKind = 'success' | 'error' | 'info';

type ToastState = { id: number; kind: ToastKind; message: string };

type ToastApi = {
  show: (kind: ToastKind, message: string) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

const VISIBLE_MS = 3200;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ToastState | null>(null);
  const progress = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const counter = useRef(0);

  const hide = useCallback(() => {
    Animated.timing(progress, { toValue: 0, duration: 180, useNativeDriver: true }).start(
      ({ finished }) => {
        if (finished) setToast(null);
      },
    );
  }, [progress]);

  const show = useCallback(
    (kind: ToastKind, message: string) => {
      if (timer.current) clearTimeout(timer.current);
      counter.current += 1;
      setToast({ id: counter.current, kind, message });
      progress.setValue(0);
      Animated.spring(progress, { toValue: 1, useNativeDriver: true, bounciness: 5, speed: 16 }).start();
      timer.current = setTimeout(hide, kind === 'error' ? VISIBLE_MS + 1200 : VISIBLE_MS);
    },
    [hide, progress],
  );

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const api = useMemo<ToastApi>(
    () => ({
      show,
      success: (m) => show('success', m),
      error: (m) => show('error', m),
      info: (m) => show('info', m),
    }),
    [show],
  );

  const tone = toast ? TONES[toast.kind] : TONES.info;
  const Icon = tone.Icon;

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toast ? (
        <View pointerEvents="none" style={[styles.host, { top: insets.top + 10 }]}>
          <Animated.View
            accessibilityLiveRegion="polite"
            accessibilityRole="alert"
            style={[
              styles.toast,
              { backgroundColor: tone.bg },
              {
                opacity: progress,
                transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }],
              },
            ]}
          >
            <Icon size={20} color={colors.cream} weight="fill" />
            <Txt font="bodyBold" size={13.5} lineHeight={19} color={colors.cream} style={styles.text}>
              {toast.message}
            </Txt>
          </Animated.View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}

const TONES = {
  success: { bg: colors.green, Icon: CheckCircle },
  error: { bg: colors.danger, Icon: WarningCircle },
  info: { bg: colors.text, Icon: Info },
} as const;

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 1000,
    elevation: 1000,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    maxWidth: 520,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    ...Platform.select({
      web: { boxShadow: '0 6px 20px rgba(0,0,0,0.22)' } as object,
      default: { elevation: 8, shadowColor: '#000', shadowOpacity: 0.22, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } },
    }),
  },
  text: { flexShrink: 1 },
});
