import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AgText, Button, IconButton, Seg, TextField, useAgStyles, type Ag } from '@/ag';
import { useI18n } from '@/i18n';
import { optionLabel } from '@/lib/optionLabel';
import type { RouteFare } from '@/lib/routeFares';
import { capPrice } from '@/lib/setupForm';

/**
 * A driver's routes, as the website's components/provider/RouteEditor.tsx: the list of routes
 * (add one by name, remove one) and, apart from it, one price and unit per route. Saved as the
 * web saves them: `{ route, price, unit }` rows (lib/routeFares.ts).
 */

/** The routes with remove buttons, and a name field to add one. */
export function RouteListEditor({ routes, onChange, emptyNote }: { routes: RouteFare[]; onChange: (next: RouteFare[]) => void; emptyNote?: string }) {
  const { t } = useI18n();
  const styles = useAgStyles(makeStyles);
  const [input, setInput] = useState('');
  const add = () => {
    const value = input.trim();
    if (!value) return;
    // The same route twice would get two prices with no way to tell which applies.
    if (!routes.some((r) => r.route.toLowerCase() === value.toLowerCase())) onChange([...routes, { route: value, price: 0, unit: 'trip' }]);
    setInput('');
  };
  return (
    <View style={{ gap: 8 }} testID="route-list">
      {routes.map((r, i) => (
        <View key={`${r.route}-${i}`} style={styles.listRow}>
          <AgText variant="body" style={{ flex: 1, minWidth: 0 }}>{optionLabel(t, r.route)}</AgText>
          {r.price > 0 ? <AgText variant="small">{`₹${r.price} ${t(r.unit === 'day' ? 'unitDay' : 'unitTrip')}`}</AgText> : null}
          <IconButton small icon="close" label={t('h3RemoveRoute', { route: r.route })} onPress={() => onChange(routes.filter((_, j) => j !== i))} />
        </View>
      ))}
      {routes.length === 0 && emptyNote ? <AgText variant="small">{emptyNote}</AgText> : null}
      <View style={styles.addRow}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <TextField
            value={input}
            onChangeText={setInput}
            onSubmitEditing={add}
            returnKeyType="done"
            placeholder={t('h3RoutePh')}
            accessibilityLabel={t('h3RoutePh')}
            testID="route-add-input"
          />
        </View>
        <Button size="sm" icon="plus" label={t('hpAmenityAdd')} onPress={add} testID="route-add" />
      </View>
    </View>
  );
}

/** One price and unit per route; routes are added and removed in the list, so a fare edit cannot lose one. */
export function RouteFareTable({ routes, onChange, emptyNote }: { routes: RouteFare[]; onChange: (next: RouteFare[]) => void; emptyNote?: string }) {
  const { t } = useI18n();
  const styles = useAgStyles(makeStyles);
  const patch = (i: number, fields: Partial<RouteFare>) => onChange(routes.map((r, j) => (j === i ? { ...r, ...fields } : r)));
  if (routes.length === 0) return <AgText variant="small">{emptyNote}</AgText>;
  return (
    <View style={{ gap: 10 }} testID="route-fares">
      {routes.map((r, i) => (
        <View key={`${r.route}-${i}`} style={styles.fareRow}>
          <AgText variant="label">{optionLabel(t, r.route)}</AgText>
          <View style={styles.pair}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <TextField
                value={r.price ? String(r.price) : ''}
                onChangeText={(v) => patch(i, { price: Number(capPrice(v)) || 0 })}
                keyboardType="number-pad"
                placeholder="₹ 0"
                accessibilityLabel={t('h3RateFor', { route: r.route })}
                testID={`route-fare-${i}`}
              />
            </View>
            <Seg
              label={t('hpUnitHint')}
              value={r.unit}
              onChange={(unit) => patch(i, { unit })}
              options={[
                { value: 'trip', label: t('unitTrip'), testID: `route-unit-trip-${i}` },
                { value: 'day', label: t('unitDay'), testID: `route-unit-day-${i}` },
              ]}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      ))}
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingLeft: 16, paddingRight: 8, borderRadius: 18, borderWidth: 1, borderColor: c.warmline, backgroundColor: c.surface },
  addRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  fareRow: { gap: 8, padding: 12, borderRadius: 18, borderWidth: 1, borderColor: c.warmline, backgroundColor: c.surface },
  pair: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
