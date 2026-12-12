import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance, type ScrollViewProps, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAg, useAgHeaderShown, type AgColours } from '@/ag';
import { bottomNavH, contentMax, useLayout } from '@/theme';

type Tone = 'light' | 'green' | 'ink';

/** 'green' is the accent band; 'ink' stays an inverted (dark) page in both modes. */
const toneBg = (tone: Tone, c: AgColours): string => (tone === 'green' ? c.r : tone === 'ink' ? c.inkStrong : c.page);

/**
 * Screen chrome: background tone, status-bar style and top safe-area padding.
 * The design draws its own status bar inside a 390×844 frame; on device we let
 * the real status bar show through and reserve the inset instead.
 */
export function Screen({
  tone = 'light',
  children,
  style,
  edges = 'top',
}: {
  tone?: Tone;
  children: React.ReactNode;
  style?: ViewStyle | ViewStyle[];
  /** 'top' reserves the notch inset; 'none' lets content run under it (hero images). */
  edges?: 'top' | 'none';
}) {
  const insets = useSafeAreaInsets();
  const { c, dark } = useAg();
  // The global header (src/ag/chrome.tsx) already sits under the status bar on most screens.
  const headerShown = useAgHeaderShown();
  const bg = toneBg(tone, c);
  return (
    <View style={[styles.root, { backgroundColor: bg }, style]}>
      <StatusBar style={tone === 'light' && !dark ? 'dark' : 'light'} />
      {edges === 'top' && !headerShown ? <View style={{ height: insets.top }} /> : null}
      {children}
    </View>
  );
}

/**
 * Centres a block of content and caps its width on tablet/desktop. On a phone
 * it is a plain full-bleed View, so phone layouts are untouched.
 */
export function Container({
  children,
  max = contentMax,
  padded = false,
  style,
}: {
  children: React.ReactNode;
  max?: number;
  /** Apply the breakpoint's horizontal gutter. */
  padded?: boolean;
  style?: ViewStyle | ViewStyle[];
}) {
  const { gutter } = useLayout();
  return (
    <View
      style={[
        styles.container,
        { maxWidth: max },
        padded ? { paddingHorizontal: gutter } : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

/**
 * Scrollable body with the design's gutter and tab-bar-safe padding. On wide
 * viewports the content column is centred and capped rather than stretched.
 */
export const Body = React.forwardRef<
  ScrollViewInstance,
  ScrollViewProps & { padded?: boolean; bottomPad?: number; max?: number }
>(function Body(
  { children, style, contentContainerStyle, padded = true, bottomPad = 24, max = contentMax, ...rest },
  ref,
) {
  const { gutter, isWide } = useLayout();
  const insets = useSafeAreaInsets();
  // No background of its own: it shows the Screen's (c.page), and a green Screen's band stays green.
  // The bottom nav is an overlay, not a tab bar, so it insets nothing on its
  // own — every scrolling body has to clear it itself. Wide screens use the
  // site header instead and need no allowance, as the site's
  // `pb-[var(--bottom-nav-h)] lg:pb-0` does.
  const navPad = isWide ? 0 : bottomNavH + insets.bottom;
  return (
    <ScrollView
      ref={ref}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      {...rest}
      style={[styles.body, style]}
      contentContainerStyle={[
        // Centring happens on the content container so the scrollbar stays at
        // the window edge, the way a website behaves.
        isWide ? styles.wideContent : null,
        padded ? { paddingHorizontal: gutter } : null,
        { paddingBottom: bottomPad + navPad },
        isWide ? { maxWidth: max + (padded ? gutter * 2 : 0) } : null,
        contentContainerStyle,
      ]}
    >
      {children}
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1 },
  body: { flex: 1 },
  container: { width: '100%', alignSelf: 'center' },
  wideContent: { width: '100%', alignSelf: 'center' },
});
