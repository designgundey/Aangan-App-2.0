import React from 'react';
import { StyleSheet, View } from 'react-native';

import type { IconName } from './icons';
import { AgText, Box, Icon } from './primitives';
import { useAg } from './ThemeProvider';

/**
 * The one empty state (nothing saved, no trips, no notifications, no bookings): an accent icon in
 * a soft circle, a title, an optional hint, then the buttons, main action first. One component so
 * every screen says "nothing here yet" the same way.
 */
export function EmptyState({ icon, title, hint, children, testID }: {
  icon?: IconName;
  title: string;
  hint?: string;
  /** The buttons: the main action first (primary), then a second one. */
  children?: React.ReactNode;
  testID?: string;
}) {
  const { c } = useAg();
  return (
    <Box style={styles.box} testID={testID}>
      {icon ? (
        <View style={[styles.ic, { backgroundColor: c.rTint }]}>
          <Icon name={icon} size={24} color={c.rInk} />
        </View>
      ) : null}
      <AgText variant="body" color={c.inkStrong} style={styles.center}>{title}</AgText>
      {hint ? <AgText variant="small" style={styles.center}>{hint}</AgText> : null}
      {children ? <View style={styles.actions}>{children}</View> : null}
    </Box>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 16, gap: 10 },
  ic: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  center: { textAlign: 'center' },
  actions: { alignItems: 'center', gap: 10, marginTop: 4 },
});
