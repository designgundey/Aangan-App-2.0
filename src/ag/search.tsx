/**
 * Pieces Explore and the category lists share, as the website's styles/screens/category.css and
 * components/home/cards.tsx CategoryTiles draw them.
 */
import type { TextInputInstance } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { useI18n } from '@/i18n';

import type { IconName } from './icons';
import { AgText, Icon } from './primitives';
import { Press } from './Press';
import { useAg } from './ThemeProvider';

/**
 * .ag-category-searchrow: a white search pill (accent ring when focused) and round buttons beside it.
 * `actions` are the round buttons (RoundAction).
 */
export function SearchPill({ value, onChange, onSubmit, placeholder, actions, testID, inputRef }: {
  value: string; onChange: (v: string) => void; onSubmit: () => void; placeholder: string; actions?: React.ReactNode; testID?: string;
  /** To put the cursor in the box from outside (voice search's "Type instead"). */
  inputRef?: React.Ref<TextInputInstance>;
}) {
  const { t } = useI18n();
  const { c } = useAg();
  const [focused, setFocused] = useState(false);
  return (
    <View style={s.row}>
      <View style={[s.pill, { borderColor: focused ? c.r : c.outline, backgroundColor: c.surface, boxShadow: focused ? `0 0 0 2px ${c.rTint}` : undefined }]}>
        <Icon name="search" size={24} color={c.r} />
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChange}
          onSubmitEditing={onSubmit}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          returnKeyType="search"
          placeholder={placeholder}
          placeholderTextColor="#7A7A7A"
          accessibilityLabel={placeholder}
          selectionColor={c.r}
          style={[s.input, { color: c.inkStrong }]}
          testID={testID}
        />
        {value ? (
          <Press accessibilityRole="button" accessibilityLabel={t('agClear')} onPress={() => onChange('')} style={s.clear}>
            <Icon name="close" size={18} color={c.inkMuted} />
          </Press>
        ) : null}
      </View>
      {actions ? <View style={s.actions}>{actions}</View> : null}
    </View>
  );
}

/** One of the round 56 buttons beside the search pill (Search, Filters, voice). */
export function RoundAction({ icon, label, onPress, on, testID }: { icon: IconName; label: string; onPress: () => void; on?: boolean; testID?: string }) {
  const { c } = useAg();
  return (
    <Press accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: !!on }} onPress={onPress}
      style={[s.round, { borderColor: on ? c.r : 'rgba(228,228,228,0.7)', backgroundColor: `${c.surface}9E` }]} testID={testID}>
      <Icon name={icon} size={24} color={c.inkStrong} />
    </Press>
  );
}

export type CategoryTile = { key: string; go: string; icon: IconName; title: string; sub: string };

/** .ag-tiles: two columns, alternating creme and blush, accent icon, the circled arrow in the corner. */
export function CategoryTiles({ tiles, testIDPrefix, label }: { tiles: CategoryTile[]; testIDPrefix?: string; label?: string }) {
  const ag = useAg();
  const { c } = ag;
  const rows: CategoryTile[][] = [];
  for (let i = 0; i < tiles.length; i += 2) rows.push(tiles.slice(i, i + 2));
  return (
    <View style={{ gap: 10 }} accessibilityLabel={label}>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: 'row', gap: 10 }}>
          {row.map((tile, i) => {
            const alt = (r * 2 + i) % 2 === 1;
            return (
              <Press key={tile.key} accessibilityRole="link" accessibilityLabel={`${tile.title}. ${tile.sub}`} onPress={() => router.push(tile.go as never)}
                style={[s.tile, { borderColor: alt ? c.blush2 : c.warmline, boxShadow: ag.shadow.warm }]} testID={testIDPrefix ? `${testIDPrefix}${tile.key}` : undefined}>
                <LinearGradient colors={alt ? [c.blushHi, c.blush] : [c.cremeHi, c.creme2]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
                {/* In a View: on the web a bare svg would sit under the absolutely placed gradient. */}
                <View><Icon name={tile.icon} size={24} color={c.r} /></View>
                <AgText variant="boxTitle" style={{ marginTop: 2 }}>{tile.title}</AgText>
                <AgText variant="tileSub" numberOfLines={2}>{tile.sub}</AgText>
                <View style={[s.go, { borderColor: c.r, backgroundColor: c.surface }]}><Icon name="arrowne" size={16} color={c.r} /></View>
              </Press>
            );
          })}
          {row.length < 2 ? <View style={{ flex: 1 }} /> : null}
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pill: { flex: 1, minWidth: 0, height: 56, flexDirection: 'row', alignItems: 'center', gap: 16, paddingLeft: 16, paddingRight: 12, borderWidth: 1, borderRadius: 999 },
  input: { flex: 1, height: 48, fontFamily: 'NotoSans_400Regular', fontSize: 16, letterSpacing: 0.5, paddingVertical: 0 },
  clear: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  round: { width: 56, height: 56, borderRadius: 28, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  tile: { flex: 1, minWidth: 0, minHeight: 84, gap: 2, paddingTop: 12, paddingBottom: 12, paddingLeft: 14, paddingRight: 44, borderRadius: 22, borderWidth: 1, overflow: 'hidden' },
  go: { position: 'absolute', right: 12, bottom: 12, width: 28, height: 28, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
