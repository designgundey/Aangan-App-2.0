/**
 * The website's design-system primitives (frontend/src/components/ag/index.tsx and the classes in
 * styles/aangan.css), one React Native twin each, with the same names, variants and sizes. Screens
 * are built from these; nothing else restates a colour, size or radius.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowUpRight, CaretDown, Check } from 'phosphor-react-native';
import React, { useState } from 'react';
import {
  Modal,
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


import { readableOn } from '@/lib/businessTheme';

import { ICONS, type IconName } from './icons';
import { Press } from './Press';
import { useAg } from './ThemeProvider';
import { textStyle, type TextRole } from './type';

/* ---------- text and icons ---------- */

/** Text in one of the website's type roles (type.ts, `variant`). `color` overrides the role's colour. */
export function AgText({ variant = 'body', color, style, ...rest }: TextProps & { variant?: TextRole; color?: string }) {
  const { c } = useAg();
  return <Text {...rest} style={[textStyle(variant, c), color ? { color } : null, style]} />;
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

export type BtnVariant = 'primary' | 'std' | 'tonal' | 'text' | 'stop';

/**
 * .ag-btn: std (outlined, 52), primary (accent fill, 56), tonal (creme2), text (accent link), stop
 * (danger outline); `size="sm"` is 44 high. `go` ends it in the circled arrow navigation uses.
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
  size?: 'md' | 'sm';
  icon?: IconLike;
  onPress?: () => void;
  disabled?: boolean;
  testID?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useAg();
  const sm = size === 'sm';
  const primary = variant === 'primary';
  const text = variant === 'text';
  const height = text ? undefined : primary && !sm ? 56 : sm ? 44 : 52;
  const pad = text ? 2 : primary && !sm ? 24 : sm ? 18 : 22;
  const padRight = go && !text ? (primary && !sm ? 8 : sm ? 5 : 7) : pad;
  const goSize = sm ? 32 : primary ? 40 : 36;

  const look: Record<BtnVariant, { bg: string; border: string; fg: string; iconFg: string }> = {
    std: { bg: c.surface, border: c.outline, fg: c.inkStrong, iconFg: c.r },
    primary: { bg: c.r, border: c.r, fg: c.onR, iconFg: c.onR },
    tonal: { bg: c.creme2, border: c.creme2, fg: c.inkStrong, iconFg: c.r },
    text: { bg: 'transparent', border: 'transparent', fg: c.r, iconFg: c.r },
    stop: { bg: c.surface, border: c.failLine, fg: c.fail, iconFg: c.fail },
  };
  const v = look[variant];

  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }: { pressed: boolean }) => [
        s.btn,
        {
          height,
          minHeight: height,
          paddingLeft: pad,
          paddingRight: padRight,
          paddingVertical: text ? 4 : 0,
          gap: go ? (primary ? 16 : 14) : 10,
          backgroundColor: primary && pressed ? c.rPress : v.bg,
          borderColor: primary && pressed ? c.rPress : v.border,
          borderWidth: text ? 0 : 1,
          alignSelf: block ? 'stretch' : 'flex-start',
          justifyContent: center ? 'center' : 'flex-start',
        },
        disabled && { opacity: 0.45 },
        style,
      ]}
    >
      {({ pressed }: { pressed: boolean }) => (
        <>
          {/* The website washes a pressed button with its own colour at 12%. */}
          {pressed && !primary && !text ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: v.fg, opacity: 0.12 }]} /> : null}
          {renderIcon(icon, 18, v.iconFg)}
          <AgText variant={primary && !sm ? 'buttonPrimary' : sm ? 'buttonSmall' : 'button'} color={v.fg} numberOfLines={1} style={{ flexShrink: 1 }}>
            {label}
          </AgText>
          {go && !text ? (
            <View style={[s.go, center ? null : { marginLeft: 'auto' }, {
              width: goSize, height: goSize, borderColor: primary ? '#FFFFFF' : c.r, backgroundColor: primary ? '#FFFFFF' : 'transparent',
            }]}>
              <ArrowUpRight size={sm ? 14 : 15} weight="bold" color={primary && pressed ? c.rPress : c.r} />
            </View>
          ) : null}
        </>
      )}
    </Press>
  );
}

/** .ag-iconbtn: a round 44 button (32 when small); `tint` fills it with the accent tint, `on` is a saved heart. */
export function IconButton({
  label,
  icon,
  tint,
  on,
  small,
  badge,
  onPress,
  disabled,
  testID,
}: {
  label: string;
  icon: IconLike;
  tint?: boolean;
  on?: boolean;
  small?: boolean;
  /** A count on the corner (notifications). */
  badge?: number;
  onPress?: () => void;
  disabled?: boolean;
  testID?: string;
}) {
  const { c } = useAg();
  const size = small ? 32 : 44;
  const fg = tint ? c.r : on ? c.fail : c.inkStrong;
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, selected: on }}
      onPress={onPress}
      disabled={disabled}
      hitSlop={small ? 6 : 0}
      testID={testID}
      style={[s.iconBtn, {
        width: size, height: size,
        borderWidth: tint ? 0 : 1,
        borderColor: on ? c.failLine : c.outline,
        backgroundColor: tint ? c.rTint : c.surface,
      }, disabled && { opacity: 0.45 }]}
    >
      {renderIcon(icon, small ? 18 : 24, fg)}
      {badge ? (
        <View style={[s.badge, { backgroundColor: c.fail, borderColor: c.page }]}>
          <AgText variant="tag" color="#FFFFFF" style={{ fontSize: 11, lineHeight: 14, letterSpacing: 0 }}>{badge > 99 ? '99+' : badge}</AgText>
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
      style={[s.chip, {
        backgroundColor: on ? c.r : c.surface,
        borderColor: on || dashed ? c.r : c.outline,
        borderStyle: dashed && !on ? 'dashed' : 'solid',
      }]}
    >
      {renderIcon(icon, 16, on ? '#FFFFFF' : c.r)}
      <AgText variant="buttonSmall" color={fg} numberOfLines={1}>{label}</AgText>
      {count != null ? (
        <View style={[s.chipCount, { backgroundColor: on ? '#FFFFFF' : c.soft }]}>
          <AgText variant="buttonSmall" color={on ? c.r : c.inkStrong} style={{ fontSize: 12, lineHeight: 16 }}>{count}</AgText>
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
  const style: TextStyle = {
    ...textStyle('input', c),
    borderWidth: 1,
    borderColor: error ? c.fail : focused ? c.r : c.outline,
    backgroundColor: c.surface,
    // The website's 2px tint ring around a focused field.
    boxShadow: focused ? `0 0 0 2px ${c.rTint}` : undefined,
  };
  return { style, setFocused, placeholder: c.inkFaint };
}

/** .ag-in in its field: a 56 high pill input with label, hint and error. */
export function TextField({ label, hint, error, testID, style, ...rest }: Shell & Omit<TextInputProps, 'style'> & { style?: StyleProp<TextStyle> }) {
  const look = useInputLook(error);
  return (
    <FieldShell label={label} hint={hint} error={error}>
      <TextInput
        {...rest}
        accessibilityLabel={rest.accessibilityLabel ?? label}
        placeholderTextColor={look.placeholder}
        onFocus={(e) => { look.setFocused(true); rest.onFocus?.(e); }}
        onBlur={(e) => { look.setFocused(false); rest.onBlur?.(e); }}
        testID={testID}
        style={[look.style, s.input, style]}
      />
    </FieldShell>
  );
}

/** textarea.ag-in: 120 high at least, 18 corners. */
export function TextArea({ label, hint, error, testID, style, ...rest }: Shell & Omit<TextInputProps, 'style'> & { style?: StyleProp<TextStyle> }) {
  const look = useInputLook(error);
  return (
    <FieldShell label={label} hint={hint} error={error}>
      <TextInput
        multiline
        {...rest}
        accessibilityLabel={rest.accessibilityLabel ?? label}
        placeholderTextColor={look.placeholder}
        onFocus={(e) => { look.setFocused(true); rest.onFocus?.(e); }}
        onBlur={(e) => { look.setFocused(false); rest.onBlur?.(e); }}
        testID={testID}
        style={[look.style, s.textArea, style]}
      />
    </FieldShell>
  );
}

/**
 * select.ag-in: looks like the input with a chevron, and opens a sheet of choices (React Native has
 * no dropdown of its own).
 */
export function SelectField<T extends string>({ label, hint, error, testID, value, options, onChange, placeholder }: Shell & {
  value: T | '';
  options: { value: T | ''; label: string }[];
  onChange: (v: T | '') => void;
  placeholder?: string;
}) {
  const { c } = useAg();
  const look = useInputLook(error);
  const [open, setOpen] = useState(false);
  const chosen = options.find((o) => o.value === value);
  return (
    <FieldShell label={label} hint={hint} error={error}>
      <Press accessibilityRole="button" accessibilityLabel={label} accessibilityHint={chosen?.label} onPress={() => setOpen(true)} testID={testID}
        style={[look.style as ViewStyle, s.input, s.select]}>
        <AgText variant="input" color={chosen ? c.inkStrong : c.inkFaint} numberOfLines={1} style={{ flex: 1 }}>{chosen?.label ?? placeholder ?? ''}</AgText>
        <Icon name="down" size={18} color={c.inkStrong} />
      </Press>
      <AgSheet visible={open} onClose={() => setOpen(false)} title={label}>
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
      <AgText variant="buttonSmall" color={c.r} style={{ fontFamily: 'NotoSans_600SemiBold' }}>{label}</AgText>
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
export function Status({ tone = 'pending', children, testID }: { tone?: 'ok' | 'no' | 'info' | 'pending'; children: string; testID?: string }) {
  const { c, dark } = useAg();
  const pair = { ok: [c.okBg, c.ok], no: [c.failBg, c.fail], info: [c.rTint, c.rPress], pending: [c.pendingBg, c.pending] }[tone];
  // The website's dark tags read at 2.4–3.3:1; their text is lightened to 4.5:1 here (light mode passes as is).
  const fg = dark ? readableOn(pair[1], pair[0]) : pair[1];
  return (
    <View testID={testID} style={[s.status, { backgroundColor: pair[0] }]}>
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
          <Press key={o.value} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(o.value)} testID={o.testID}
            style={[s.segBtn, on && { backgroundColor: c.surface, borderColor: c.r, boxShadow: '0 2px 8px rgba(23,23,37,0.08)' }]}>
            {renderIcon(o.icon, 18, on ? c.r : c.inkStrong)}
            <AgText variant="buttonSmall" color={on ? c.r : c.inkStrong} numberOfLines={1}>{o.label}</AgText>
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
export function Option({ on, icon, title, sub, onPress, testID }: {
  on?: boolean; icon?: IconLike; title: string; sub?: string; onPress?: () => void; testID?: string;
}) {
  const { c } = useAg();
  return (
    <Press accessibilityRole="radio" accessibilityState={{ checked: !!on }} onPress={onPress} testID={testID}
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
  return (
    <Press accessibilityRole={onPress ? 'button' : undefined} onPress={onPress} disabled={!onPress} testID={testID}
      style={[s.menuRow, !last && { borderBottomWidth: 1, borderBottomColor: c.warmline }]}>
      {icon ? <MenuIcon icon={icon} /> : null}
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <AgText variant="lead">{title}</AgText>
        {sub ? <AgText variant="small">{sub}</AgText> : null}
      </View>
      {right}
    </Press>
  );
}

/* ---------- folds and sheets ---------- */

/** A collapsible card of a host form (the website's Fold): title and summary, opens in place. */
export function Fold({ title, summary, open: startOpen, children, testID }: {
  title: string; summary?: string; open?: boolean; children: React.ReactNode; testID?: string;
}) {
  const { c } = useAg();
  const [open, setOpen] = useState(!!startOpen);
  return (
    <Box testID={testID} style={{ gap: 0 }}>
      <Press accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((o) => !o)}
        style={[s.foldHead, { minHeight: 44 }]} testID={testID ? `${testID}-toggle` : undefined}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <AgText variant="boxTitle">{title}</AgText>
          {summary ? <AgText variant="small" numberOfLines={1}>{summary}</AgText> : null}
        </View>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
          <CaretDown size={20} color={c.inkMuted} />
        </View>
      </Press>
      {open ? <View style={{ gap: 14, marginTop: 14 }}>{children}</View> : null}
    </Box>
  );
}

/** A bottom sheet in the website's look: page-coloured panel, title, round close, content. */
export function AgSheet({ visible, onClose, title, children, footer }: {
  visible: boolean; onClose: () => void; title?: string; children: React.ReactNode; footer?: React.ReactNode;
}) {
  const ag = useAg();
  const { c } = ag;
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={s.sheetWrap}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.45)' }]} />
        <View style={[s.sheet, { backgroundColor: c.page, paddingBottom: 16 + insets.bottom, boxShadow: ag.shadow.lg }]}>
          <View style={[s.grab, { backgroundColor: c.hairline }]} />
          <View style={s.sheetHead}>
            <AgText variant="section" style={{ flex: 1 }} accessibilityRole="header">{title ?? ''}</AgText>
            <IconButton label="Close" icon="close" small onPress={onClose} />
          </View>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingBottom: 8 }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {footer ? <View style={{ paddingTop: 12 }}>{footer}</View> : null}
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  btn: { flexDirection: 'row', alignItems: 'center', maxWidth: '100%', borderRadius: 999, overflow: 'hidden' },
  go: { borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  iconBtn: { borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1 },
  chipCount: { paddingHorizontal: 6, borderRadius: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { height: 56, paddingHorizontal: 20, borderRadius: 999 },
  textArea: { minHeight: 120, paddingHorizontal: 18, paddingVertical: 14, borderRadius: 18, textAlignVertical: 'top' },
  select: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 18 },
  secHead: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginTop: 16, marginBottom: 10 },
  box: { gap: 12, padding: 16, borderRadius: 22, borderWidth: 1, overflow: 'visible' },
  status: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  seg: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 999 },
  segBtn: { flex: 1, height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1.5, borderColor: 'transparent' },
  steps: { flexDirection: 'row', gap: 6 },
  step: { flex: 1, height: 4, borderRadius: 3 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 18, borderWidth: 1 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  micon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingVertical: 8, paddingHorizontal: 4 },
  foldHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '88%', paddingHorizontal: 16, paddingTop: 8, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  grab: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 8 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
});
