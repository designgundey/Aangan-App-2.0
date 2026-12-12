import { BlurView } from 'expo-blur';
import React from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useAg } from '@/ag';

/** The page dim behind a glass popup, by mode. */
export function useGlassDim(): string {
  const { dark } = useAg();
  return dark ? 'rgba(0,0,0,0.5)' : 'rgba(17,17,17,0.28)';
}

/**
 * A frosted-glass box for popups (search, feedback): milky white glass in light mode, smoked
 * charcoal glass in dark mode. Web blurs what is behind with backdrop-filter, phones with BlurView.
 */
export function GlassPanel({ children, style, testID }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  const { dark } = useAg();
  const bg = dark ? 'rgba(24,23,21,0.68)' : 'rgba(255,255,255,0.68)';
  const line = dark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.75)';
  const webBlur = Platform.OS === 'web'
    ? ({ backdropFilter: 'blur(24px) saturate(160%)', WebkitBackdropFilter: 'blur(24px) saturate(160%)' } as object)
    : null;
  return (
    <View style={[styles.panel, { borderColor: line }, style]} testID={testID}>
      {Platform.OS === 'web' ? null : <BlurView intensity={50} tint={dark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: bg }, webBlur]} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: 28, borderWidth: 1, overflow: 'hidden', boxShadow: '0 20px 50px rgba(0,0,0,0.25)' },
});
