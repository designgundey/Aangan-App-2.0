import React from 'react';
import { StyleSheet, View } from 'react-native';

import { usePathname } from 'expo-router';

import { AgText, PageBack, TAB_ROOTS, useAg, useAgHeaderShown } from '@/ag';

/**
 * The back row of a pushed screen, as the website's PageBack: a 36 round outlined button that goes
 * one step back. Screens not yet moved to the redesign keep their title beside it; redesigned ones
 * show a PageHead instead and pass no title. `tone="dark"` is for a screen over a dark hero.
 */
export function ScreenHeader({
  title,
  onBack,
  right,
  tone = 'light',
}: {
  title?: string;
  onBack?: () => void;
  right?: React.ReactNode;
  tone?: 'light' | 'dark';
}) {
  const { c } = useAg();
  // A tab's own screen has no way back, as on the website (PageBack hides on TAB_ROOTS).
  const isTab = TAB_ROOTS.includes(usePathname());
  const fg = tone === 'dark' ? '#FFFFFF' : c.inkStrong; // dark tone sits over a photo hero
  // On a phone the top bar carries back (left of the logo): with nothing else to show, no empty row.
  const headerShown = useAgHeaderShown();
  if (headerShown && !title && !right) return isTab && !onBack ? null : <PageBack onBack={onBack} />;
  return (
    <View style={styles.row}>
      {isTab && !onBack ? null : <PageBack onBack={onBack} />}
      {title ? (
        <AgText variant="section" color={fg} style={styles.title} numberOfLines={1}>
          {title}
        </AgText>
      ) : (
        <View style={styles.title} />
      )}
      {right ?? null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 44,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
  },
  title: { flex: 1 },
});
