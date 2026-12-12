import { CheckCircle } from 'phosphor-react-native/src/icons/CheckCircle';
import { Info } from 'phosphor-react-native/src/icons/Info';
import { WarningCircle } from 'phosphor-react-native/src/icons/WarningCircle';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AgText, useAg } from '@/ag';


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

  const { c, shadow } = useAg();
  // sonner's rich colours on the website: a tinted card, its own coloured text and icon.
  const look = {
    success: { bg: c.okBg, fg: c.ok, line: c.ok, Icon: CheckCircle },
    error: { bg: c.failBg, fg: c.fail, line: c.failLine, Icon: WarningCircle },
    info: { bg: c.surface, fg: c.inkStrong, line: c.hairline, Icon: Info },
  }[toast?.kind ?? 'info'];
  const Icon = look.Icon;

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
              { backgroundColor: look.bg, borderColor: look.line, boxShadow: shadow.lg },
              {
                opacity: progress,
                transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }],
              },
            ]}
          >
            <Icon size={20} color={look.fg} weight="fill" />
            <AgText variant="small" color={look.fg} style={styles.text}>
              {toast.message}
            </AgText>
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
    borderWidth: 1,
  },
  text: { flexShrink: 1 },
});
