import { usePathname } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AgText, IconButton, useAg } from '@/ag';
import { useI18n } from '@/i18n';

import { ExploreSearch } from './explore/ExploreContent';
import { GlassPanel } from './GlassPanel';

import { onSearchPopup } from './searchPopupBus';

/* The header's Search opens this (searchPopupBus); the host is mounted once in app/_layout.tsx. */
export { openSearchPopup } from './searchPopupBus';

/**
 * Search as a popup over the screen you are on: the screen stays in view behind a dim, and the
 * search sits in a frosted-glass box, light glass in light mode and dark glass in dark mode.
 * Closes on a tap outside, the close button, Esc (web), Back (Android), or when a choice opens a page.
 */
export function SearchPopupHost() {
  const { t } = useI18n();
  const { c, dark } = useAg();
  // A stronger fade than other popups: the search is all there is to look at.
  const dim = dark ? 'rgba(0,0,0,0.5)' : 'rgba(17,17,17,0.32)';
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const shown = useRef(new Animated.Value(0)).current;
  const openedAt = useRef<string | null>(null);

  useEffect(() => onSearchPopup((v) => setOpen(v)), []);

  useEffect(() => {
    if (open) openedAt.current = pathname;
    // In on a soft spring (a small overshoot), out on a quick fade.
    const native = Platform.OS !== 'web';
    (open
      ? Animated.spring(shown, { toValue: 1, useNativeDriver: native, speed: 14, bounciness: 7 })
      : Animated.timing(shown, { toValue: 0, duration: 140, useNativeDriver: native })
    ).start();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // A tile or the search opened a page: the popup has done its job.
  useEffect(() => {
    if (open && openedAt.current !== null && pathname !== openedAt.current) setOpen(false);
  }, [pathname, open]);

  useEffect(() => {
    if (!open) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setOpen(false);
      return true;
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.addEventListener('keydown', onKey);
    return () => {
      sub.remove();
      if (Platform.OS === 'web' && typeof window !== 'undefined') window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!open) return null;

  // The card grows and rises into place; the spring's overshoot gives it a little pop.
  const scale = shown.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1] });
  const rise = shown.interpolate({ inputRange: [0, 1], outputRange: [28, 0] });
  const fade = shown.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' });
  const close = () => setOpen(false);

  return (
    // Above the top bar (zIndex 40), so its close button is never hidden under it.
    <View style={[StyleSheet.absoluteFill, { zIndex: 100, elevation: 100 }]} accessibilityViewIsModal testID="search-popup">
      {/* Glass: the screen behind is blurred as well as faded (web backdrop-filter, phones BlurView). */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade, backgroundColor: dim }, WEB_BLUR]}>
        {Platform.OS === 'web' ? null : <BlurView intensity={40} tint={dark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />}
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel={t('agClose')} />
      </Animated.View>

      {/* Centred, lifted a little above the middle (the extra bottom padding). */}
      <View style={[styles.wrap, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 + 140 }]} pointerEvents="box-none">
        <Animated.View style={[styles.card, { opacity: fade, transform: [{ translateY: rise }, { scale }] }]}>
          {/* Light glass in light mode, dark glass in dark mode (GlassPanel). */}
          {/* Solid, so only the search reads crisp and everything behind stays faded. */}
          <GlassPanel style={{ maxHeight: '100%', backgroundColor: c.page, borderRadius: 28, overflow: 'hidden' }}>
            {/* The card's title, top left, in line with the close button. */}
            <AgText variant="lead" accessibilityRole="header" style={styles.title}>{t('agExplore')}</AgText>
            <View style={styles.close}>
              <IconButton small label={t('agClose')} icon="close" onPress={close} testID="search-popup-close" />
            </View>
            {/* Just the search box and the big Explore button; the screen behind stays faded. */}
            <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
              <ExploreSearch onGo={close} />
            </ScrollView>
          </GlassPanel>
        </Animated.View>
      </View>
    </View>
  );
}

const WEB_BLUR = Platform.OS === 'web'
  ? ({ backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)' } as object)
  : null;

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  card: { width: '100%', maxWidth: 560, maxHeight: '100%' },
  close: { position: 'absolute', top: 12, right: 12, zIndex: 2 },
  title: { position: 'absolute', top: 14, left: 18, right: 60, zIndex: 2, fontSize: 22, lineHeight: 30, fontFamily: 'NotoSans_600SemiBold' },
  // Room at the top for the close button, so it never sits on the search box.
  body: { gap: 14, padding: 16, paddingTop: 60 },
});
