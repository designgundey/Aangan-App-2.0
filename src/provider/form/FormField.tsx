import React from 'react';
import { ActivityIndicator, StyleSheet, TextInput, View } from 'react-native';

import { useAg, useAgStyles, type Ag } from '@/ag';
import { Card, Slab, Touch, Txt } from '@/components';

/**
 * One labelled text field, the same in host setup and the listing editor, so a host sees the
 * same form whether it is their first listing or their fifth.
 */
export function FormField({
  label,
  value,
  placeholder,
  onChange,
  trailing,
  trailingLabel,
  trailingBusy,
  onTrailingPress,
  keyboard,
  multiline,
  invalid,
  autoCapitalize,
}: {
  label: string;
  value: string;
  placeholder?: string;
  onChange: (v: string) => void;
  trailing?: string;
  /** When `onTrailingPress` is set the trailing glyph is a button, described by this. */
  trailingLabel?: string;
  trailingBusy?: boolean;
  onTrailingPress?: () => void;
  keyboard?: 'default' | 'email-address' | 'numeric' | 'url';
  multiline?: boolean;
  invalid?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'characters';
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const plain = keyboard === 'email-address' || keyboard === 'url';
  return (
    <Card style={[styles.field, invalid && styles.fieldInvalid]}>
      <View style={{ flex: 1 }}>
        <Slab size={10}>{label}</Slab>
        <TextInput
          value={value}
          placeholder={placeholder}
          placeholderTextColor={c.inkFaint}
          onChangeText={onChange}
          accessibilityLabel={label}
          keyboardType={keyboard ?? 'default'}
          autoCapitalize={autoCapitalize ?? (plain ? 'none' : 'sentences')}
          autoCorrect={plain ? false : undefined}
          multiline={multiline}
          numberOfLines={multiline ? 3 : 1}
          style={[styles.input, multiline && styles.inputMulti]}
        />
      </View>
      {trailing && onTrailingPress ? (
        <Touch
          accessibilityRole="button"
          accessibilityLabel={trailingLabel ?? trailing}
          onPress={onTrailingPress}
          disabled={trailingBusy}
          hitSlop={10}
          style={styles.trailingBtn}
        >
          {trailingBusy ? <ActivityIndicator size="small" color={c.r} /> : <Txt size={18}>{trailing}</Txt>}
        </Touch>
      ) : trailing ? (
        <Txt size={16}>{trailing}</Txt>
      ) : null}
    </Card>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  field: {
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  fieldInvalid: { borderColor: c.fail, borderWidth: 1.5 },
  input: {
    fontFamily: 'NotoSans_600SemiBold',
    fontSize: 14,
    color: c.inkStrong,
    marginTop: 3,
    padding: 0,
  },
  inputMulti: { minHeight: 58, textAlignVertical: 'top' },
  trailingBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
});
