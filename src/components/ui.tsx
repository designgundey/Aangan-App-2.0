import * as Haptics from 'expo-haptics';
import React from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native';

import { ArrowRight } from 'phosphor-react-native/src/icons/ArrowRight';
import { ArrowUpRight } from 'phosphor-react-native/src/icons/ArrowUpRight';

import { button as buttonSize, radius, shadow, touch } from '@/theme';

import { useAg } from '@/ag/ThemeProvider';

import { Txt, type FontToken } from './Txt';

/* ── Card ────────────────────────────────────────────────────────────────── */

/** The website's warm card (.ag-box): creme, a warm line, 22 corners and the warm shadow. */
export function Card({ style, children, ...rest }: ViewProps) {
  const ag = useAg();
  return (
    <View {...rest} style={[styles.card, { backgroundColor: ag.c.creme, borderColor: ag.c.warmline, boxShadow: ag.shadow.warm }, style]}>
      {children}
    </View>
  );
}

/* ── Pressable wrapper with press feedback + haptics ─────────────────────── */

export function Touch({
  children,
  style,
  haptic = 'light',
  onPress,
  ...rest
}: PressableProps & {
  style?: StyleProp<ViewStyle>;
  haptic?: 'light' | 'medium' | 'success' | 'none';
}) {
  return (
    <Pressable
      {...rest}
      onPress={(e) => {
        if (haptic !== 'none' && Platform.OS !== 'web') {
          if (haptic === 'success') {
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          } else {
            void Haptics.impactAsync(
              haptic === 'medium'
                ? Haptics.ImpactFeedbackStyle.Medium
                : Haptics.ImpactFeedbackStyle.Light
            );
          }
        }
        onPress?.(e);
      }}
      style={({ pressed }) => [style, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

/* ── Buttons ─────────────────────────────────────────────────────────────── */

/**
 * The website's primary button (.ag-btn.primary): the accent fill, 56 high, and with `arrow` the
 * white circled arrow. A screen that passes its own `background`/`color` keeps them.
 */
export function PrimaryButton({
  label,
  onPress,
  background,
  color,
  style,
  size = buttonSize.main.font,
  disabled,
  haptic = 'medium',
  arrow = false,
}: {
  label: string;
  /** A trailing arrow after the label, as the website's Reserve button has. */
  arrow?: boolean;
  onPress?: () => void;
  background?: string;
  color?: string;
  style?: StyleProp<ViewStyle>;
  size?: number;
  disabled?: boolean;
  haptic?: 'light' | 'medium' | 'success' | 'none';
}) {
  const { c } = useAg();
  const bg = background ?? c.r;
  const fg = color ?? c.onR;
  return (
    <Touch
      onPress={disabled ? undefined : onPress}
      haptic={disabled ? 'none' : haptic}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={[styles.btn, { backgroundColor: bg }, arrow && styles.btnGo, disabled && styles.disabled, style]}
    >
      {arrow ? (
        <View style={styles.btnRow}>
          <Txt font="bodyMedium" size={size} color={fg} center style={{ fontFamily: 'NotoSans_600SemiBold', flexShrink: 1 }}>
            {label}
          </Txt>
          <View style={[styles.go, { backgroundColor: c.onR }]}>
            <ArrowUpRight size={15} color={bg} weight="bold" />
          </View>
        </View>
      ) : (
        <Txt font="bodyMedium" size={size} color={fg} center style={{ fontFamily: 'NotoSans_600SemiBold' }}>
          {label}
        </Txt>
      )}
    </Touch>
  );
}

/** The website's standard button (.ag-btn): outlined, 52 high. */
export function SecondaryButton({
  label,
  onPress,
  color,
  style,
  size = buttonSize.main.font,
  disabled,
}: {
  label: string;
  onPress?: () => void;
  color?: string;
  style?: StyleProp<ViewStyle>;
  size?: number;
  disabled?: boolean;
}) {
  const ag = useAg();
  return (
    <Touch
      onPress={disabled ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      // As the ag Button's std: an accent outline and label, distinct from cards and chips.
      style={[styles.btn2, { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: ag.c.rInk }, disabled && styles.disabled, style]}
    >
      <Txt font="bodyMedium" size={size} color={color ?? ag.c.rInk} center style={{ fontFamily: 'NotoSans_600SemiBold' }}>
        {label}
      </Txt>
    </Touch>
  );
}

/* ── Chips, tags, badges ─────────────────────────────────────────────────── */

export function Chip({
  label,
  size = 11.5,
  background,
  color,
  style,
}: {
  label: string;
  size?: number;
  background?: string;
  color?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useAg();
  return (
    <View style={[styles.chip, { backgroundColor: background ?? c.rTint }, style]}>
      <Txt font="bodySemi" size={size} color={color ?? c.r}>
        {label}
      </Txt>
    </View>
  );
}

/** The rotated lime "sticker" from the design (`.tag`). */
export function Tag({
  label,
  background,
  color,
  size = 11,
  style,
}: {
  label: string;
  background?: string;
  color?: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useAg();
  return (
    <View style={[styles.tag, { backgroundColor: background ?? c.rTint }, style]}>
      <Txt font="bodyBold" size={size} color={color ?? c.rPress} letterSpacing={0.66}>
        {label}
      </Txt>
    </View>
  );
}

export function Badge({
  label,
  background,
  color,
  size = 10.5,
  style,
}: {
  label: string;
  background?: string;
  color?: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useAg();
  return (
    <View style={[styles.badge, { backgroundColor: background ?? c.rTint }, style]}>
      <Txt font="bodyBold" size={size} color={color ?? c.r}>
        {label}
      </Txt>
    </View>
  );
}

/** Pill used for horizontal filter rows. */
export function FilterPill({
  label,
  active,
  onPress,
  activeBackground,
  activeColor,
  onDark,
  size = 12.5,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  activeBackground?: string;
  activeColor?: string;
  onDark?: boolean;
  size?: number;
}) {
  const { c } = useAg();
  // Active is the inverted pill (ink fill, page-coloured label) and flips with dark mode; a caller's
  // own fill (the accent, everywhere today) gets the white label that sits on it.
  const bg = active ? activeBackground ?? c.inkStrong : onDark ? 'transparent' : c.surface;
  // onDark sits on the accent or a photo, so its label stays a white alpha.
  const fg = active ? activeColor ?? (activeBackground ? c.onR : c.page) : onDark ? 'rgba(255,255,255,0.78)' : c.ink7;
  return (
    <Touch
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={[
        styles.pill,
        { backgroundColor: bg },
        !active && { borderWidth: 1, borderColor: onDark ? 'rgba(255,255,255,0.30)' : c.hairline },
      ]}
    >
      <Txt font={active ? 'bodyBold' : 'bodySemi'} size={size} color={fg}>
        {label}
      </Txt>
    </Touch>
  );
}

/* ── Avatar / monogram tile ──────────────────────────────────────────────── */

export function Monogram({
  letter,
  size = 44,
  background,
  color,
  corner,
  fontSize,
  style,
}: {
  letter: string;
  size?: number;
  background?: string;
  color?: string;
  corner?: number;
  fontSize?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useAg();
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: corner ?? Math.round(size * 0.34),
          backgroundColor: background ?? c.r,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      <Txt font="displayBold" size={fontSize ?? Math.round(size * 0.36)} color={color ?? c.onR}>
        {letter}
      </Txt>
    </View>
  );
}

/* ── Small helpers ───────────────────────────────────────────────────────── */

export function Row({ style, children, ...rest }: ViewProps) {
  return (
    <View {...rest} style={[styles.row, style]}>
      {children}
    </View>
  );
}

/**
 * A star score, or "New" when there is nothing to score yet.
 *
 * Every unrated listing used to render a filled "★ 0.0", which reads as rated-badly rather than
 * not-yet-rated — on a catalogue where no listing has a review, that was every row.
 */
export function Rating({
  value,
  size = 13,
  color,
  newLabel = 'New',
}: { value: number; size?: number; color?: string; newLabel?: string }) {
  const { c } = useAg();
  return (
    <Txt font="bodyBold" size={size} color={color ?? c.r}>
      {value > 0 ? `★ ${value.toFixed(1)}` : newLabel}
    </Txt>
  );
}

export function Price({
  amount,
  suffix,
  size = 14,
  color,
  font = 'displayBlack' as FontToken,
}: {
  amount: string;
  suffix?: string;
  size?: number;
  color?: string;
  font?: FontToken;
}) {
  const { c } = useAg();
  return (
    <Txt font={font} size={size} color={color ?? c.inkStrong}>
      {amount}
      {suffix ? (
        <Txt font="bodyMedium" size={size * 0.75} color={c.inkFaint}>
          {' '}
          {suffix}
        </Txt>
      ) : null}
    </Txt>
  );
}

/** Progress track used in listing setup and driver seat fill. */
export function ProgressBar({
  value,
  height = 5,
  color,
  track,
}: {
  value: number;
  height?: number;
  color?: string;
  track?: string;
}) {
  const { c } = useAg();
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View style={{ height, borderRadius: height, backgroundColor: track ?? c.hairline, overflow: 'hidden' }}>
      <View style={{ width: `${pct * 100}%`, height, borderRadius: height, backgroundColor: color ?? c.r }} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 22,
  },
  pressed: { opacity: buttonSize.pressedOpacity, transform: [{ scale: 0.995 }] },
  btnRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  // The older buttons on the same spec as the ag Button (theme `button`, docs/BUTTONS.md): 50 tall, capsule.
  btn: {
    borderRadius: buttonSize.radius,
    minHeight: buttonSize.main.height,
    paddingHorizontal: buttonSize.main.padX,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnGo: { paddingRight: 7 },
  go: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  btn2: {
    borderRadius: buttonSize.radius,
    minHeight: buttonSize.main.height,
    paddingHorizontal: buttonSize.main.padX,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: buttonSize.disabledOpacity },
  chip: {
    borderRadius: radius.chip,
    paddingHorizontal: 10,
    paddingVertical: 5,
    alignSelf: 'flex-start',
  },
  tag: {
    borderRadius: radius.chip,
    paddingHorizontal: 12,
    paddingVertical: 5,
    alignSelf: 'flex-start',
    transform: [{ rotate: '-2deg' }],
  },
  badge: {
    borderRadius: radius.chip,
    paddingHorizontal: 11,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  pill: {
    borderRadius: radius.chip,
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: touch,
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center' },
});

export { shadow };
