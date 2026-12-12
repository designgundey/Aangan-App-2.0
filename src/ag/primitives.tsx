/**
 * The website's design-system primitives (frontend/src/components/ag/index.tsx and the classes in
 * styles/aangan.css), one React Native twin each, with the same names, variants and sizes. Screens
 * are built from these; nothing else restates a colour, size or radius.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowUpRight } from 'phosphor-react-native/src/icons/ArrowUpRight';
import { CaretDown } from 'phosphor-react-native/src/icons/CaretDown';
import { Check } from 'phosphor-react-native/src/icons/Check';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';


import { useI18n } from '@/i18n';
import { button as BTN, indicLineHeight, MAX_FONT_SCALE, touch, type Script } from '@/theme';
import { readableOn } from '@/lib/businessTheme';

import { ICONS, type IconName } from './icons';
import { Press } from './Press';
import { useAg } from './ThemeProvider';
import { FONT, textStyle, type TextRole } from './type';

/* ---------- text and icons ---------- */

/**
 * Text in one of the website's type roles (type.ts, `variant`). `color` overrides the role's colour.
 * In Hindi, Nepali or Bengali the face is the loaded Noto Sans Devanagari / Bengali (Noto Sans has
 * no such glyphs): 600 takes the script's Bold cut, everything lighter its Medium; letter spacing is
 * dropped, as it breaks the joined letters of those scripts.
 */
export function AgText({ variant = 'body', color, style, script: own, ...rest }: TextProps & {
  variant?: TextRole; color?: string;
  /** The text's own script when it is not the app language's (a language's name in its own letters). */
  script?: Script;
}) {
  const { c } = useAg();
  const appScript = useI18n().script;
  const script = own ?? appScript;
  const styles = [textStyle(variant, c), color ? { color } : null, style];
  if (script === 'latin') return <Text maxFontSizeMultiplier={MAX_FONT_SCALE} {...rest} style={styles} />;
  const flat: TextStyle = StyleSheet.flatten(styles) ?? {};
  const heavy = flat.fontFamily === FONT[600] || flat.fontWeight === '600' || flat.fontWeight === '700' || flat.fontWeight === 'bold';
  const face = script === 'bengali' ? (heavy ? 'Bengali_700Bold' : 'Bengali_500Medium') : heavy ? 'Devanagari_700Bold' : 'Devanagari_500Medium';
  return (
    <Text
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      {...rest}
      style={[flat, { fontFamily: face, fontWeight: undefined, letterSpacing: 0, lineHeight: indicLineHeight(flat.fontSize, flat.lineHeight) }]}
    />
  );
}

/** One of the prototype's line icons (icons.ts), stroked in `color` (the ink by default). */
export function Icon({ name, size = 24, color }: { name: IconName; size?: number; color?: string }) {
  const { c } = useAg();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color ?? c.inkStrong} strokeWidth={2}
      strokeLinecap="round" strokeLinejoin="round">
      <Path d={ICONS[name]} />
    </Svg>
  );
}

type IconLike = IconName | React.ReactElement;
const renderIcon = (icon: IconLike | undefined, size: number, color: string) =>
  icon == null ? null : typeof icon === 'string' ? <Icon name={icon} size={size} color={color} /> : icon;

/* ---------- buttons ---------- */

/**
 * The button styles, on iOS's (UIButton.Configuration):
 * primary - Filled: the accent, white label. One per screen, for its main action.
 * tonal   - Tinted: the accent's tint, accent label. A strong second action.
 * std     - Gray: a soft neutral fill, dark label. Ordinary actions.
 * text    - Plain: the label alone, in the accent. The quietest action (Cancel, Edit).
 * stop    - Destructive: a red tint, red label. Delete, cancel a booking, leave.
 * inverse - White on a coloured background (the footer), accent label.
 * outline - Bordered, no fill: an accent outline and label. A quiet action that still reads as a button.
 * outlineInverse - Bordered, no fill, in white: the same on a coloured background (the footer box).
 */
export type BtnVariant = 'primary' | 'std' | 'tonal' | 'text' | 'stop' | 'inverse' | 'outline' | 'outlineInverse';

/** Sizes, from theme `button`: md 50 (large), sm 44 (medium), xs 34 (small, tap area padded to 44). */
export type BtnSize = 'md' | 'sm' | 'xs';

/**
 * The app's button: a capsule in one of the styles and sizes above (docs/BUTTONS.md). `go` ends it
 * in the circled arrow that navigation uses; `icon` leads the label. A button is always as wide as
 * its text (design rule, 2026-12-12): `block` no longer stretches it, it only centres the label.
 */
export function Button({
  label,
  variant = 'std',
  go,
  block,
  center,
  size = 'md',
  icon,
  onPress,
  disabled,
  testID,
  accessibilityLabel,
  style,
}: {
  label: string;
  variant?: BtnVariant;
  go?: boolean;
  block?: boolean;
  center?: boolean;
  size?: BtnSize;
  icon?: IconLike;
  onPress?: () => void;
  disabled?: boolean;
  testID?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { c, dark } = useAg();
  // Labels and outlines use rInk (readable on the page and the tint in both modes); Destructive's label
  // is the light red in dark mode, where the badge red is too dim on its dark tint.
  const stopFg = dark ? c.failLine : c.fail;
  const spec = size === 'xs' ? BTN.compact : size === 'sm' ? BTN.small : BTN.main;
  const primary = variant === 'primary';
  const text = variant === 'text';
  // A plain (text) button has no capsule: just its label, with the tap area still 44 tall.
  const height = text ? undefined : spec.height;
  const pad = text ? 2 : spec.padX;
  const goSize = size === 'xs' ? 24 : size === 'sm' ? 32 : 36;
  const padRight = go && !text ? Math.round((spec.height - goSize) / 2) : pad;
  const slop = Math.max(0, Math.ceil((touch - (height ?? 24)) / 2));

  const look: Record<BtnVariant, { bg: string; fg: string; iconFg: string; border?: string }> = {
    primary: { bg: c.r, fg: c.onR, iconFg: c.onR },
    tonal: { bg: c.rTint, fg: c.rInk, iconFg: c.rInk },
    // The default button: an accent outline and label, so it never reads as one more gray card or chip.
    std: { bg: 'transparent', fg: c.rInk, iconFg: c.rInk, border: c.rInk },
    text: { bg: 'transparent', fg: c.rInk, iconFg: c.rInk },
    stop: { bg: c.failBg, fg: stopFg, iconFg: stopFg },
    inverse: { bg: '#FFFFFF', fg: c.r, iconFg: c.r },
    outline: { bg: 'transparent', fg: c.rInk, iconFg: c.rInk, border: c.rInk },
    outlineInverse: { bg: 'transparent', fg: '#FFFFFF', iconFg: '#FFFFFF', border: '#FFFFFF' },
  };
  const v = look[variant];
  const outlined = !!v.border;
  const label17 = size === 'xs' ? 'buttonCompact' : size === 'sm' ? 'buttonSmall' : primary ? 'buttonPrimary' : 'button';

  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      // Shorter than 44 (plain and small buttons): the tap area is padded out to 44.
      hitSlop={slop ? { top: slop, bottom: slop, left: 4, right: 4 } : undefined}
      style={({ pressed }: { pressed: boolean }) => [
        s.btn,
        {
          // A floor, not a ceiling: at the phone's large-text setting a label can need more.
          minHeight: height,
          paddingLeft: pad,
          paddingRight: padRight,
          paddingVertical: text ? 4 : 0,
          gap: go ? 14 : 8,
          // iOS: the filled accent button darkens when pressed; every other style dims.
          backgroundColor: primary && pressed ? c.rPress : v.bg,
          borderWidth: outlined ? 1.5 : 0,
          borderColor: v.border,
          alignSelf: 'flex-start',
          justifyContent: center || block ? 'center' : 'flex-start',
        },
        pressed && !primary && { opacity: BTN.pressedOpacity },
        disabled && { opacity: BTN.disabledOpacity },
        style,
      ]}
    >
      {({ pressed }: { pressed: boolean }) => (
        <>
          {renderIcon(icon, size === 'xs' ? 16 : 18, v.iconFg)}
          <AgText variant={label17} color={v.fg} numberOfLines={1} style={{ flexShrink: 1 }}>
            {label}
          </AgText>
          {go && !text ? (
            <View style={[s.go, center || block ? null : { marginLeft: 'auto' }, {
              width: goSize, height: goSize,
              // The arrow's circle: white on the filled button, the accent on the white one, outlined on the rest.
              borderColor: primary ? '#FFFFFF' : v.fg,
              backgroundColor: primary ? '#FFFFFF' : variant === 'inverse' ? c.r : 'transparent',
            }]}>
              <ArrowUpRight size={size === 'xs' ? 12 : 15} weight="bold"
                color={variant === 'inverse' ? '#FFFFFF' : primary && pressed ? c.rPress : primary ? c.r : v.fg} />
            </View>
          ) : null}
        </>
      )}
    </Press>
  );
}

/**
 * A round icon-only button on the iOS sizes: 44, or 34 `small` (tap area still 44). Gray fill by
 * default; `tint` is the accent tint, `on` a selected/danger state, `inverse` white for a coloured background.
 */
export function IconButton({
  label,
  icon,
  tint,
  on,
  small,
  badge,
  badgeMax = 99,
  onPress,
  disabled,
  testID,
  inverse,
  colors,
}: {
  label: string;
  icon: IconLike;
  tint?: boolean;
  on?: boolean;
  small?: boolean;
  /** A count on the corner (notifications). */
  badge?: number;
  /** Above this the badge reads "<max>+" (the website's bell: 9+). */
  badgeMax?: number;
  onPress?: () => void;
  disabled?: boolean;
  testID?: string;
  /** White, with an accent icon: for a coloured background (the footer). */
  inverse?: boolean;
  /** Overrides the colours outright (the footer box in dark mode). */
  colors?: { bg: string; fg: string };
}) {
  const { c } = useAg();
  // iOS sizes (theme `button`): 44 (medium), 34 small with its tap area padded to 44.
  const size = small ? BTN.compact.height : BTN.small.height;
  // Default: an accent outline and icon, like the default Button, so it never reads as a gray chip.
  const look: { bg: string; fg: string; border?: string } = colors
    ?? (inverse ? { bg: '#FFFFFF', fg: c.r }
      : tint ? { bg: c.rTint, fg: c.rInk }
      : on ? { bg: c.failBg, fg: c.fail }
      : { bg: 'transparent', fg: c.rInk, border: c.rInk });
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, selected: on }}
      onPress={onPress}
      disabled={disabled}
      hitSlop={small ? Math.ceil((touch - size) / 2) : 0}
      testID={testID}
      style={({ pressed }: { pressed: boolean }) => [s.iconBtn, {
        width: size, height: size,
        backgroundColor: look.bg,
        borderWidth: look.border ? 1.5 : 0,
        borderColor: look.border,
      }, pressed && { opacity: BTN.pressedOpacity }, disabled && { opacity: BTN.disabledOpacity }]}
    >
      {renderIcon(icon, small ? 18 : 22, look.fg)}
      {badge ? (
        <View style={[s.badge, { backgroundColor: c.fail }]}>
          <AgText variant="badge" color="#FFFFFF">{badge > badgeMax ? `${badgeMax}+` : badge}</AgText>
        </View>
      ) : null}
    </Press>
  );
}

/* ---------- chips ---------- */

/** .ag-chip: a 40 high pill toggle; `on` fills it with the accent. */
export function Chip({ label, on, icon, count, dashed, onPress, testID }: {
  label: string; on?: boolean; icon?: IconLike; count?: number; dashed?: boolean; onPress?: () => void; testID?: string;
}) {
  const { c } = useAg();
  const fg = on ? '#FFFFFF' : c.inkStrong;
  return (
    <Press
      accessibilityRole="button"
      accessibilityState={{ selected: !!on }}
      onPress={onPress}
      testID={testID}
      hitSlop={{ top: 4, bottom: 4 }}
      style={[s.chip, {
        backgroundColor: on ? c.r : c.surface,
        borderColor: on || dashed ? c.r : c.outline,
        borderStyle: dashed && !on ? 'dashed' : 'solid',
      }]}
    >
      {renderIcon(icon, 16, on ? '#FFFFFF' : c.r)}
      <AgText variant="buttonSmall" color={fg} numberOfLines={1} style={{ flexShrink: 1 }}>{label}</AgText>
      {count != null ? (
        <View style={[s.chipCount, { backgroundColor: on ? '#FFFFFF' : c.soft }]}>
          <AgText variant="buttonSmall" color={on ? c.r : c.inkStrong} style={{ fontSize: 12 }}>{count}</AgText>
        </View>
      ) : null}
    </Press>
  );
}

/** .ag-chips: wrapping, or one sideways-scrolling row with `scroll`. */
export function Chips({ scroll, children, style }: { scroll?: boolean; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  if (scroll) {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[s.chips, { flexWrap: 'nowrap' }]} style={style}>
        {children}
      </ScrollView>
    );
  }
  return <View style={[s.chips, style]}>{children}</View>;
}

/* ---------- fields ---------- */

type Shell = { label?: string; hint?: string; error?: string | null; testID?: string };

function FieldShell({ label, hint, error, children }: Shell & { children: React.ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      {label ? <AgText variant="label">{label}</AgText> : null}
      {children}
      {hint && !error ? <AgText variant="hint">{hint}</AgText> : null}
      <FieldError>{error}</FieldError>
    </View>
  );
}

/** .ag-err, read out when it appears. */
export function FieldError({ children, testID }: { children?: string | null; testID?: string }) {
  if (!children) return null;
  return <AgText variant="error" accessibilityRole="alert" accessibilityLiveRegion="polite" testID={testID}>{children}</AgText>;
}

function useInputLook(error?: string | null) {
  const { c } = useAg();
  const [focused, setFocused] = useState(false);
  const text = textStyle('input', c);
  // The border, fill and focus ring. Text fields draw these on a View around the TextInput, never on
  // the TextInput: on Android, changing a TextInput's border or shadow swaps its background, which
  // drops its padding, so typed text ran into the rounded edge after the field had been focused.
  const frame: ViewStyle = {
    borderWidth: 1,
    borderColor: error ? c.fail : focused ? c.r : c.outline,
    backgroundColor: c.surface,
    // The website's 2px tint ring around a focused field.
    boxShadow: focused ? `0 0 0 2px ${c.rTint}` : undefined,
  };
  const style = { ...text, ...frame } as TextStyle;
  return { style, text, frame, setFocused, placeholder: c.inkFaint };
}

/** Splits a caller's field style: its border colour goes on the frame, the rest on the text. */
function splitFieldStyle(style?: StyleProp<TextStyle>) {
  const { borderColor, ...text } = StyleSheet.flatten(style) ?? {};
  return { frame: borderColor ? { borderColor } : null, text };
}

/** .ag-in in its field: a 56 high pill input with label, hint and error. */
export function TextField({ label, hint, error, testID, style, leading, ...rest }: Shell & Omit<TextInputProps, 'style'> & {
  style?: StyleProp<TextStyle>;
  /** An icon inside the pill, before the text (e.g. a pin for a place). */
  leading?: IconName;
}) {
  const look = useInputLook(error);
  const own = splitFieldStyle(style);
  const { c } = useAg();
  return (
    <FieldShell label={label} hint={hint} error={error}>
      <View style={[look.frame, s.inputFrame, leading ? s.inputFrameLead : null, own.frame]}>
        {leading ? <Icon name={leading} size={18} color={c.r} /> : null}
        <TextInput
          {...rest}
          accessibilityLabel={rest.accessibilityLabel ?? label}
          placeholderTextColor={look.placeholder}
          onFocus={(e) => { look.setFocused(true); rest.onFocus?.(e); }}
          onBlur={(e) => { look.setFocused(false); rest.onBlur?.(e); }}
          testID={testID}
          style={[look.text, s.inputText, leading ? { paddingLeft: 10 } : null, own.text]}
        />
      </View>
    </FieldShell>
  );
}

/** textarea.ag-in: 120 high at least, 18 corners. */
export function TextArea({ label, hint, error, testID, style, ...rest }: Shell & Omit<TextInputProps, 'style'> & { style?: StyleProp<TextStyle> }) {
  const look = useInputLook(error);
  const own = splitFieldStyle(style);
  return (
    <FieldShell label={label} hint={hint} error={error}>
      <View style={[look.frame, s.textArea, own.frame]}>
        <TextInput
          multiline
          {...rest}
          accessibilityLabel={rest.accessibilityLabel ?? label}
          placeholderTextColor={look.placeholder}
          onFocus={(e) => { look.setFocused(true); rest.onFocus?.(e); }}
          onBlur={(e) => { look.setFocused(false); rest.onBlur?.(e); }}
          testID={testID}
          style={[look.text, s.textAreaText, own.text]}
        />
      </View>
    </FieldShell>
  );
}

/**
 * select.ag-in: looks like the input with a chevron, and opens a sheet of choices (React Native has
 * no dropdown of its own).
 */
export function SelectField<T extends string>({ label, hint, error, testID, value, options, onChange, placeholder, inlineLabel }: Shell & {
  value: T | '';
  options: { value: T | ''; label: string }[];
  onChange: (v: T | '') => void;
  placeholder?: string;
  /** The field's name in a small line inside the pill, above the chosen value (instead of a label above). */
  inlineLabel?: string;
}) {
  const { c } = useAg();
  const look = useInputLook(error);
  const [open, setOpen] = useState(false);
  const chosen = options.find((o) => o.value === value);
  return (
    <FieldShell label={label} hint={hint} error={error}>
      <Press accessibilityRole="button" accessibilityLabel={label ?? inlineLabel ?? placeholder} accessibilityValue={{ text: chosen?.label ?? placeholder ?? '' }} onPress={() => setOpen(true)} testID={testID}
        style={[look.style as ViewStyle, s.input, s.select]}>
        {inlineLabel ? (
          <View style={{ flex: 1, minWidth: 0 }}>
            <AgText variant="hint" numberOfLines={1} style={{ fontSize: 11, lineHeight: 14 }}>{inlineLabel}</AgText>
            <AgText variant="input" color={chosen ? c.inkStrong : c.inkFaint} numberOfLines={1}>{chosen?.label ?? placeholder ?? ''}</AgText>
          </View>
        ) : (
          <AgText variant="input" color={chosen ? c.inkStrong : c.inkFaint} numberOfLines={1} style={{ flex: 1 }}>{chosen?.label ?? placeholder ?? ''}</AgText>
        )}
        <Icon name="down" size={18} color={c.inkStrong} />
      </Press>
      <AgSheet visible={open} onClose={() => setOpen(false)} title={label ?? inlineLabel ?? placeholder}>
        <View style={{ gap: 8 }}>
          {options.map((o) => (
            <Option key={o.value || 'none'} title={o.label} on={o.value === value} onPress={() => { onChange(o.value); setOpen(false); }}
              testID={testID ? `${testID}-${o.value || 'none'}` : undefined} />
          ))}
        </View>
      </AgSheet>
    </FieldShell>
  );
}

/* ---------- headings ---------- */

/** .ag-pagehead: an accent eyebrow over a 34 title, an optional small line under it. */
export function PageHead({ eyebrow, title, sub, children }: { eyebrow?: string; title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <View style={{ gap: 2 }}>
      {eyebrow ? <AgText variant="eyebrow">{eyebrow}</AgText> : null}
      <AgText variant="pageTitle" accessibilityRole="header">{title}</AgText>
      {sub ? <AgText variant="small" style={{ marginTop: 4 }}>{sub}</AgText> : null}
      {children}
    </View>
  );
}

/** .ag-sechead: eyebrow and title on the left, an action (See all) on the right. */
export function SecHead({ eyebrow, title, action, style }: { eyebrow?: string; title: string; action?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[s.secHead, style]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        {eyebrow ? <AgText variant="eyebrow">{eyebrow}</AgText> : null}
        <AgText variant="section" accessibilityRole="header">{title}</AgText>
      </View>
      {action}
    </View>
  );
}

/** .ag-seeall */
export function SeeAll({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  const { c } = useAg();
  return (
    <Press accessibilityRole="link" onPress={onPress} hitSlop={10} testID={testID} style={{ paddingVertical: 6 }}>
      <AgText variant="segment" color={c.r} style={{ fontFamily: 'NotoSans_600SemiBold' }}>{label}</AgText>
    </Press>
  );
}

/* ---------- surfaces ---------- */

/** .ag-box: the creme card (blush with `tone`), 22 corners, warm shadow unless `flat`. */
export function Box({ tone, flat, children, style, testID }: {
  tone?: 'blush'; flat?: boolean; children: React.ReactNode; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  const ag = useAg();
  const { c } = ag;
  const blush = tone === 'blush';
  return (
    <View testID={testID} style={[s.box, { borderColor: blush ? c.blush2 : c.warmline, boxShadow: flat ? undefined : ag.shadow.warm }, style]}>
      <LinearGradient colors={blush ? [c.blushHi, c.blush] : [c.cremeHi, c.creme]} style={[StyleSheet.absoluteFill, { borderRadius: ag.shape.card }]} />
      {children}
    </View>
  );
}

/** .ag-status: a small tag; pending by default, ok, no (failed) or info. */
export function Status({ tone = 'pending', children, testID, style }: { tone?: 'ok' | 'no' | 'info' | 'pending'; children: string; testID?: string; style?: StyleProp<ViewStyle> }) {
  const { c, dark } = useAg();
  const pair = { ok: [c.okBg, c.ok], no: [c.failBg, c.fail], info: [c.rTint, c.rPress], pending: [c.pendingBg, c.pending] }[tone];
  // The website's dark tags read at 2.4–3.3:1; their text is lightened to 4.5:1 here (light mode passes as is).
  const fg = dark ? readableOn(pair[1], pair[0]) : pair[1];
  return (
    <View testID={testID} style={[s.status, { backgroundColor: pair[0] }, style]}>
      <AgText variant="tag" color={fg}>{children}</AgText>
    </View>
  );
}

/* ---------- toggles ---------- */

/** .ag-seg: a segmented pill; the chosen one is white with an accent ring. */
export function Seg<T extends string>({ value, options, onChange, label, style }: {
  value: T; options: { value: T; label: string; icon?: IconLike; testID?: string }[]; onChange: (v: T) => void; label: string; style?: StyleProp<ViewStyle>;
}) {
  const { c } = useAg();
  return (
    <View accessibilityRole="tablist" accessibilityLabel={label} style={[s.seg, { backgroundColor: c.soft }, style]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Press key={o.value} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(o.value)} testID={o.testID} hitSlop={{ top: 4, bottom: 4 }}
            style={[s.segBtn, on && { backgroundColor: c.surface, borderColor: c.r, boxShadow: '0 2px 8px rgba(23,23,37,0.08)' }]}>
            {renderIcon(o.icon, 18, on ? c.r : c.inkStrong)}
            <AgText variant="segment" color={on ? c.r : c.inkStrong} numberOfLines={1} style={{ flexShrink: 1 }}>{o.label}</AgText>
          </Press>
        );
      })}
    </View>
  );
}

/* ---------- one question per screen ---------- */

/** .ag-steps: progress as 4 high segments, filled up to `at`. */
export function StepBar({ total, at, label }: { total: number; at: number; label?: string }) {
  const { c } = useAg();
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 1, max: total, now: at + 1 }} style={s.steps}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[s.step, { backgroundColor: i <= at ? c.r : c.hairline }]} />
      ))}
    </View>
  );
}

/** .ag-option: a one-tap choice with icon, title, a small line and a check dot. */
export function Option({ on, icon, title, sub, onPress, testID, multi }: {
  on?: boolean; icon?: IconLike; title: string; sub?: string; onPress?: () => void; testID?: string;
  /** One of several that can be on together: announced as a checkbox, not a radio button. */
  multi?: boolean;
}) {
  const { c } = useAg();
  return (
    <Press accessibilityRole={multi ? 'checkbox' : 'radio'} accessibilityState={{ checked: !!on }} onPress={onPress} testID={testID}
      style={[s.option, { borderColor: on ? c.r : c.outline, backgroundColor: on ? c.rTint : c.surface }]}>
      {renderIcon(icon, 24, c.r)}
      <View style={{ flex: 1, minWidth: 0 }}>
        <AgText variant="lead" style={{ fontSize: 16, lineHeight: 22 }}>{title}</AgText>
        {sub ? <AgText variant="small" style={{ fontSize: 13, lineHeight: 18 }}>{sub}</AgText> : null}
      </View>
      <View style={[s.dot, { borderColor: on ? c.r : c.controlOff, backgroundColor: on ? c.r : 'transparent' }]}>
        {on ? <Check size={13} weight="bold" color="#FFFFFF" /> : null}
      </View>
    </Press>
  );
}

/* ---------- menus ---------- */

/** .ag-micon: a 40 accent-tint circle holding a menu row's icon. */
export function MenuIcon({ icon }: { icon: IconLike }) {
  const { c } = useAg();
  return <View style={[s.micon, { backgroundColor: c.rTint }]}>{renderIcon(icon, 20, c.r)}</View>;
}

/** One .ag-menu row: icon, title and a small line, a warm rule under all but the last. */
export function MenuRow({ icon, title, sub, right, onPress, last, testID }: {
  icon?: IconLike; title: string; sub?: string; right?: React.ReactNode; onPress?: () => void; last?: boolean; testID?: string;
}) {
  const { c } = useAg();
  const rowStyle = [s.menuRow, !last && { borderBottomWidth: 1, borderBottomColor: c.warmline }];
  const body = (
    <>
      {icon ? <MenuIcon icon={icon} /> : null}
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <AgText variant="lead">{title}</AgText>
        {sub ? <AgText variant="small">{sub}</AgText> : null}
      </View>
      {right}
    </>
  );
  if (!onPress) return <View style={rowStyle} testID={testID}>{body}</View>;
  return <Press accessibilityRole="button" onPress={onPress} testID={testID} style={rowStyle}>{body}</Press>;
}

/* ---------- folds and sheets ---------- */

/**
 * A collapsible card of a host form (the website's Fold, host.css .ag-host-fold): the whole title
 * row opens it, the caret turns, the body sits under a hairline. `open` sets how it starts and
 * reopens it when it turns true.
 */
export function Fold({ title, summary, open: wantOpen, children, testID }: {
  title: string; summary?: string; open?: boolean; children: React.ReactNode; testID?: string;
}) {
  const { c } = useAg();
  const [open, setOpen] = useState(!!wantOpen);
  React.useEffect(() => {
    if (wantOpen) setOpen(true);
  }, [wantOpen]);
  return (
    <Box testID={testID} style={{ gap: 0, padding: 0 }}>
      <Press accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((o) => !o)}
        style={s.foldHead} testID={testID ? `${testID}-toggle` : undefined}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <AgText variant="boxTitle">{title}</AgText>
          {summary ? <AgText variant="small">{summary}</AgText> : null}
        </View>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
          <CaretDown size={20} color={c.inkMuted} />
        </View>
      </Press>
      {open ? <View style={[s.foldBody, { borderTopColor: c.hairline }]}>{children}</View> : null}
    </Box>
  );
}

/**
 * A bottom sheet in the website's look (components/listing-detail/Sheet.tsx): a creme panel with a
 * round close in its top corner. `onClose` missing makes it one that must be answered (no close,
 * the back button and the dim area do nothing).
 */
export function AgSheet({ visible, onClose, title, children, footer, testID }: {
  visible: boolean; onClose?: () => void; title?: string; children: React.ReactNode; footer?: React.ReactNode; testID?: string;
}) {
  const ag = useAg();
  const { c } = ag;
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const close = onClose ?? (() => {});
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <KeyboardAvoidingView style={s.sheetWrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable accessibilityRole={onClose ? 'button' : undefined} accessibilityLabel={onClose ? t('agClose') : undefined} onPress={close}
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)' }]} />
        <View testID={testID} style={[s.sheet, { backgroundColor: c.creme, borderColor: c.warmline, paddingBottom: 16 + insets.bottom, boxShadow: ag.shadow.lg }]}>
          {onClose ? (
            <View style={s.sheetClose}>
              <IconButton label={t('agClose')} icon="close" small onPress={onClose} testID={testID ? `${testID}-close` : undefined} />
            </View>
          ) : null}
          {title ? (
            <AgText variant="section" accessibilityRole="header" style={{ marginBottom: 12, paddingRight: onClose ? 44 : 0 }}>{title}</AgText>
          ) : null}
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingBottom: 8 }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {footer ? <View style={{ paddingTop: 12 }}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  btn: { flexDirection: 'row', alignItems: 'center', maxWidth: '100%', borderRadius: 999, overflow: 'hidden' },
  go: { borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  iconBtn: { borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, borderWidth: 2, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1 },
  chipCount: { paddingHorizontal: 6, borderRadius: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  // Extra inset keeps typed text clear of the rounded edge, especially on Android.
  input: { height: 56, paddingHorizontal: 24, borderRadius: 999 },
  // A text field: the frame View, and the TextInput that fills it and owns the inset (vertical 0
  // clears Android's own padding; the single line still centres in the 54 inside the border).
  inputFrame: { height: 56, borderRadius: 999 },
  inputFrameLead: { flexDirection: 'row', alignItems: 'center', paddingLeft: 18 },
  inputText: { flex: 1, paddingHorizontal: 24, paddingVertical: 0 },
  textArea: { minHeight: 120, borderRadius: 18 },
  textAreaText: { flexGrow: 1, minHeight: 118, paddingHorizontal: 18, paddingVertical: 14, textAlignVertical: 'top' },
  select: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 18 },
  secHead: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginTop: 16, marginBottom: 10 },
  box: { gap: 12, padding: 16, borderRadius: 22, borderWidth: 1, overflow: 'visible' },
  status: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  seg: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 999 },
  segBtn: { flex: 1, minWidth: 0, minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1.5, borderColor: 'transparent' },
  steps: { flexDirection: 'row', gap: 6 },
  step: { flex: 1, height: 4, borderRadius: 3 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 18, borderWidth: 1 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  micon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingVertical: 8, paddingHorizontal: 4 },
  foldHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 56, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 22 },
  foldBody: { gap: 16, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 16, borderTopWidth: 1 },
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '90%', paddingHorizontal: 16, paddingTop: 18, borderTopLeftRadius: 22, borderTopRightRadius: 22, borderWidth: 1, borderBottomWidth: 0 },
  sheetClose: { position: 'absolute', top: 12, right: 12, zIndex: 1 },
});
