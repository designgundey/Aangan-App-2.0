import { Camera } from 'phosphor-react-native/src/icons/Camera';
import { MagnifyingGlass } from 'phosphor-react-native/src/icons/MagnifyingGlass';
import { Plus } from 'phosphor-react-native/src/icons/Plus';
import { Trash } from 'phosphor-react-native/src/icons/Trash';
import React, { useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Switch, TextInput, View } from 'react-native';

import { uploadListingImage } from '@/api/endpoints';
import type { ListingDTO } from '@/api/types';
import { Photo, Sheet, Touch, Txt } from '@/components';
import { unitKey } from '@/components/listingDetail';
import { useI18n } from '@/i18n';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { PHOTO_KINDS, type PhotoKind } from '@/lib/photoGroups';
import type { Row } from '@/lib/pricedRows';
import { pickImage, PickCancelled } from '@/media/pick';
import { AgText, useAg, useAgStyles, type Ag } from '@/ag';
import { radius, touch } from '@/theme';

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

// A priced row and its way in and out live in lib/pricedRows.ts (unit-tested there).
export { rowsFrom, rowsOut, type Row } from '@/lib/pricedRows';

export const str = (v: unknown) => (typeof v === 'string' ? v : '');
export const numStr = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? String(v) : '');

/* ── Pieces ───────────────────────────────────────────────────────────────── */

/** A host form's card, as the website's (.ag-box): creme, warm line, an 18/24 heading and a small note. */
export function Card({ title, note, children, testID }: { title?: string; note?: string; children: React.ReactNode; testID?: string }) {
  const ag = useAg();
  const formStyles = useAgStyles(makeFormStyles);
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
  const formStyles = useAgStyles(makeFormStyles);
  const { c } = useAg();
  return (
    <View>
      <Label text={label} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={c.inkFaint}
        keyboardType={keyboard ?? 'default'}
        multiline={multiline}
        editable={editable}
        maxLength={maxLength}
        accessibilityLabel={label}
        testID={testID}
        style={[formStyles.input, multiline && { minHeight: 120, borderRadius: 18, paddingTop: 14, textAlignVertical: 'top' }, editable === false && { opacity: 0.7 }]}
      />
      {hint ? (
        <Txt size={12} color={c.ink7} style={{ marginTop: 4 }}>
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
  const formStyles = useAgStyles(makeFormStyles);
  const { c } = useAg();
  return (
    <View style={[formStyles.row, { gap: 12 }]}>
      <View style={{ flex: 1 }}>
        <Txt font="bodyBold" size={15} color={c.inkStrong}>
          {label}
        </Txt>
        {note ? (
          <Txt size={13} lineHeight={19} color={c.ink7}>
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
        trackColor={{ true: c.r, false: c.hairline }}
        thumbColor="#FFFFFF" // the switch knob stays white on the track, on or off
      />
    </View>
  );
}

export function Chips({ options, selected, onChange, label }: { options: string[]; selected: string[]; onChange: (v: string[]) => void; label: (o: string) => string }) {
  const formStyles = useAgStyles(makeFormStyles);
  const { c } = useAg();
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
            <Txt font="bodyMedium" size={14} color={on ? c.onR : c.inkStrong}>
              {label(o)}
            </Txt>
          </Touch>
        );
      })}
    </View>
  );
}

export function SmallButton({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  const formStyles = useAgStyles(makeFormStyles);
  const { c } = useAg();
  return (
    <Touch accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={formStyles.smallBtn} testID={testID}>
      <Txt font="bodyBold" size={13} color={c.inkStrong}>
        {label}
      </Txt>
    </Touch>
  );
}

/** The website's AmenityPicker: tick the presets, or add your own. */
export function AmenityPicker({ presets, selected, onChange }: { presets: string[]; selected: string[]; onChange: (v: string[]) => void }) {
  const { t } = useI18n();
  const formStyles = useAgStyles(makeFormStyles);
  const { c } = useAg();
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
          <Txt font="bodyBold" size={13} color={c.onR}>{t('hpAmenityAdd')}</Txt>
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
  const formStyles = useAgStyles(makeFormStyles);
  const { c } = useAg();
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const shown = drivers.filter((d) => !needle || `${d.title ?? ''} ${d.location ?? ''}`.toLowerCase().includes(needle)).slice(0, 12);
  const toggle = (id: string) =>
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : selected.length < 10 ? [...selected, id] : selected);
  return (
    <View testID="recommended-drivers">
      <Label text={t('hpRecommended')} />
      <View style={formStyles.search}>
        <MagnifyingGlass size={16} color={c.ink7} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={t('hpFindDriver')}
          placeholderTextColor={c.inkFaint}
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
              <Txt font="bodyBold" size={13.5} color={c.inkStrong} numberOfLines={1}>{d.title}</Txt>
              {d.location ? <Txt size={12.5} color={c.ink7} numberOfLines={1}>{d.location}</Txt> : null}
            </Touch>
          );
        })}
      </View>
      <Txt size={12} color={c.ink7} style={{ marginTop: 8 }} testID="recommended-drivers-count">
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
  const formStyles = useAgStyles(makeFormStyles);
  const { c } = useAg();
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
                <ActivityIndicator size="small" color={c.r} />
              ) : r.photo ? (
                <Image source={{ uri: fixMediaUrl(r.photo) }} style={StyleSheet.absoluteFill} />
              ) : (
                <Camera size={16} color={c.ink7} />
              )}
            </Touch>
            <TextInput value={r.name} onChangeText={(v) => set(i, { name: v })} placeholder={placeholder} placeholderTextColor={c.inkFaint} style={[formStyles.input, { flex: 1, marginTop: 0 }]} accessibilityLabel={placeholder} />
          </View>
          <View style={[formStyles.row, { gap: 8, marginTop: 8 }]}>
            <TextInput
              value={r.price}
              onChangeText={(v) => set(i, { price: v.replace(/[^0-9]/g, '') })}
              placeholder="₹"
              placeholderTextColor={c.inkFaint}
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
              <Txt font="bodyBold" size={13} color={c.inkStrong}>
                {t(unitKey(r.unit))}
              </Txt>
            </Touch>
            <Touch accessibilityRole="button" accessibilityLabel={t('hpRemove')} onPress={() => onChange(rows.filter((_, j) => j !== i))} style={formStyles.iconBtn}>
              <Trash size={18} color={c.ink7} />
            </Touch>
          </View>
        </View>
      ))}
      {full ? (
        <Txt size={12} lineHeight={17} color={c.ink7}>
          {fullNote}
        </Txt>
      ) : (
        <Touch accessibilityRole="button" onPress={() => onChange([...rows, { name: '', price: '', unit: units[0] }])} style={[formStyles.smallBtn, formStyles.row, { alignSelf: 'flex-start', gap: 6 }]}>
          <Plus size={16} color={c.inkStrong} />
          <Txt font="bodyBold" size={13} color={c.inkStrong}>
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
  cover,
}: {
  images: string[];
  onChange: (next: string[]) => void;
  /** The first photo is the listing's cover: it is marked, and every other one offers "Make cover". */
  cover?: boolean;
  /** Only for a homestay. */
  kinds?: Record<string, PhotoKind>;
  onKinds?: (next: Record<string, PhotoKind>) => void;
  /** How many the server asks for before approval (0: none). */
  goal: number;
  onError?: (message: string) => void;
}) {
  const { t } = useI18n();
  const formStyles = useAgStyles(makeFormStyles);
  const { c } = useAg();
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
      {cover ? <Txt size={12} lineHeight={17} color={c.ink7}>{t('h3FirstIsCover')}</Txt> : null}
      <View style={formStyles.gallery}>
        {images.map((uri, i) => (
          <View key={uri + i}>
            <View>
            <Photo uri={fixMediaUrl(uri)} label={`${i + 1}`} height={84} width={84} radius={radius.input} />
            <Touch
              accessibilityRole="button"
              accessibilityLabel={t('hpRemovePhoto')}
              onPress={() => onChange(images.filter((_, j) => j !== i))}
              style={formStyles.removePhoto}
              // The badge stays small so it doesn't hide the photo; the tap area is 44.
              hitSlop={10}
            >
              {/* White on the dark scrim over the photo. */}
              <Trash size={14} color="#FFFFFF" />
            </Touch>
            {cover && i === 0 ? (
              <View style={formStyles.coverTag} testID="listing-gallery-cover">
                {/* White on the dark scrim over the photo. */}
                <Txt font="bodyBold" size={10} color="#FFFFFF">{t('wzRoomPhotoCover')}</Txt>
              </View>
            ) : null}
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
                {/* White on the dark scrim over the photo. */}
                <Txt font="bodyBold" size={10} color="#FFFFFF" numberOfLines={1}>
                  {kinds![uri] ? t(KIND_LABEL[kinds![uri]]) : t('photoKindPick')} ▾
                </Txt>
              </Touch>
            ) : null}
            </View>
            {cover && i > 0 ? (
              <Touch
                accessibilityRole="button"
                accessibilityLabel={`${t('h3MakeCover')} ${i + 1}`}
                onPress={() => onChange([images[i], ...images.filter((_, j) => j !== i)])}
                style={formStyles.makeCover}
                testID={`listing-gallery-make-cover-${i}`}
              >
                <Txt font="bodyBold" size={12} color={c.r}>{t('h3MakeCover')}</Txt>
              </Touch>
            ) : null}
          </View>
        ))}
        <Touch accessibilityRole="button" accessibilityLabel={t('hpAddPhotos')} onPress={() => void add()} style={formStyles.addPhoto} testID="listing-gallery-add">
          {uploading ? <ActivityIndicator color={c.r} /> : <Plus size={22} color={c.ink7} />}
        </Touch>
      </View>
      {labelled ? <Txt size={12} lineHeight={17} color={c.ink7}>{t('photoKindHint')}</Txt> : null}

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
                  <Txt font="bodyBold" size={14} color={on ? c.r : c.inkStrong}>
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

export const makeFormStyles = ({ c }: Ag) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  card: { padding: 16, borderRadius: 22, borderWidth: 1 },
  divider: { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: c.warmline },
  input: {
    marginTop: 6,
    minHeight: 56,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: c.outline,
    backgroundColor: c.surface,
    color: c.inkStrong,
    fontFamily: 'NotoSans_400Regular',
    fontSize: 16,
  },
  search: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6, paddingHorizontal: 18, minHeight: 56, borderRadius: 999, borderWidth: 1, borderColor: c.outline, backgroundColor: c.surface },
  searchInput: { flex: 1, color: c.inkStrong, fontFamily: 'NotoSans_400Regular', fontSize: 16, paddingVertical: 10 },
  driverCard: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.surface },
  driverCardOn: { borderColor: c.r, backgroundColor: c.rTint },
  rowPhoto: { width: 44, height: 44, borderRadius: 12, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  // kindPill and removePhoto sit on a photo: a dark scrim, the same in both modes.
  kindPill: { position: 'absolute', left: 4, bottom: 4, maxWidth: 76, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 999, backgroundColor: 'rgba(11,10,8,0.7)' },
  kindOption: { paddingHorizontal: 16, paddingVertical: 13, borderRadius: radius.input, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.surface },
  kindOptionOn: { borderColor: c.r, backgroundColor: c.rTint },
  addAmenity: { alignSelf: 'flex-end', height: 56, paddingHorizontal: 20, borderRadius: 999, backgroundColor: c.r, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 16, paddingVertical: 8, minHeight: 40, borderRadius: radius.pill, borderWidth: 1, borderColor: c.outline, backgroundColor: c.surface, maxWidth: '100%', justifyContent: 'center' },
  chipOn: { borderColor: c.r, backgroundColor: c.r },
  smallBtn: { paddingHorizontal: 18, minHeight: touch, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: c.outline, backgroundColor: c.surface },
  gallery: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  coverTag: { position: 'absolute', top: 4, left: 4, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 999, backgroundColor: 'rgba(11,10,8,0.7)' },
  makeCover: { marginTop: 4, minHeight: touch, width: 84, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: c.outline, backgroundColor: c.surface },
  removePhoto: { position: 'absolute', top: 4, right: 4, width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(11,10,8,0.7)', alignItems: 'center', justifyContent: 'center' },
  addPhoto: { width: 84, height: 84, borderRadius: radius.input, borderWidth: 1, borderStyle: 'dashed', borderColor: c.hairline, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' },
  rowCard: { padding: 10, borderRadius: 18, borderWidth: 1, borderColor: c.warmline, backgroundColor: c.cremeHi },
  unitBtn: { minHeight: 56, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 999, borderWidth: 1, borderColor: c.outline, backgroundColor: c.soft },
  iconBtn: { width: 44, height: 56, alignItems: 'center', justifyContent: 'center' },
});
