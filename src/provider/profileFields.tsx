import { Camera, MagnifyingGlass, Plus, Trash } from 'phosphor-react-native';
import React, { useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Switch, TextInput, View } from 'react-native';

import { uploadListingImage } from '@/api/endpoints';
import type { ListingDTO } from '@/api/types';
import { Photo, Sheet, Touch, Txt } from '@/components';
import { unitKey } from '@/components/listingDetail';
import { useI18n } from '@/i18n';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { PHOTO_KINDS, type PhotoKind } from '@/lib/photoGroups';
import { pickImage, PickCancelled } from '@/media/pick';
import { AgText, useAg } from '@/ag';
import { colors, radius, touch } from '@/theme';

/**
 * The form pieces the Business profile (app/provider/profile.tsx) and each listing's editor
 * (app/provider/listing-editor.tsx) share: cards, labelled fields, chips, the priced-rows editor,
 * the amenity and recommended-driver pickers and the photo gallery. Moved out of the profile when
 * a listing's own offers and photos moved onto its editor (website decision 2026-11-26).
 */

export const GUIDE_TYPES = ['trekking', 'heritage', 'nature', 'birding', 'tea', 'cultural', 'city', 'photography'];
export const SEASONS = ['spring', 'summer', 'monsoon', 'autumn', 'winter'];
export const MENU_UNITS = ['plate', 'item', 'cup', 'head'];
export const GOODS_UNITS = ['item', 'piece', 'kg', 'gram', 'litre', 'pack', 'dozen'];
export const MAX_GOODS = 10;

export const KIND_LABEL = {
  front: 'photoKindFront',
  outside: 'photoKindOutside',
  room: 'photoKindRoom',
  other: 'photoKindOther',
} as const;

/**
 * A priced row: a route, a room, food, a menu item, goods, a guide's service. `keep` carries what
 * this editor does not show (a room's `occ`, `extra_beds`, `extra_bed_price`, `available`) so a save
 * does not drop what the website set.
 */
export type Row = { name: string; price: string; unit: string; photo?: string; keep?: Record<string, unknown> };

const SHOWN = new Set(['name', 'route', 'price', 'unit', 'photo']);

export const rowsFrom = (v: unknown, nameKey: string, unit: string): Row[] =>
  (Array.isArray(v) ? v : []).map((r: any) => {
    // Older listings saved routes as bare strings.
    if (typeof r === 'string') return { name: r, price: '', unit };
    const keep = Object.fromEntries(Object.entries(r ?? {}).filter(([k]) => !SHOWN.has(k)));
    return {
      name: String(r?.[nameKey] ?? r?.name ?? ''),
      price: r?.price ? String(r.price) : '',
      unit: r?.unit || unit,
      ...(r?.photo ? { photo: String(r.photo) } : {}),
      ...(Object.keys(keep).length ? { keep } : {}),
    };
  });

export const rowsOut = (rows: Row[]) =>
  rows
    .filter((r) => r.name.trim())
    .map((r) => ({ ...(r.keep ?? {}), name: r.name.trim(), price: Number(r.price) || 0, unit: r.unit, ...(r.photo ? { photo: r.photo } : {}) }));

export const str = (v: unknown) => (typeof v === 'string' ? v : '');
export const numStr = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? String(v) : '');

/* ── Pieces ───────────────────────────────────────────────────────────────── */

/** A host form's card, as the website's (.ag-box): creme, warm line, an 18/24 heading and a small note. */
export function Card({ title, note, children, testID }: { title?: string; note?: string; children: React.ReactNode; testID?: string }) {
  const ag = useAg();
  return (
    <View style={[formStyles.card, { backgroundColor: ag.c.creme, borderColor: ag.c.warmline, boxShadow: ag.shadow.warm }]} testID={testID}>
      {title ? <AgText variant="section" accessibilityRole="header">{title}</AgText> : null}
      {note ? <AgText variant="small" style={{ marginTop: 4 }}>{note}</AgText> : null}
      <View style={{ gap: 16, marginTop: title || note ? 14 : 0 }}>{children}</View>
    </View>
  );
}

/** A field's label (.ag-field: 500 14/20 in ink). */
export function Label({ text }: { text: string }) {
  return <AgText variant="label">{text}</AgText>;
}

export function Field({
  label,
  hint,
  value,
  onChange,
  placeholder,
  keyboard,
  multiline,
  editable,
  maxLength,
  testID,
}: {
  label: string;
  hint?: string;
  maxLength?: number;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  keyboard?: 'phone-pad' | 'number-pad';
  multiline?: boolean;
  editable?: boolean;
  testID?: string;
}) {
  return (
    <View>
      <Label text={label} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        keyboardType={keyboard ?? 'default'}
        multiline={multiline}
        editable={editable}
        maxLength={maxLength}
        accessibilityLabel={label}
        testID={testID}
        style={[formStyles.input, multiline && { minHeight: 120, borderRadius: 18, paddingTop: 14, textAlignVertical: 'top' }, editable === false && { opacity: 0.7 }]}
      />
      {hint ? (
        <Txt size={12} color={colors.inkSoft} style={{ marginTop: 4 }}>
          {hint}
        </Txt>
      ) : null}
    </View>
  );
}

export function ToggleRow({
  label,
  note,
  value,
  onChange,
  disabled,
  testID,
}: {
  label: string;
  note?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  testID?: string;
}) {
  return (
    <View style={[formStyles.row, { gap: 12 }]}>
      <View style={{ flex: 1 }}>
        <Txt font="bodyBold" size={15} color={colors.ink}>
          {label}
        </Txt>
        {note ? (
          <Txt size={13} lineHeight={19} color={colors.inkSoft}>
            {note}
          </Txt>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        testID={testID}
        accessibilityLabel={label}
        trackColor={{ true: colors.button, false: colors.line }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}

export function Chips({ options, selected, onChange, label }: { options: string[]; selected: string[]; onChange: (v: string[]) => void; label: (o: string) => string }) {
  return (
    <View style={formStyles.chips}>
      {options.map((o) => {
        const on = selected.includes(o);
        return (
          <Touch
            key={o}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(on ? selected.filter((x) => x !== o) : [...selected, o])}
            hitSlop={{ top: 4, bottom: 4 }}
            style={[formStyles.chip, on && formStyles.chipOn]}
          >
            <Txt font="bodyMedium" size={14} color={on ? '#FFFFFF' : colors.ink}>
              {label(o)}
            </Txt>
          </Touch>
        );
      })}
    </View>
  );
}

export function SmallButton({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  return (
    <Touch accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={formStyles.smallBtn} testID={testID}>
      <Txt font="bodyBold" size={13} color={colors.ink}>
        {label}
      </Txt>
    </Touch>
  );
}

/** The website's AmenityPicker: tick the presets, or add your own. */
export function AmenityPicker({ presets, selected, onChange }: { presets: string[]; selected: string[]; onChange: (v: string[]) => void }) {
  const { t } = useI18n();
  const [custom, setCustom] = useState('');
  const options = [...presets, ...selected.filter((a) => !presets.includes(a))];
  const add = () => {
    const v = custom.trim();
    if (v && !selected.includes(v)) onChange([...selected, v]);
    setCustom('');
  };
  return (
    <View testID="profile-amenities">
      <Chips options={options} selected={selected} onChange={onChange} label={(o) => o} />
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        <View style={{ flex: 1 }}>
          <Field label={t('hpAmenityCustom')} value={custom} onChange={setCustom} placeholder={t('hpAmenityCustomPh')} testID="profile-amenity-custom" />
        </View>
        <Touch accessibilityRole="button" accessibilityLabel={t('hpAmenityAdd')} onPress={add} style={formStyles.addAmenity} testID="profile-amenity-add">
          <Txt font="bodyBold" size={13} color={colors.cream}>{t('hpAmenityAdd')}</Txt>
        </Touch>
      </View>
    </View>
  );
}

/**
 * Recommended drivers, as the website's picker: search by name or area, up to 12 matches as cards,
 * up to 10 picked, and how many are picked.
 */
export function DriverChips({ drivers, selected, onChange }: { drivers: ListingDTO[]; selected: string[]; onChange: (ids: string[]) => void }) {
  const { t } = useI18n();
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const shown = drivers.filter((d) => !needle || `${d.title ?? ''} ${d.location ?? ''}`.toLowerCase().includes(needle)).slice(0, 12);
  const toggle = (id: string) =>
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : selected.length < 10 ? [...selected, id] : selected);
  return (
    <View testID="recommended-drivers">
      <Label text={t('hpRecommended')} />
      <View style={formStyles.search}>
        <MagnifyingGlass size={16} color={colors.inkSoft} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={t('hpFindDriver')}
          placeholderTextColor={colors.textFaint}
          accessibilityLabel={t('hpFindDriver')}
          style={formStyles.searchInput}
          testID="recommended-drivers-search"
        />
      </View>
      <View style={{ gap: 8, marginTop: 10 }}>
        {shown.map((d) => {
          const on = selected.includes(d.id);
          return (
            <Touch
              key={d.id}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => toggle(d.id)}
              style={[formStyles.driverCard, on && formStyles.driverCardOn]}
              testID={`recommended-driver-${d.id}`}
            >
              <Txt font="bodyBold" size={13.5} color={colors.ink} numberOfLines={1}>{d.title}</Txt>
              {d.location ? <Txt size={12.5} color={colors.inkSoft} numberOfLines={1}>{d.location}</Txt> : null}
            </Touch>
          );
        })}
      </View>
      <Txt size={12} color={colors.inkSoft} style={{ marginTop: 8 }} testID="recommended-drivers-count">
        {t(selected.length === 1 ? 'hpDriversSelectedOne' : 'hpDriversSelectedOther', { count: selected.length })}
      </Txt>
    </View>
  );
}

/** Rows of a name, a price and a unit: routes, rooms, food, menu, goods, a guide's services. */
export function RowsEditor({
  rows,
  onChange,
  units,
  placeholder,
  addLabel,
  testID,
  max,
  fullNote,
}: {
  rows: Row[];
  onChange: (r: Row[]) => void;
  units: string[];
  placeholder: string;
  addLabel: string;
  testID?: string;
  /** Most rows allowed (a shop's goods stop at ten); the add button gives way to `fullNote`. */
  max?: number;
  fullNote?: string;
}) {
  const { t } = useI18n();
  const full = max !== undefined && rows.length >= max;
  const [busyRow, setBusyRow] = useState<number | null>(null);
  const set = (i: number, patch: Partial<Row>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const addRowPhoto = async (i: number) => {
    setBusyRow(i);
    try {
      const file = await pickImage({ aspect: [4, 3] });
      set(i, { photo: await uploadListingImage(file.dataUrl, file.filename) });
    } catch {
      // Cancelled or failed: the row keeps its old photo.
    } finally {
      setBusyRow(null);
    }
  };
  return (
    <View style={{ gap: 10 }} testID={testID}>
      {rows.map((r, i) => (
        <View key={i} style={formStyles.rowCard}>
          <View style={[formStyles.row, { gap: 8 }]}>
            <Touch accessibilityRole="button" accessibilityLabel={t('hpRowPhoto')} onPress={() => void addRowPhoto(i)} style={formStyles.rowPhoto}>
              {busyRow === i ? (
                <ActivityIndicator size="small" color={colors.pine} />
              ) : r.photo ? (
                <Image source={{ uri: fixMediaUrl(r.photo) }} style={StyleSheet.absoluteFill} />
              ) : (
                <Camera size={16} color={colors.inkSoft} />
              )}
            </Touch>
            <TextInput value={r.name} onChangeText={(v) => set(i, { name: v })} placeholder={placeholder} placeholderTextColor={colors.textFaint} style={[formStyles.input, { flex: 1, marginTop: 0 }]} accessibilityLabel={placeholder} />
          </View>
          <View style={[formStyles.row, { gap: 8, marginTop: 8 }]}>
            <TextInput
              value={r.price}
              onChangeText={(v) => set(i, { price: v.replace(/[^0-9]/g, '') })}
              placeholder="₹"
              placeholderTextColor={colors.textFaint}
              keyboardType="number-pad"
              style={[formStyles.input, { flex: 1, marginTop: 0 }]}
              accessibilityLabel={t('hpPrice')}
            />
            <Touch
              accessibilityRole="button"
              onPress={() => set(i, { unit: units[(units.indexOf(r.unit) + 1) % units.length] })}
              accessibilityLabel={t(unitKey(r.unit))}
              accessibilityHint={t('hpUnitHint')}
              style={formStyles.unitBtn}
            >
              <Txt font="bodyBold" size={13} color={colors.ink}>
                {t(unitKey(r.unit))}
              </Txt>
            </Touch>
            <Touch accessibilityRole="button" accessibilityLabel={t('hpRemove')} onPress={() => onChange(rows.filter((_, j) => j !== i))} style={formStyles.iconBtn}>
              <Trash size={18} color={colors.inkSoft} />
            </Touch>
          </View>
        </View>
      ))}
      {full ? (
        <Txt size={12} lineHeight={17} color={colors.inkSoft}>
          {fullNote}
        </Txt>
      ) : (
        <Touch accessibilityRole="button" onPress={() => onChange([...rows, { name: '', price: '', unit: units[0] }])} style={[formStyles.smallBtn, formStyles.row, { alignSelf: 'flex-start', gap: 6 }]}>
          <Plus size={16} color={colors.ink} />
          <Txt font="bodyBold" size={13} color={colors.ink}>
            {addLabel}
          </Txt>
        </Touch>
      )}
    </View>
  );
}

/**
 * A listing's photo gallery: add, remove, and for a homestay say what each photo shows (front,
 * outside, room, other), which the stay page groups them by.
 */
export function PhotoGallery({
  images,
  onChange,
  kinds,
  onKinds,
  goal,
  onError,
}: {
  images: string[];
  onChange: (next: string[]) => void;
  /** Only for a homestay. */
  kinds?: Record<string, PhotoKind>;
  onKinds?: (next: Record<string, PhotoKind>) => void;
  /** How many the server asks for before approval (0: none). */
  goal: number;
  onError?: (message: string) => void;
}) {
  const { t } = useI18n();
  const [uploading, setUploading] = useState(false);
  const [labelling, setLabelling] = useState<string | null>(null);
  const labelled = !!kinds && !!onKinds;

  const add = async () => {
    setUploading(true);
    try {
      const file = await pickImage({});
      const url = await uploadListingImage(file.dataUrl, file.filename);
      onChange([...images, url]);
    } catch (err) {
      if (!(err instanceof PickCancelled)) onError?.((err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <View style={{ gap: 10 }} testID="listing-gallery">
      <Label text={`${t('hpPhotos')}${goal ? ` (${images.length}/${goal})` : ''}`} />
      <View style={formStyles.gallery}>
        {images.map((uri, i) => (
          <View key={uri + i}>
            <Photo uri={fixMediaUrl(uri)} label={`${i + 1}`} height={84} width={84} radius={radius.input} />
            <Touch
              accessibilityRole="button"
              accessibilityLabel={t('hpRemovePhoto')}
              onPress={() => onChange(images.filter((_, j) => j !== i))}
              style={formStyles.removePhoto}
              // The badge stays small so it doesn't hide the photo; the tap area is 44.
              hitSlop={10}
            >
              <Trash size={14} color="#FFFFFF" />
            </Touch>
            {labelled ? (
              <Touch
                accessibilityRole="button"
                accessibilityLabel={`${t('photoKindLabel')}: ${kinds![uri] ? t(KIND_LABEL[kinds![uri]]) : t('photoKindNone')}`}
                onPress={() => setLabelling(uri)}
                style={formStyles.kindPill}
                // The pill stays small on the photo; the tap area is 44 tall, upwards, clear
                // of the Remove button in the top corner.
                hitSlop={{ top: 21, bottom: 4, left: 4, right: 4 }}
                testID={`photo-kind-${i}`}
              >
                <Txt font="bodyBold" size={10} color="#FFFFFF" numberOfLines={1}>
                  {kinds![uri] ? t(KIND_LABEL[kinds![uri]]) : t('photoKindPick')} ▾
                </Txt>
              </Touch>
            ) : null}
          </View>
        ))}
        <Touch accessibilityRole="button" accessibilityLabel={t('hpAddPhotos')} onPress={() => void add()} style={formStyles.addPhoto} testID="listing-gallery-add">
          {uploading ? <ActivityIndicator color={colors.pine} /> : <Plus size={22} color={colors.inkSoft} />}
        </Touch>
      </View>
      {labelled ? <Txt size={12} lineHeight={17} color={colors.inkSoft}>{t('photoKindHint')}</Txt> : null}

      {/* "What this photo shows": the website's label menu on each gallery photo. */}
      {labelled ? (
        <Sheet visible={labelling !== null} onClose={() => setLabelling(null)} title={t('photoKindLabel')}>
          <View style={{ gap: 8 }}>
            {([...PHOTO_KINDS, null] as const).map((kind) => {
              const on = labelling !== null && (kinds![labelling] ?? null) === kind;
              return (
                <Touch
                  key={kind ?? 'none'}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => {
                    const url = labelling;
                    if (url !== null) {
                      const next = { ...kinds! };
                      if (kind) next[url] = kind;
                      else delete next[url];
                      onKinds!(next);
                    }
                    setLabelling(null);
                  }}
                  style={[formStyles.kindOption, on && formStyles.kindOptionOn]}
                  testID={`photo-kind-option-${kind ?? 'none'}`}
                >
                  <Txt font="bodyBold" size={14} color={on ? colors.button : colors.ink}>
                    {kind ? t(KIND_LABEL[kind]) : t('photoKindNone')}
                  </Txt>
                </Touch>
              );
            })}
          </View>
        </Sheet>
      ) : null}
    </View>
  );
}

export const formStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  card: { padding: 16, borderRadius: 22, borderWidth: 1 },
  divider: { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: '#E9E5DD' },
  input: {
    marginTop: 6,
    minHeight: 56,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#B8B8B8',
    backgroundColor: colors.surface,
    color: colors.ink,
    fontFamily: 'NotoSans_400Regular',
    fontSize: 16,
  },
  search: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6, paddingHorizontal: 18, minHeight: 56, borderRadius: 999, borderWidth: 1, borderColor: '#B8B8B8', backgroundColor: colors.surface },
  searchInput: { flex: 1, color: colors.ink, fontFamily: 'NotoSans_400Regular', fontSize: 16, paddingVertical: 10 },
  driverCard: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  driverCardOn: { borderColor: colors.button, backgroundColor: 'rgba(133,111,64,0.08)' },
  rowPhoto: { width: 44, height: 44, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  kindPill: { position: 'absolute', left: 4, bottom: 4, maxWidth: 76, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 999, backgroundColor: 'rgba(11,10,8,0.7)' },
  kindOption: { paddingHorizontal: 16, paddingVertical: 13, borderRadius: radius.input, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  kindOptionOn: { borderColor: colors.button, backgroundColor: 'rgba(133,111,64,0.12)' },
  addAmenity: { alignSelf: 'flex-end', height: 56, paddingHorizontal: 20, borderRadius: 999, backgroundColor: colors.button, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 16, paddingVertical: 8, minHeight: 40, borderRadius: radius.pill, borderWidth: 1, borderColor: '#B8B8B8', backgroundColor: colors.surface, maxWidth: '100%', justifyContent: 'center' },
  chipOn: { borderColor: colors.button, backgroundColor: colors.button },
  smallBtn: { paddingHorizontal: 18, minHeight: touch, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: '#B8B8B8', backgroundColor: colors.surface },
  gallery: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  removePhoto: { position: 'absolute', top: 4, right: 4, width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(11,10,8,0.7)', alignItems: 'center', justifyContent: 'center' },
  addPhoto: { width: 84, height: 84, borderRadius: radius.input, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  rowCard: { padding: 10, borderRadius: 18, borderWidth: 1, borderColor: '#E9E5DD', backgroundColor: 'rgba(255,255,255,0.62)' },
  unitBtn: { minHeight: 56, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 999, borderWidth: 1, borderColor: '#B8B8B8', backgroundColor: colors.mist },
  iconBtn: { width: 44, height: 56, alignItems: 'center', justifyContent: 'center' },
});
