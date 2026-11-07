import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, gutter, touch } from '@/theme';

import { Txt } from './Txt';
import { Touch } from './ui';

/**
 * Compact back header for pushed screens. The design's modal screens use a
 * circular glyph button over the hero; this is the plain-background variant.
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
  const router = useRouter();
  const fg = tone === 'dark' ? colors.cream : colors.text;

  return (
    <View style={styles.row}>
      <Touch
        accessibilityRole="button"
        accessibilityLabel="Go back"
        onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/home')))}
        style={[
          styles.circle,
          { backgroundColor: tone === 'dark' ? colors.onDarkFillStrong : colors.surface },
        ]}
      >
        <Txt size={16} color={fg}>
          ←
        </Txt>
      </Touch>
      {title ? (
        <Txt font="displayBold" size={17} color={fg} style={styles.title} numberOfLines={1}>
          {title}
        </Txt>
      ) : (
        <View style={styles.title} />
      )}
      {right ?? <View style={styles.circle} />}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: gutter,
    paddingTop: 10,
    paddingBottom: 6,
  },
  circle: {
    width: touch,
    height: touch,
    borderRadius: touch / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1 },
});
