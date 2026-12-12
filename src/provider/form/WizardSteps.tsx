import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Switch, TextInput, View } from 'react-native';

import { AgText, Box, Button, Chip, FieldError, Icon, IconButton, Press, Seg, SelectField, TextField, useAg } from '@/ag';
import { useI18n, type StringKey } from '@/i18n';
import {
  addOwnOffer,
  capPrice,
  MAX_GOODS,
  MAX_OWN_OFFER_LEN,
  MAX_OWN_OFFERS,
  MAX_PHOTOS,
  MAX_ROOM_PHOTOS,
  newRoom,
  offersFor,
  QUICK_DISHES,
  ROOM_BATHS,
  ROOM_BEDS,
  ROOM_FOODS,
  roomFit,
  roomsCapacity,
  roomSpecs,
  SHOP_UNITS,
  withCover,
  withMorePhoto,
  withoutCover,
  withoutMorePhoto,
  type ListedRoom,
  type WizDish,
  type WizRoom,
} from '@/lib/setupForm';

import { WizChip } from './Wizard';

/*
 * The answers of the host sign-up wizard's longer steps, as the website's HostWizard
 * (frontend/src/components/provider/onboard/wizard/HostWizard.tsx): a homestay's rooms, a cafe's
 * menu or a shop's goods, what you give with "Add your own", the photos, and their parts of the
 * review card. app/provider/setup.tsx puts each inside its WizardFrame.
 */

/** Picks one photo and gives the URL it is kept as (uploaded when signed in, else a data: URI). */
export type PhotoPicker = () => Promise<string>;

/* ── words for the fixed lists ───────────────────────────────────────────── */

const OFFER_KEY: Record<string, StringKey> = {
  stays_0: 'wzFoStays0', stays_1: 'wzFoStays1', stays_2: 'wzFoStays2', stays_3: 'wzFoStays3', stays_4: 'wzFoStays4',
  car_hatch: 'wzCarHatch', car_sedan: 'wzCarSedan', car_suv: 'wzCarSuv', car_muv: 'wzCarMuv', car_jeep: 'wzCarJeep', car_traveller: 'wzCarTraveller',
  guides_0: 'wzFoGuides0', guides_1: 'wzFoGuides1', guides_2: 'wzFoGuides2', guides_3: 'wzFoGuides3',
  food_0: 'wzFoFood0', food_1: 'wzFoFood1', food_2: 'wzFoFood2',
  cafe_0: 'wzFoCafe0', cafe_1: 'wzFoCafe1', cafe_2: 'wzFoCafe2',
  shop_0: 'wzFoShop0', shop_1: 'wzFoShop1', shop_2: 'wzFoShop2', shop_3: 'wzFoShop3',
};
/** A ready-made offer chip's words. */
export const offerKey = (k: string): StringKey => OFFER_KEY[k] ?? ('wzOffers' as StringKey);

const SPEC_KEY: Record<string, StringKey> = {
  bed_double: 'wzBedDouble', bed_twin: 'wzBedTwin', bed_single: 'wzBedSingle', bed_family: 'wzBedFamily',
  bath_attached: 'wzBathAttached', bath_shared: 'wzBathShared',
  food_none: 'wzFoodNone', food_breakfast: 'wzFoodBreakfast', food_all: 'wzFoodAll',
};
const specKey = (kind: string, value: string): StringKey => SPEC_KEY[`${kind}_${value}`];

export const UNIT_KEY: Record<string, StringKey> = {
  item: 'wzUnitItem', piece: 'wzUnitPiece', kg: 'wzUnitKg', gram: 'wzUnitGram', litre: 'wzUnitLitre',
  pack: 'wzUnitPack', dozen: 'wzUnitDozen', plate: 'wzUnitPlate',
};

/** ₹ in Indian grouping, as every price on the review card. */
export const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/** "+1 on extra mattress" / "+2 on extra mattresses". */
function useMattress() {
  const { t } = useI18n();
  return (n: number) => t(n === 1 ? 'wzExtraMattress1' : 'wzExtraMattress2', { count: n });
}

/* ── a labelled row of chips ─────────────────────────────────────────────── */

/** A labelled row of chips; tapping the chosen one again clears it when the answer is optional. */
function Pick<V extends string | number>({ label, value, opts, onPick, clearable, testID }: {
  label: string; value: V | undefined; opts: [V, string][]; onPick: (v: V | undefined) => void; clearable?: boolean; testID: string;
}) {
  return (
    <View style={{ gap: 8 }} accessibilityLabel={label}>
      <AgText variant="label">{label}</AgText>
      <View style={styles.chips}>
        {opts.map(([v, l]) => (
          <Chip key={String(v)} label={l} on={value === v} onPress={() => onPick(clearable && value === v ? undefined : v)} testID={`${testID}-${v}`} />
        ))}
      </View>
    </View>
  );
}

/** The − count + stepper (.ag-onboard-stepper with a count). */
function Stepper({ value, min, max, onChange, testID }: { value: number; min: number; max: number; onChange: (n: number) => void; testID: string }) {
  const { t } = useI18n();
  const { c } = useAg();
  return (
    <View style={styles.stepper}>
      <Press accessibilityRole="button" accessibilityLabel={t('wzMinus')} disabled={value <= min} onPress={() => onChange(value - 1)}
        style={[styles.round, { backgroundColor: c.rTint }, value <= min && { opacity: 0.45 }]}>
        <AgText variant="section" color={c.r}>−</AgText>
      </Press>
      <AgText variant="section" accessibilityLiveRegion="polite" testID={testID} style={{ minWidth: 28, textAlign: 'center' }}>{value}</AgText>
      <Press accessibilityRole="button" accessibilityLabel={t('wzPlus')} disabled={value >= max} onPress={() => onChange(value + 1)}
        style={[styles.round, { backgroundColor: c.rTint }, value >= max && { opacity: 0.45 }]}>
        <AgText variant="section" color={c.r}>+</AgText>
      </Press>
    </View>
  );
}

/* ── a homestay's rooms ──────────────────────────────────────────────────── */

/**
 * A homestay is priced by its rooms only: each room one price a night for the whole room or per
 * person, what it sleeps, its own photos, and (folded, optional) an extra mattress and what it has.
 *
 * The listing editor uses it too (the website's PricedEditor with `sleeps`), with `saved`: any
 * room can be removed, each has its Taking bookings switch (off = let outside the app, shown as
 * full), and `onUploading` holds Save while a room photo is on its way.
 */
export function RoomsEditor({ rooms, onChange, pickPhoto, saved, onUploading }: {
  rooms: WizRoom[];
  onChange: (next: (prev: WizRoom[]) => WizRoom[]) => void;
  pickPhoto: PhotoPicker;
  saved?: boolean;
  onUploading?: (uploading: boolean) => void;
}) {
  const { t } = useI18n();
  // Rooms uploading photos right now: no room can be removed meanwhile, or a photo would land on the next one.
  const [uploading, setUploading] = useState(0);
  const tell = useRef(onUploading);
  tell.current = onUploading;
  useEffect(() => {
    tell.current?.(uploading > 0);
  }, [uploading]);
  // Leaving mid-upload must not leave Save held for good.
  useEffect(() => () => tell.current?.(false), []);
  const setRoom = (k: number, patch: Partial<WizRoom>) => onChange((prev) => prev.map((r, j) => (j === k ? { ...r, ...patch } : r)));
  return (
    <>
      {rooms.map((r, k) => (
        <RoomCard
          key={k}
          k={k}
          room={r}
          removable={saved || rooms.length > 1}
          saved={saved}
          busy={uploading > 0}
          onRemove={() => onChange((prev) => prev.filter((_, j) => j !== k))}
          onSet={(patch) => setRoom(k, patch)}
          onAddPhoto={(url) =>
            onChange((prev) => prev.map((x, j) => (j === k ? { ...x, photos: [...new Set([...(x.photos || []), url])].slice(0, MAX_ROOM_PHOTOS) } : x)))
          }
          onBusy={(b) => setUploading((n) => n + (b ? 1 : -1))}
          pickPhoto={pickPhoto}
        />
      ))}
      <Button icon="plus" label={t('wzAddRoom')} onPress={() => onChange((prev) => [...prev, newRoom()])} style={{ alignSelf: 'flex-start' }} testID="wz-add-room" />
    </>
  );
}

function RoomCard({ k, room: r, removable, saved, busy, onRemove, onSet, onAddPhoto, onBusy, pickPhoto }: {
  k: number; room: WizRoom; removable: boolean; saved?: boolean; busy: boolean; onRemove: () => void; onSet: (patch: Partial<WizRoom>) => void;
  onAddPhoto: (url: string) => void; onBusy: (b: boolean) => void; pickPhoto: PhotoPicker;
}) {
  const { t } = useI18n();
  const { c } = useAg();
  const mattress = useMattress();
  const [open, setOpen] = useState(false);
  // A saved room that never said what it sleeps shows "not set" until the host picks a number.
  const occ = Math.floor(Number(r.occ)) || 0;
  const extra = r.extra || 0;
  // What the optional part already says, shown on its closed line ("+1 on extra mattress · Double bed").
  const more = [extra ? mattress(extra) : '', ...roomSpecs(r).map((s) => t(specKey(s.kind, s.value)))].filter(Boolean);
  return (
    <Box style={{ gap: 14 }} testID={`wz-room-${k}`}>
      <View style={styles.rowBetween}>
        <AgText variant="lead">{t('wzRoomN', { n: k + 1 })}</AgText>
        {removable ? <IconButton label={t('wzRemove')} icon="close" small disabled={busy} onPress={onRemove} /> : null}
      </View>
      {/* A room's own photos (up to 4): travellers tap a room to see them. */}
      <RoomPhotos
        photos={r.photos || []}
        pickPhoto={pickPhoto}
        onAdd={onAddPhoto}
        onRemove={(i) => onSet({ photos: (r.photos || []).filter((_, j) => j !== i) })}
        onBusy={onBusy}
        testID={`wz-room-photos-${k}`}
      />
      <TextField label={t('wzRoomName')} value={r.name} placeholder={t('wzRStd')} maxLength={60} onChangeText={(name) => onSet({ name })} testID={`wz-room-name-${k}`} />
      {/* How the room is priced: the whole room a night, or each guest a night. */}
      <Seg
        label={t('wzRoomPriced')}
        value={r.perPerson ? 'person' : 'whole'}
        onChange={(v) => onSet({ perPerson: v === 'person' })}
        options={[
          { value: 'whole', label: t('wzRoomWhole'), testID: `wz-room-whole-${k}` },
          { value: 'person', label: t('wzRoomPerPerson'), testID: `wz-room-person-${k}` },
        ]}
      />
      {/* The two answers every room needs, side by side. */}
      <View style={styles.pair}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <TextField
            label={r.perPerson ? t('wzRoomPricePP') : t('wzRoomPrice')}
            value={r.price}
            keyboardType="number-pad"
            onChangeText={(v) => onSet({ price: capPrice(v) })}
            testID={`wz-room-price-${k}`}
          />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 6 }} accessibilityLabel={t('wzSleeps')}>
          <AgText variant="label">{t('wzSleeps')}</AgText>
          <Stepper value={occ} min={1} max={20} onChange={(n) => onSet({ occ: String(n) })} testID={`wz-room-occ-${k}`} />
          {occ ? null : <AgText variant="small" color={c.fail}>{t('hxSleepsUnset')}</AgText>}
        </View>
      </View>
      {/* Everything else is optional and starts closed; its line says what is set. */}
      <View testID={`wz-room-more-${k}`}>
        <Press accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((o) => !o)} style={styles.moreHead}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <AgText variant="buttonSmall" color={c.r}>
              {t('wzRoomMore')} <AgText variant="small">{t('wzOptional')}</AgText>
            </AgText>
            {more.length ? <AgText variant="small">{more.join(' · ')}</AgText> : null}
          </View>
          <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
            <Icon name="down" size={16} color={c.r} />
          </View>
        </Press>
        {open ? (
          <View style={{ gap: 16, paddingTop: 8 }}>
            <Pick
              label={t('wzExtraLabel')}
              value={extra}
              testID={`wz-room-extra-${k}`}
              opts={[[0, t('wzExtraNone')], [1, '+1'], [2, '+2']]}
              onPick={(v) => onSet({ extra: v || 0 })}
            />
            {extra > 0 ? (
              <TextField
                label={t('wzExtraPrice')}
                value={r.extraPrice || ''}
                keyboardType="number-pad"
                onChangeText={(v) => onSet({ extraPrice: capPrice(v) })}
                hint={t('wzExtraPriceNote')}
                testID={`wz-room-extra-price-${k}`}
              />
            ) : null}
            <Pick label={t('wzBedLabel')} value={r.bed} clearable testID={`wz-room-bed-${k}`}
              opts={ROOM_BEDS.map((o) => [o, t(specKey('bed', o))])} onPick={(v) => onSet({ bed: v })} />
            <Pick label={t('wzBathLabel')} value={r.bath} clearable testID={`wz-room-bath-${k}`}
              opts={ROOM_BATHS.map((o) => [o, t(specKey('bath', o))])} onPick={(v) => onSet({ bath: v })} />
            <Pick label={t('wzFoodLabel')} value={r.food} clearable testID={`wz-room-food-${k}`}
              opts={ROOM_FOODS.map((o) => [o, t(specKey('food', o))])} onPick={(v) => onSet({ food: v })} />
          </View>
        ) : null}
      </View>
      {/* A saved room let outside the app: switched off, it shows as full and cannot be booked. */}
      {saved ? (
        <View style={styles.rowBetween}>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <AgText variant="lead">{t('hpAvailableOn')}</AgText>
            <AgText variant="small">{r.available === false ? t('hxRoomFullNote') : t('hxRoomOpenNote')}</AgText>
          </View>
          <Switch
            value={r.available !== false}
            onValueChange={(on) => onSet({ available: on ? undefined : false })}
            accessibilityLabel={t('hpAvailableOn')}
            trackColor={{ false: c.controlOff, true: c.r }}
            thumbColor={c.surface}
            testID={`wz-room-open-${k}`}
          />
        </View>
      ) : null}
    </Box>
  );
}

/** A room's photos (up to 4, the first is the cover) as a row of tiles with an add tile at the end. */
function RoomPhotos({ photos, pickPhoto, onAdd, onRemove, onBusy, testID }: {
  photos: string[]; pickPhoto: PhotoPicker; onAdd: (url: string) => void; onRemove: (i: number) => void; onBusy: (b: boolean) => void; testID: string;
}) {
  const { t } = useI18n();
  const { c } = useAg();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const add = async () => {
    if (busy) return;
    setBusy(true);
    onBusy(true);
    setErr('');
    try {
      onAdd(await pickPhoto());
    } catch (e) {
      const msg = (e as Error)?.message;
      if (msg) setErr(msg);
    } finally {
      setBusy(false);
      onBusy(false);
    }
  };
  return (
    <View style={{ gap: 8 }} testID={testID}>
      <AgText variant="label">
        {t('wzRoomPhotos')} <AgText variant="small">{photos.length}/{MAX_ROOM_PHOTOS}</AgText>
      </AgText>
      <View style={styles.roomRow}>
        {photos.map((src, i) => (
          <View key={`${i}-${src.slice(-24)}`} style={[styles.roomPhoto, { backgroundColor: c.rTint }]}>
            <Image source={{ uri: src }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            {i === 0 ? (
              <View style={styles.roomCover}>
                <AgText variant="tag" color="#FFFFFF" style={{ fontSize: 10, lineHeight: 12 }}>{t('wzRoomPhotoCover')}</AgText>
              </View>
            ) : null}
            <Press accessibilityRole="button" accessibilityLabel={t('wzRoomPhotoRemove', { n: i + 1 })} onPress={() => onRemove(i)} hitSlop={10}
              style={styles.roomX} testID={`${testID}-remove-${i}`}>
              <Icon name="close" size={12} color="#FFFFFF" />
            </Press>
          </View>
        ))}
        {/* Every slot shows: the photos added, then empty dashed ones up to 4, all in one row. */}
        {Array.from({ length: Math.max(0, MAX_ROOM_PHOTOS - photos.length) }, (_, j) => (
          <Press key={`empty-${j}`} accessibilityRole="button" accessibilityLabel={t('addPhoto')} disabled={busy} onPress={() => void add()}
            style={[styles.roomPhoto, styles.dashed, { borderColor: c.outline }]} testID={j === 0 ? `${testID}-input` : undefined}>
            {busy && j === 0 ? <ActivityIndicator color={c.r} /> : <Icon name="plus" size={20} color={j === 0 ? c.r : c.inkMuted} />}
          </Press>
        ))}
      </View>
      {err ? <FieldError>{err}</FieldError> : <AgText variant="hint">{t('wzRoomPhotosHint')}</AgText>}
    </View>
  );
}

/* ── a cafe's menu or a shop's goods ─────────────────────────────────────── */

/**
 * A café lists dishes (quick-add momos, thukpa...). A shop can be anything, so it gets no food
 * suggestions: the host writes their own items, each with a unit, up to the ten a shop can list.
 */
export function MenuEditor({ shop, menu, onChange, pickPhoto, onError }: {
  shop: boolean; menu: WizDish[]; onChange: (next: (prev: WizDish[]) => WizDish[]) => void; pickPhoto: PhotoPicker; onError: (msg: string) => void;
}) {
  const { t } = useI18n();
  const { c } = useAg();
  const [upAt, setUpAt] = useState<number | null>(null);
  const full = shop && menu.length >= MAX_GOODS;
  const quick = shop ? [] : QUICK_DISHES.filter((q) => !menu.some((m) => m.name === q.name));
  const setDish = (k: number, patch: Partial<WizDish>) => onChange((prev) => prev.map((m, j) => (j === k ? { ...m, ...patch } : m)));
  // One photo at a time, and it lands on the menu as it is when the upload finishes.
  const photo = async (k: number) => {
    if (upAt !== null) return;
    setUpAt(k);
    try {
      const url = await pickPhoto();
      setDish(k, { photo: url });
    } catch (e) {
      const msg = (e as Error)?.message;
      if (msg) onError(msg);
    } finally {
      setUpAt(null);
    }
  };
  return (
    <>
      {quick.length ? (
        <>
          <AgText variant="eyebrow">{t('wzMnQuick')}</AgText>
          <View style={styles.chips}>
            {/* Each with its usual price, filled in on tap (the host can change it below). */}
            {quick.map((q) => (
              <WizChip key={q.name} icon="plus" label={`${q.name} · ₹${q.price}`} onPress={() => onChange((prev) => [...prev, { name: q.name, price: String(q.price) }])} />
            ))}
          </View>
        </>
      ) : null}
      <Box style={{ gap: 12 }}>
        {menu.length === 0 ? <AgText variant="small">{shop ? t('wzShNeed') : t('wzMnNeed')}</AgText> : null}
        {menu.length > 0 ? <AgText variant="small">{t('wzMnPhotos')}</AgText> : null}
        {menu.map((m, k) => (
          <View key={k} style={styles.mnRow}>
            <Press accessibilityRole="button" accessibilityLabel={t('wzPhoto')} disabled={upAt !== null} onPress={() => void photo(k)}
              style={[styles.mnPhoto, m.photo ? null : [styles.dashed, { borderColor: c.outline }], { backgroundColor: c.surface }]}
              testID={`wz-dish-photo-${k}`}>
              {m.photo ? <Image source={{ uri: m.photo }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
              {upAt === k ? <ActivityIndicator color={c.r} /> : !m.photo ? <Icon name="plus" size={20} color={c.r} /> : null}
            </Press>
            <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
              {/* One line: the name, and its price on the right. */}
              <View style={styles.mnLine}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <TextField value={m.name} style={styles.mnText} maxLength={40} placeholder={shop ? t('wzShItem') : t('wzMnDish')} accessibilityLabel={shop ? t('wzShItem') : t('wzMnDish')}
                onChangeText={(name) => setDish(k, { name })} testID={`wz-dish-name-${k}`} />
                </View>
                <View style={styles.mnPrice}>
                  <TextField value={m.price} style={styles.mnText} keyboardType="number-pad" placeholder="₹" accessibilityLabel={t('wzMnPrice')}
                onChangeText={(v) => setDish(k, { price: capPrice(v) })} testID={`wz-dish-price-${k}`} />
                </View>
              </View>
              {shop ? (
                <SelectField
                  value={(m.unit || 'item') as (typeof SHOP_UNITS)[number]}
                  placeholder={t('wzShUnit')}
                  options={SHOP_UNITS.map((u) => ({ value: u, label: t(UNIT_KEY[u]) }))}
                  onChange={(u) => setDish(k, { unit: u || 'item' })}
                  testID={`wz-dish-unit-${k}`}
                />
              ) : null}
            </View>
            <IconButton label={t('wzRemove')} icon="close" small onPress={() => onChange((prev) => prev.filter((_, j) => j !== k))} />
          </View>
        ))}
        {full ? (
          <AgText variant="small" testID="wz-goods-full">{t('wzShMax', { n: MAX_GOODS })}</AgText>
        ) : (
          <Button
            label={shop ? t('wzShAdd') : t('wzMnAdd')}
            onPress={() => onChange((prev) => [...prev, shop ? { name: '', price: '', unit: 'item' } : { name: '', price: '' }])}
            style={{ alignSelf: 'flex-start' }}
            testID="wz-add-dish"
          />
        )}
      </Box>
    </>
  );
}

/* ── what you give ───────────────────────────────────────────────────────── */

/** How far a cafe delivers, in metres, the choices on the menu step. */
export const DELIVERY_STEPS = [500, 1000, 2000, 3000, 5000, 10000];
const distanceWords = (m: number) => (m < 1000 ? `${m} m` : `${m / 1000} km`);

/** "Do you deliver?" Yes or No; with Yes, how far (500 m to 10 km). `value` 0 means no delivery. */
export function DeliveryPicker({ value, onChange }: { value: number; onChange: (m: number) => void }) {
  const { t } = useI18n();
  return (
    <Box style={{ gap: 12 }} testID="wz-delivery">
      <AgText variant="label">{t('wzDeliver')}</AgText>
      <Seg
        label={t('wzDeliver')}
        value={value ? 'yes' : 'no'}
        onChange={(v) => onChange(v === 'yes' ? 2000 : 0)}
        options={[
          { value: 'yes', label: t('wzYes'), testID: 'wz-delivery-yes' },
          { value: 'no', label: t('wzNo'), testID: 'wz-delivery-no' },
        ]}
      />
      {value ? (
        <View style={{ gap: 8 }}>
          <AgText variant="label">{t('wzDeliverFar')}</AgText>
          <View style={styles.chips}>
            {DELIVERY_STEPS.map((m) => (
              <WizChip key={m} icon={value === m ? 'check' : 'plus'} on={value === m} label={distanceWords(m)} onPress={() => onChange(m)} testID={`wz-delivery-${m}`} />
            ))}
          </View>
        </View>
      ) : null}
    </Box>
  );
}

/** A driver's car: one type from a dropdown, each with its seats (Driver + n passengers). Kept in `offers`. */
export function CarTypePicker({ offers, onChange }: { offers: string[]; onChange: (next: string[]) => void }) {
  const { t } = useI18n();
  const keys = offersFor('driver');
  const value = keys.find((k) => offers.includes(k)) ?? '';
  return (
    <SelectField
      label={t('wzCarType')}
      placeholder={t('wzCarTypePh')}
      value={value}
      options={keys.map((k) => ({ value: k, label: t(offerKey(k)) }))}
      // One car type: choosing replaces the last one.
      onChange={(v) => onChange(v ? [v] : [])}
      testID="wz-car-type"
    />
  );
}

/** The ready-made chips for this type, the host's own (tap to remove), and "Add your own". */
export function OffersPicker({ role, offers, onChange }: { role: string; offers: string[]; onChange: (next: string[]) => void }) {
  const { t } = useI18n();
  const { c } = useAg();
  const keys = offersFor(role);
  const toggle = (k: string) => onChange(offers.includes(k) ? offers.filter((x) => x !== k) : [...offers, k]);
  const own = offers.filter((o) => !keys.includes(o));
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');
  const addOwn = () => {
    onChange(addOwnOffer(offers, text, keys, (k) => t(offerKey(k))));
    setText('');
    setAdding(false);
  };
  return (
    <>
      <View style={styles.chips}>
        {keys.map((k) => (
          <WizChip key={k} icon={offers.includes(k) ? 'check' : 'plus'} on={offers.includes(k)} label={t(offerKey(k))} onPress={() => toggle(k)} testID={`wz-offer-${k}`} />
        ))}
        {own.map((o) => (
          <WizChip key={o} icon="check" on label={`${o}  ✕`} accessibilityLabel={t('wzOfferRemove', { name: o })} onPress={() => toggle(o)} testID="wz-offer-own" />
        ))}
        {!adding && own.length < MAX_OWN_OFFERS ? (
          <Press accessibilityRole="button" onPress={() => setAdding(true)} testID="wz-offer-add"
            style={[styles.addOwn, { borderColor: c.r }]}>
            <Icon name="plus" size={16} color={c.r} />
            <AgText variant="buttonSmall" color={c.inkStrong}>{t('wzOfferAdd')}</AgText>
          </Press>
        ) : null}
      </View>
      {adding ? (
        <View style={styles.addRow}>
          <View style={[styles.search, { borderColor: c.outline, backgroundColor: c.surface }]}>
            <TextInput
              autoFocus
              value={text}
              onChangeText={setText}
              maxLength={MAX_OWN_OFFER_LEN}
              placeholder={t('wzOfferPh')}
              placeholderTextColor={c.inkFaint}
              accessibilityLabel={t('wzOfferAdd')}
              returnKeyType="done"
              onSubmitEditing={addOwn}
              style={[styles.searchInput, { color: c.inkStrong }]}
              testID="wz-offer-input"
            />
          </View>
          <Button variant="primary" label={t('wzOfferSave')} disabled={!text.trim()} onPress={addOwn} testID="wz-offer-save" />
        </View>
      ) : null}
    </>
  );
}

/* ── the photos ──────────────────────────────────────────────────────────── */

/** Up to 8 photos in a grid of three, the first marked as the cover, each with a remove. */
/** What the more photos should show, for each business type. */
const MORE_HINT: Record<string, StringKey> = {
  homestay: 'wzMoreHint', driver: 'wzMoreHintDriver', guide: 'wzMoreHintGuide', cafe: 'wzMoreHintCafe', shop: 'wzMoreHintShop',
};

export function PhotosGrid({ role, photos, onChange, pickPhoto }: { role: string; photos: string[]; onChange: (next: (prev: string[]) => string[]) => void; pickPhoto: PhotoPicker }) {
  const { t } = useI18n();
  const { c } = useAg();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  // The cover and the more photos are separate slots (lib/setupForm withCover / withMorePhoto).
  const add = async (slot: 'cover' | 'more') => {
    if (busy) return;
    setBusy(true);
    setErr('');
    try {
      const url = await pickPhoto();
      onChange((prev) => (slot === 'cover' ? withCover(prev, url) : withMorePhoto(prev, url)));
    } catch (e) {
      const msg = (e as Error)?.message;
      if (msg) setErr(msg);
    } finally {
      setBusy(false);
    }
  };
  const cover = photos[0] || '';
  const more = photos.slice(1);
  // Slots under More photos: six (two rows of three), or three for a driver or a cafe (one row: a
  // cover and three more is all they need). The ones added first, then empty dashed ones; past six,
  // one more slot shows until the 8-photo cap (not for those two).
  const short = role === 'driver' || role === 'cafe';
  const moreGoal = short ? 3 : 6;
  const emptySlots = Math.max(0, Math.min(MAX_PHOTOS - 1, moreGoal) - more.length);
  const remove = (k: number) => onChange((prev) => (k === 0 ? withoutCover(prev) : withoutMorePhoto(prev, k - 1)));
  const removeBtn = (k: number) => (
    <Press accessibilityRole="button" accessibilityLabel={t('wzRemove')} onPress={() => remove(k)} hitSlop={8}
      style={styles.x} testID={k === 0 ? 'wz-photo-remove' : `wz-photo-remove-${k}`}>
      <Icon name="close" size={16} color="#FFFFFF" />
    </Press>
  );
  return (
    <Box style={{ gap: 14 }} testID="wz-photos">
      {/* 1. The cover: one wide slot, the first photo travellers see. */}
      <View style={{ gap: 6 }}>
        <View style={styles.rowBetween}>
          <AgText variant="boxTitle">{t('wzCover')}</AgText>
          {cover ? <Icon name="check" size={16} color={c.r} /> : null}
        </View>
        <AgText variant="small">{t('wzCoverHint')}</AgText>
        {cover ? (
          <View style={[styles.coverSlot, { backgroundColor: c.creme2 }]} testID="wz-photo">
            <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            {removeBtn(0)}
          </View>
        ) : (
          <Press accessibilityRole="button" accessibilityLabel={t('wzAddCover')} onPress={() => void add('cover')} disabled={busy}
            style={[styles.coverSlot, styles.add, { borderColor: c.r, backgroundColor: c.rTint }]} testID="wz-photo-add">
            {busy ? <ActivityIndicator color={c.r} /> : <Icon name="plus" size={26} color={c.r} />}
            <AgText variant="hint" color={c.r} style={{ fontFamily: 'NotoSans_600SemiBold' }}>{busy ? t('wzUploading') : t('wzAddCover')}</AgText>
          </Press>
        )}
      </View>

      <View style={[styles.divide, { backgroundColor: c.hairline }]} />

      {/* 2. More photos: the rest, with empty slots showing how many are still wanted. */}
      <View style={{ gap: 8 }} testID="wz-photos-more">
        <View style={styles.rowBetween}>
          <AgText variant="boxTitle">{t('wzMorePhotos')}</AgText>
          <AgText variant="hint" color={more.length ? c.r : c.inkMuted} style={{ fontFamily: 'NotoSans_600SemiBold' }}>
            {t('wzMoreCount', { n: more.length, goal: moreGoal })}
          </AgText>
        </View>
        <View style={styles.grid3}>
          {more.map((src, i) => (
            <View key={`${i}-${src.slice(-24)}`} style={[styles.cell, { backgroundColor: c.creme2 }]} testID={`wz-photo-${i + 1}`}>
              <Image source={{ uri: src }} style={StyleSheet.absoluteFill} resizeMode="cover" />
              {removeBtn(i + 1)}
            </View>
          ))}
          {Array.from({ length: emptySlots }, (_, k) => (
            <Press key={`empty-${k}`} accessibilityRole="button" accessibilityLabel={t('wzAddMore')} onPress={() => void add('more')}
              disabled={busy} style={[styles.cell, styles.add, { borderColor: c.outline }]} testID={k === 0 ? 'wz-photo-add-more' : undefined}>
              {busy && k === 0 ? <ActivityIndicator color={c.r} /> : <Icon name="plus" size={20} color={c.inkMuted} />}
            </Press>
          ))}
          {/* Past the goal, one more slot until the 8-photo cap. */}
          {!emptySlots && !short && photos.length < MAX_PHOTOS ? (
            <Press accessibilityRole="button" accessibilityLabel={t('wzAddMore')} onPress={() => void add('more')} disabled={busy}
              style={[styles.cell, styles.add, { borderColor: c.outline }]} testID="wz-photo-add-more">
              {busy ? <ActivityIndicator color={c.r} /> : <Icon name="plus" size={20} color={c.inkMuted} />}
            </Press>
          ) : null}
        </View>
        <AgText variant="small">{t(MORE_HINT[role] ?? 'wzMoreHint')}</AgText>
      </View>
      <FieldError>{err}</FieldError>
    </Box>
  );
}

/* ── the review card's parts ─────────────────────────────────────────────── */

/** A ticked fact on the review card (.ag-onboard-facts li). */
export function Fact({ icon, children }: { icon?: 'check' | 'pin' | 'home' | 'person'; children: string }) {
  const { c } = useAg();
  return (
    <View style={[styles.fact, { backgroundColor: c.blush }]}>
      {icon ? <Icon name={icon} size={16} color={c.r} /> : null}
      <AgText variant="small" color={c.inkStrong}>{children}</AgText>
    </View>
  );
}

/**
 * A homestay's rooms on the review card: how many, how many guests the home sleeps, the price
 * range and average a night (whole-room prices only), then each room with what it sleeps and has.
 */
export function ReviewRooms({ rooms }: { rooms: ListedRoom[] }) {
  const { t } = useI18n();
  const { c } = useAg();
  const mattress = useMattress();
  if (!rooms.length) return null;
  const prices = rooms.filter((r) => !r.per_person).map((r) => r.price);
  const low = prices.length ? Math.min(...prices) : 0;
  const high = prices.length ? Math.max(...prices) : 0;
  const avg = prices.length ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : 0;
  const guests = roomsCapacity(rooms);
  return (
    <View style={{ gap: 8 }} testID="wz-review-rooms">
      <View style={styles.facts}>
        <Fact icon="home">{t(rooms.length === 1 ? 'wzRvRoomsN1' : 'wzRvRoomsNN', { count: rooms.length })}</Fact>
        {guests > 0 ? <Fact icon="person">{t(guests === 1 ? 'wzRvGuests1' : 'wzRvGuestsN', { count: guests })}</Fact> : null}
        {low !== high ? <View testID="wz-review-avg"><Fact>{t('wzRvAvg', { price: rupees(avg) })}</Fact></View> : null}
      </View>
      {low !== high ? <AgText variant="small">{t('wzRvRange', { low: rupees(low), high: rupees(high) })}</AgText> : null}
      {rooms.map((r, i) => {
        const fit = roomFit(r);
        const n = r.photos?.length ?? 0;
        const parts = [
          fit.occ ? t('wzSleepsN', { count: fit.occ }) : '',
          fit.extraBeds ? `${mattress(fit.extraBeds)}${fit.extraBedPrice ? ` (${rupees(fit.extraBedPrice)})` : ''}` : '',
          ...roomSpecs(r).map((s) => t(specKey(s.kind, s.value))),
          n ? t(n === 1 ? 'wzRoomPhotosN1' : 'wzRoomPhotosNN', { count: n }) : '',
        ].filter(Boolean);
        return (
          <View key={i} style={[styles.rvRow, { borderTopColor: c.hairline }]}>
            <View style={styles.rowBetween}>
              <AgText variant="lead" style={{ flex: 1 }}>{r.name}</AgText>
              <AgText variant="lead">
                {rupees(r.price)} <AgText variant="small">{r.per_person ? t('wzPersonNight') : t('wzRoomNight')}</AgText>
              </AgText>
            </View>
            {parts.length ? <AgText variant="small">{parts.join(' · ')}</AgText> : null}
          </View>
        );
      })}
    </View>
  );
}

/** A cafe's menu or a shop's goods on the review card: each named item with its price. */
export function ReviewItems({ items }: { items: { name: string; price: number; unit: string }[] }) {
  const { t } = useI18n();
  const { c } = useAg();
  return (
    <View testID="wz-review-items">
      {items.map((m, k) => (
        <View key={k} style={[styles.rvRow, { borderTopColor: c.hairline }, k === 0 && { borderTopWidth: 0 }]}>
          <View style={styles.rowBetween}>
            <AgText variant="lead" style={{ flex: 1 }}>{m.name}</AgText>
            <AgText variant="lead">
              {rupees(m.price)} <AgText variant="small">{t(UNIT_KEY[m.unit] ?? 'wzUnitItem')}</AgText>
            </AgText>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  pair: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, height: 56 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  moreHead: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  roomRow: { flexDirection: 'row', gap: 8 },
  roomPhoto: { flex: 1, aspectRatio: 1, borderRadius: 14, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  roomCover: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingVertical: 2, alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.55)' },
  roomX: { position: 'absolute', right: 4, top: 4, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.6)' },
  dashed: { borderWidth: 1, borderStyle: 'dashed' },
  mnRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  mnLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mnPrice: { width: 66 },
  // Tighter than a full-width field, so a dish name has room beside its price.
  mnText: { paddingHorizontal: 12 },
  mnPhoto: { width: 56, height: 56, borderRadius: 14, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  addOwn: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderStyle: 'dashed' },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  search: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', height: 52, paddingHorizontal: 16, borderRadius: 26, borderWidth: 1 },
  searchInput: { flex: 1, minWidth: 0, fontFamily: 'NotoSans_400Regular', fontSize: 15, padding: 0 },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  grid3: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { width: '31.5%', aspectRatio: 1, borderRadius: 12, overflow: 'hidden' },
  add: { alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 1, borderStyle: 'dashed', padding: 6 },
  coverSlot: { width: '100%', aspectRatio: 2.4, borderRadius: 16, overflow: 'hidden' },
  divide: { height: 1 },
  x: { position: 'absolute', right: 6, top: 6, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.55)' },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 10, paddingRight: 12, paddingVertical: 4, borderRadius: 999 },
  rvRow: { gap: 2, paddingVertical: 8, borderTopWidth: 1 },
});
