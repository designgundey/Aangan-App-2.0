import React from 'react';
import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';

import { useAg } from '@/ag/ThemeProvider';
import { useI18n } from '@/i18n';
import { fontFor, fonts, indicLineHeight, MAX_FONT_SCALE, mono as monoFamily } from '@/theme';

export type FontToken = keyof typeof fonts;

export type TxtProps = TextProps & {
  /** Which registered family to use. Weight is baked into the family. */
  font?: FontToken;
  size?: number;
  color?: string;
  lineHeight?: number;
  letterSpacing?: number;
  /** Render in the monospace "slab" style used for small uppercase labels. */
  mono?: boolean;
  center?: boolean;
  uppercase?: boolean;
};

/**
 * Every piece of text in the app goes through this component so that
 * Devanagari and Bengali automatically swap to a font that has the glyphs.
 */
export function Txt({
  font = 'body',
  size = 13,
  color,
  lineHeight,
  letterSpacing,
  mono,
  center,
  uppercase,
  style,
  ...rest
}: TxtProps) {
  const { script } = useI18n();
  // The default ink follows the theme and dark mode; a colour passed in still wins.
  const { c } = useAg();

  // The monospace face has no Devanagari or Bengali glyphs, and the wide
  // letter-spacing the design uses on those labels breaks Indic conjuncts.
  // For non-Latin scripts the slab style falls back to the script's own font.
  const useMono = !!mono && script === 'latin';

  const resolved: TextStyle = {
    fontFamily: useMono ? monoFamily : fontFor(fonts[mono ? 'bodySemi' : font], script),
    fontSize: size,
    color: color ?? c.inkStrong,
    ...(lineHeight ? { lineHeight: script === 'latin' ? lineHeight : indicLineHeight(size, lineHeight) } : null),
    ...(letterSpacing != null && (useMono || !mono) ? { letterSpacing } : null),
    ...(center ? { textAlign: 'center' as const } : null),
    ...(uppercase ? { textTransform: 'uppercase' as const } : null),
    // The mono slabs in the design are semibold; RN can synthesise that safely
    // for the system monospace face.
    ...(useMono ? { fontWeight: '600' as const } : null),
  };

  if (script !== 'latin') {
    // A line height given through `style` wins over `resolved`, so it is checked after merging.
    const flat: TextStyle = StyleSheet.flatten([resolved, style]) ?? {};
    if (flat.lineHeight) {
      return <Text maxFontSizeMultiplier={MAX_FONT_SCALE} {...rest} style={[flat, { lineHeight: indicLineHeight(flat.fontSize, flat.lineHeight) }]} />;
    }
  }
  return <Text maxFontSizeMultiplier={MAX_FONT_SCALE} {...rest} style={[resolved, style]} />;
}

/** The small uppercase monospace label used above most sections. */
export function Slab({
  children,
  color,
  size = 11,
  letterSpacing = 0.9,
  style,
}: {
  children: React.ReactNode;
  color?: string;
  size?: number;
  letterSpacing?: number;
  style?: TextProps['style'];
}) {
  const { c } = useAg();
  return (
    <Txt mono size={size} color={color ?? c.inkMuted} letterSpacing={letterSpacing} style={style}>
      {children}
    </Txt>
  );
}
