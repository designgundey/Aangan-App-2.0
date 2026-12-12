/**
 * Listing cards and the six category tiles, as the website's frontend/src/components/home/cards.tsx
 * draws them (styles/screens/home.css ag-home-*). Home and the category lists use them.
 *   StayCard  - photo, name, place, guests and rating, price, a red button and a heart
 *               (`wide`: across both columns, photo beside the text; `selfie`: a driver's face)
 *   SpotCard  - a tall photo with the round entry sticker and the name over it
 *   GuideCard / ShopCard - the small three-across cards for guides, cafes and shops
 *   HomeTiles - the six categories, three by two
 */
import { router, usePathname } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, Platform, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { ApiError } from '@/api/client';
import type { ListingDTO } from '@/api/types';
import { useI18n, type StringKey } from '@/i18n';
import { cafeForTwo } from '@/lib/cafePrice';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { sizedForPhone } from '@/components/Photo';
import { stayPrice } from '@/lib/stayPrice';
import { button as BTN } from '@/theme';
import { useStore, useStoreActions, useStoreSelect } from '@/state/store';

import type { IconName } from './icons';
import { AgText, Icon } from './primitives';
import { Press } from './Press';
import { useAg } from './ThemeProvider';
import { showsVerified } from '@/lib/verified';

import { VerifiedBadge } from './VerifiedBadge';

type Item = Partial<ListingDTO> & { id: string; title?: string; type?: string; extras?: Record<string, any> };

/**
 * Where a card opens: a homestay's own screen (carrying the traveller's dates and guests, `query`),
 * every other listing's page.
 */
export const listingHref = (it: Item, query?: string) =>
  it.type === 'homestay' ? `/stay/${it.id}${query ? `?${query}` : ''}` : `/listing/${it.id}${query && it.type === 'driver' ? `?${query}` : ''}`;

const photoOf = (it: Item): string | undefined => {
  const ex = it.extras ?? {};
  const first = it.image || (Array.isArray(ex.images) ? ex.images.find((x: unknown) => typeof x === 'string' && x) : '');
  return first ? fixMediaUrl(first) : undefined;
};

const firstText = (v: unknown): string => (Array.isArray(v) ? v.find((x) => typeof x === 'string' && x.trim()) || '' : '');

/** The price line, as the website's priceParts: amount and unit, or what stands in for a price. */
export function priceParts(it: Item, t: (k: StringKey) => string): { amount?: string; unit?: string; lead?: string; text?: string } {
  const stay = it.type === 'homestay' ? stayPrice(it) : null;
  if (stay) {
    return { lead: stay.from ? t('agFrom') : undefined, amount: `₹${stay.price.toLocaleString('en-IN')}`, unit: t(stay.perRoom ? 'agPerRoomNight' : 'agPerHead') };
  }
  const two = cafeForTwo(it);
  if (two) return { amount: `₹${two.toLocaleString('en-IN')}`, unit: t('agForTwo') };
  const price = Number(it.price);
  if (price > 0) {
    const amount = `₹${price.toLocaleString('en-IN')}`;
    if (it.type === 'driver') return { amount, unit: t('agPerDay') };
    if (['guide', 'cafe', 'shop'].includes(String(it.type))) return { lead: t('agFrom'), amount };
    return { amount };
  }
  if (it.extras?.entry_fee) return { text: String(it.extras.entry_fee) };
  if (['spot', 'biodiversity', 'event'].includes(String(it.type))) return { text: t('agFreeEntry') };
  if (['homestay', 'driver', 'guide'].includes(String(it.type))) return { text: t('agPriceOnRequest') };
  return {};
}

function Price({ it, big }: { it: Item; big?: boolean }) {
  const { t } = useI18n();
  const { c } = useAg();
  const p = priceParts(it, t);
  const size = big ? 17 : 16;
  if (p.text) return <AgText variant="lead" style={{ fontSize: size, lineHeight: 24 }} numberOfLines={1}>{p.text}</AgText>;
  if (!p.amount) return null;
  return (
    <AgText variant="lead" style={{ fontSize: size, lineHeight: 24, letterSpacing: -0.17 }} numberOfLines={1}>
      {p.lead ? <AgText variant="hint" style={{ lineHeight: 24 }}>{p.lead} </AgText> : null}
      {p.amount}
      {p.unit ? <AgText variant="hint" color={c.inkMuted} style={{ lineHeight: 24, letterSpacing: 0.5 }}> {p.unit}</AgText> : null}
    </AgText>
  );
}

/** A photo that falls back to the card's tint when it is missing or fails. */
function Photo({ uri, style }: { uri?: string; style: StyleProp<ViewStyle> }) {
  const { c } = useAg();
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [uri]);
  return (
    <View style={[{ backgroundColor: c.blush, overflow: 'hidden' }, style]}>
      {uri && !failed ? <Image source={{ uri: sizedForPhone(uri) }} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => setFailed(true)} /> : null}
    </View>
  );
}

/* ---------- save heart ---------- */

/** The round heart on a card (the website's SaveHeart): sign-in, the pass and Business mode are asked for first. */
export function SaveHeart({ id, testID, onPhoto }: { id: string; testID?: string; onPhoto?: boolean }) {
  const { t } = useI18n();
  const { c } = useAg();
  // Only this card's own saved flag: a heart sits on every card, and reading the whole store made
  // every card on screen render again on any change anywhere (a notification, a sync).
  const saved = useStoreSelect((s) => s.savedIds.includes(id));
  const { toggleSaved } = useStoreActions();
  const here = usePathname();
  const [on, setOn] = useState(saved);
  useEffect(() => setOn(saved), [saved]);
  // Saving pops the heart: a quick swell, then a spring back to size.
  const pop = useRef(new Animated.Value(1)).current;
  const press = () => {
    setOn(!on);
    if (!on) {
      pop.setValue(0.7);
      Animated.spring(pop, { toValue: 1, useNativeDriver: Platform.OS !== 'web', speed: 18, bounciness: 16 }).start();
    }
    toggleSaved(id).catch((err) => {
      setOn(saved);
      const next = `?next=${encodeURIComponent(here)}`;
      if (err instanceof ApiError && err.isAuth) router.push(`/(onboarding)/login${next}` as never);
      else if (err instanceof ApiError && err.isSupportRequired) router.push(`/pass${next}` as never);
    });
  };
  return (
    <Press accessibilityRole="button" accessibilityLabel={t('agSave')} accessibilityState={{ selected: on }} onPress={press} testID={testID} hitSlop={2}
      // A circle with an outline and no fill (the accent outline once saved); on a photo, a white chip.
      style={({ pressed }: { pressed: boolean }) => [s.heart, {
        borderColor: onPhoto ? 'rgba(255,255,255,0.92)' : on ? c.rInk : c.outline,
        backgroundColor: onPhoto ? 'rgba(255,255,255,0.92)' : 'transparent',
      }, pressed && { opacity: BTN.pressedOpacity }]}>
      <Animated.View style={{ transform: [{ scale: pop }] }}>
      <Svg width={20} height={20} viewBox="0 0 24 24" fill={on ? c.rInk : 'none'} stroke={on ? c.rInk : onPhoto ? '#111111' /* the white chip on a photo stays white in dark mode */ : c.inkStrong} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" />
      </Svg>
      </Animated.View>
    </Press>
  );
}

/* ---------- StayCard ---------- */

/** Every card of a row alternates creme and blush (the website's :nth-child(even)). */
function cardSurface(alt: boolean, c: ReturnType<typeof useAg>['c']) {
  return alt ? { colors: [c.blushHi, c.blush] as const, border: c.blush2 } : { colors: [c.cremeHi, c.creme] as const, border: c.warmline };
}

export function StayCard({ it, wide, photoFirst, selfie, alt, ctaLabel, testID, query, km }: {
  it: Item; wide?: boolean; selfie?: boolean; alt?: boolean; ctaLabel?: string; testID?: string;
  /** Home's homestays: a large photo on top carrying the rating, a short text block under it ending in heart + Reserve. */
  photoFirst?: boolean;
  /** The traveller's dates and guests, carried to a homestay. */
  query?: string;
  /** "≈ 3 km" on the photo, when Near me is on. */
  km?: string;
}) {
  const { t } = useI18n();
  const ag = useAg();
  const { c } = ag;
  const tight = useWindowDimensions().width < 380;
  const ex = it.extras ?? {};
  const isCar = it.type === 'driver';
  const seats = Number(ex.seats) || Number(it.max_guests) || 0;
  const feat = isCar ? '' : firstText(ex.amenities) || firstText(ex.highlights);
  const rating = Number(it.rating) > 0 ? Number(it.rating).toFixed(1) : '';
  const avatar = typeof ex.host_avatar === 'string' && ex.host_avatar ? fixMediaUrl(ex.host_avatar) : '';
  const surface = cardSurface(!!alt, c);
  const open = () => router.push(listingHref(it, query) as never);

  if (photoFirst) {
    return (
      <View style={[s.stay, { borderColor: surface.border, boxShadow: ag.shadow.warm }]} testID={testID}>
        <LinearGradient colors={surface.colors} style={StyleSheet.absoluteFill} />
        <View style={s.heroImg}>
          <Press accessibilityElementsHidden importantForAccessibility="no-hide-descendants" onPress={open} style={StyleSheet.absoluteFill}>
            <Photo uri={photoOf(it)} style={StyleSheet.absoluteFill} />
          </Press>
          {/* Top left of the photo: aangan Verified first (the first thing seen), then the rating. */}
          <View pointerEvents="none" style={s.heroTags}>
            {showsVerified(it) ? <VerifiedBadge /> : null}
            <View style={s.heroRating}>
              <Icon name="star" size={12} color={c.r} />
              <AgText variant="tag" color="#111111" /* white chip in both modes */ style={{ fontFamily: 'NotoSans_600SemiBold', letterSpacing: 0 }}>{rating || t('agNew')}</AgText>
            </View>
          </View>
        </View>
        <View style={s.heroBody}>
          <Press accessibilityRole="link" onPress={open} style={s.nameRow}>
            <AgText variant="lead" numberOfLines={1} style={{ flexShrink: 1, fontSize: 18, lineHeight: 23, letterSpacing: -0.3 }}>{it.title}</AgText>
          </Press>
          <Meta icon="pin" text={String(it.location ?? '')} />
          <View style={s.heroFoot}>
            <View style={{ flex: 1, minWidth: 0 }}><Price it={it} big /></View>
            <SaveHeart id={it.id} testID={testID ? `${testID}-save` : undefined} />
            <Press accessibilityRole="link" onPress={open} style={[s.reserve, tight && s.reserveTight, s.heroCta, { backgroundColor: c.r }]} testID={testID ? `${testID}-cta` : undefined}>
              <AgText variant="buttonSmall" color={c.onR} numberOfLines={1} style={{ flexShrink: 1 }}>{ctaLabel || t('agViewDetails')}</AgText>
              <View style={s.reserveGo}><Icon name="arrowne" size={14} color={c.r} /></View>
            </Press>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={[s.stay, wide && s.stayWide, { borderColor: surface.border, boxShadow: ag.shadow.warm }]} testID={testID}>
      <LinearGradient colors={surface.colors} style={StyleSheet.absoluteFill} />
      <Press accessibilityElementsHidden importantForAccessibility="no-hide-descendants" onPress={open}
        style={wide ? [s.stayImgWide, { borderRightColor: c.warmline }] : s.stayImg}>
        <Photo uri={photoOf(it)} style={StyleSheet.absoluteFill} />
        {km ? (
          <View style={s.distb}>
            <Icon name="pin" size={13} color={c.r} />
            <AgText variant="tag" color="#111111" /* the pill stays white in dark mode, so its ink stays dark */ style={{ fontFamily: 'NotoSans_600SemiBold', letterSpacing: 0 }}>{km}</AgText>
          </View>
        ) : null}
        {selfie ? (
          <View style={[s.selfie, wide && { bottom: 12 }, { backgroundColor: c.blush }]}>
            {avatar ? <Image source={{ uri: avatar }} style={StyleSheet.absoluteFill} /> : (
              <AgText variant="lead" color={c.r} style={{ fontSize: 18 }}>{String(it.title || '?').trim().charAt(0).toUpperCase()}</AgText>
            )}
          </View>
        ) : null}
      </Press>
      <View style={[s.stayBody, wide && s.stayBodyWide]}>
        <Press accessibilityRole="link" onPress={open} style={s.nameRow}>
          <AgText variant="lead" numberOfLines={wide ? 2 : 1} style={[{ flexShrink: 1, lineHeight: 20, letterSpacing: -0.16 }, wide && { fontSize: 22, lineHeight: 26, letterSpacing: -0.44 }]}>
            {it.title}
          </AgText>
        </Press>
        {showsVerified(it) ? <VerifiedBadge /> : null}
        <Meta icon="pin" text={String(it.location ?? '')} />
        {['homestay', 'driver', 'guide'].includes(String(it.type)) ? (
          <View style={s.metaRow}>
            {seats > 0 ? <Meta icon="person" text={isCar ? `${seats} ${t('agSeats')}` : `${t('agUpTo')} ${seats}`} /> : null}
            {isCar && ex.vehicle_type ? <Meta icon="car" text={String(ex.vehicle_type)} strong /> : (
              <Meta icon="star" text={rating || t('agNew')} accent={!!rating} />
            )}
          </View>
        ) : null}
        {feat ? <Meta icon="leaf" text={feat} /> : null}
        <Price it={it} big />
        <View style={s.stayAct}>
          <Press accessibilityRole="link" onPress={open} style={[s.reserve, tight && s.reserveTight, { backgroundColor: c.r }]} testID={testID ? `${testID}-cta` : undefined}>
            <AgText variant="buttonSmall" color={c.onR} numberOfLines={1} style={{ flexShrink: 1 }}>{ctaLabel || t(it.type === 'spot' ? 'agExplore' : it.type === 'biodiversity' ? 'agLearnMore' : 'agViewDetails')}</AgText>
            <View style={s.reserveGo}><Icon name="arrowne" size={14} color={c.r} /></View>
          </Press>
          <SaveHeart id={it.id} testID={testID ? `${testID}-save` : undefined} />
        </View>
      </View>
    </View>
  );
}

function Meta({ icon, text, strong, accent }: { icon: IconName; text: string; strong?: boolean; accent?: boolean }) {
  const { c } = useAg();
  const fg = accent ? c.r : strong ? c.inkStrong : c.inkMuted;
  return (
    <View style={s.meta}>
      <Icon name={icon} size={14} color={accent || !strong ? c.r : c.inkStrong} />
      <AgText variant="hint" color={fg} numberOfLines={1} style={{ letterSpacing: 0.5, flexShrink: 1 }}>{text}</AgText>
    </View>
  );
}

/* ---------- SpotCard ---------- */

/** The prototype's sticker outline: a 16-point scalloped disc (cards.tsx STICK). */
const STICK = (() => {
  const n = 16; const R = 46; const r = 40; const cx = 50; let d = '';
  for (let i = 0; i < n; i += 1) {
    const a0 = (i / n) * Math.PI * 2; const a1 = ((i + 0.5) / n) * Math.PI * 2; const a2 = ((i + 1) / n) * Math.PI * 2;
    const p0 = [cx + r * Math.cos(a0), cx + r * Math.sin(a0)];
    const p1 = [cx + (R + 4) * Math.cos(a1), cx + (R + 4) * Math.sin(a1)];
    const p2 = [cx + r * Math.cos(a2), cx + r * Math.sin(a2)];
    d += (i ? '' : `M${p0[0].toFixed(1)} ${p0[1].toFixed(1)}`) + `Q${p1[0].toFixed(1)} ${p1[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return `${d}Z`;
})();

function Sticker({ it }: { it: Item }) {
  const { t } = useI18n();
  const { c } = useAg();
  const paid = Number(it.price) > 0;
  const fee = typeof it.extras?.entry_fee === 'string' ? it.extras.entry_fee.trim() : '';
  const [big, small] = paid
    ? [`₹${Number(it.price).toLocaleString('en-IN')}`, t('agStickTicket')]
    : fee ? [fee, t('agStickEntry')] : [t('agStickFree'), t('agStickEntry')];
  // Theme colours: the accent seal with white words when paid, the accent tint with accent ink when free.
  const ink = paid ? c.onR : c.rInk;
  return (
    <View style={s.stick} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={62} height={62} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
        <Path d={STICK} fill={paid ? c.r : c.rTint} />
        <Circle cx={50} cy={50} r={33} fill="none" stroke={ink} strokeWidth={1.5} strokeDasharray="3 3" />
      </Svg>
      <View style={s.stickText}>
        <AgText variant="tag" color={ink} numberOfLines={1} style={{ fontFamily: 'NotoSans_600SemiBold', fontSize: 12, lineHeight: 14, letterSpacing: 0.2 }}>{big}</AgText>
        <AgText variant="tag" color={ink} style={{ fontFamily: 'NotoSans_600SemiBold', fontSize: 8, lineHeight: 10, letterSpacing: 1, opacity: 0.8, textTransform: 'uppercase' }}>{small}</AgText>
      </View>
    </View>
  );
}

/** Spots, nature and festivals: a tall photo, the entry sticker, the place in small caps, the name over it. */
/** `compact`: a three-across tile (Home's Offbeat Places, Festivals): smaller type, no price sticker or best-time pill (an event keeps its month). */
export function SpotCard({ it, testID, compact }: { it: Item; testID?: string; compact?: boolean }) {
  const { t } = useI18n();
  const ag = useAg();
  const ex = it.extras ?? {};
  const event = it.type === 'event';
  const when = event ? ex.month || ex.event_date || ex.date : ex.best_time;
  return (
    <Press accessibilityRole="link" accessibilityLabel={it.title} onPress={() => router.push(listingHref(it) as never)}
      style={[s.spot, compact && { borderRadius: 14 }, { backgroundColor: ag.c.blush, boxShadow: ag.shadow.warm }]} testID={testID}>
      <Photo uri={photoOf(it)} style={StyleSheet.absoluteFill} />
      {compact ? (
        // Compact (Home's 3 x 3 grids): photo first, a light shade only under the name.
        <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.55)']} locations={[0.5, 1]} style={StyleSheet.absoluteFill} />
      ) : (
        <>
          <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.2)', 'rgba(0,0,0,0.45)', 'rgba(0,0,0,0.78)', 'rgba(0,0,0,0.92)']}
            locations={[0.15, 0.35, 0.55, 0.78, 1]} style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.22)' }]} />
        </>
      )}
      {event || compact ? null : <Sticker it={it} />}
      {compact && event && when ? (
        <View style={s.monthTag}>
          <AgText variant="tag" color="#FFFFFF" numberOfLines={1} style={{ fontSize: 10, lineHeight: 13, letterSpacing: 0.2 }}>{String(when).split('/')[0]}</AgText>
        </View>
      ) : null}
      <View style={[s.spotInfo, compact && { padding: 8 }]}>
        {compact ? null : (
          <View style={s.spotLoc}>
            <Icon name="pin" size={12} color="#FFFFFF" />
            <AgText variant="tag" color="#FFFFFF" numberOfLines={1} style={[s.shadowed, { fontSize: 10, letterSpacing: 0.8, textTransform: 'uppercase', flexShrink: 1 }]}>{it.location}</AgText>
          </View>
        )}
        <AgText variant="lead" color="#FFFFFF" numberOfLines={2} style={[s.shadowed, { fontFamily: 'NotoSans_600SemiBold', fontSize: compact ? 12 : 15, lineHeight: compact ? 15 : 20, letterSpacing: -0.15 }, compact && { height: 30 /* always 2 lines, so every tile in the grid lines up */ }]}>{it.title}</AgText>
        {when && !compact ? (
          <View style={s.best}>
            <Icon name={event ? 'party' : 'hourglass'} size={12} color="#FFFFFF" />
            <AgText variant="tag" color="#FFFFFF" numberOfLines={1} style={{ fontSize: 11, letterSpacing: 0, flexShrink: 1 }}>
              {event ? String(when) : `${t('agBestTime')}: ${String(when)}`}
            </AgText>
          </View>
        ) : null}
      </View>
    </Press>
  );
}

/* ---------- GuideCard / ShopCard ---------- */

function SmallCard({ it, fresh, children, testID }: { it: Item; fresh?: boolean; children: React.ReactNode; testID?: string }) {
  const { t } = useI18n();
  const ag = useAg();
  const { c } = ag;
  return (
    <Press accessibilityRole="link" accessibilityLabel={it.title} onPress={() => router.push(listingHref(it) as never)}
      style={[s.gcard, { borderColor: c.blush2, boxShadow: ag.shadow.warm }]} testID={testID}>
      <LinearGradient colors={[c.blushHi, c.blush]} style={StyleSheet.absoluteFill} />
      <Photo uri={photoOf(it)} style={s.gimg} />
      {fresh ? (
        <View style={[s.newb, { backgroundColor: c.r }]}><AgText variant="badge" color={c.onR} style={{ fontSize: 11, lineHeight: 15 }}>{t('agNew')}</AgText></View>
      ) : null}
      {children}
    </Press>
  );
}

function GTag({ icon, text }: { icon: IconName; text: string }) {
  const { c } = useAg();
  return (
    <View style={[s.gtag, { backgroundColor: c.rTint }]}>
      <Icon name={icon} size={12} color={c.r} />
      <AgText variant="tag" color={c.r} numberOfLines={1} style={{ fontFamily: 'NotoSans_600SemiBold', fontSize: 10, lineHeight: 14, letterSpacing: 0.2, flexShrink: 1 }}>{text}</AgText>
    </View>
  );
}

/** Tour guides on Home: square photo, first name, what they offer, place, price a day. */
export function GuideCard({ it, fresh, testID }: { it: Item; fresh?: boolean; testID?: string }) {
  const { t } = useI18n();
  const { c } = useAg();
  const services = Array.isArray(it.extras?.services) ? it.extras!.services : [];
  const service = services.find((x: any) => x && x.name);
  return (
    <SmallCard it={it} fresh={fresh} testID={testID}>
      <AgText variant="lead" numberOfLines={1} style={s.gname}>{String(it.title || '').split(' ')[0]}</AgText>
      {service ? <GTag icon="trek" text={String(service.name)} /> : null}
      <AgText variant="hint" numberOfLines={1} style={s.gsmall}>{it.location}</AgText>
      {Number(it.price) > 0 ? (
        <AgText variant="lead" color={c.r} numberOfLines={1} style={s.gprice}>
          ₹{Number(it.price).toLocaleString('en-IN')}<AgText variant="hint" style={{ fontSize: 11 }}> {t('agPerDayShort')}</AgText>
        </AgText>
      ) : null}
    </SmallCard>
  );
}

/** Cafes and shops on Home: square photo, name, kind, place, and whether they deliver. */
export function ShopCard({ it, fresh, testID }: { it: Item; fresh?: boolean; testID?: string }) {
  const { t } = useI18n();
  const { c } = useAg();
  const ex = it.extras ?? {};
  const cafe = it.type === 'cafe';
  const kind = cafe ? t('agKindFood') : (typeof ex.shop_kind === 'string' && ex.shop_kind.trim()) || t('agKindShop');
  return (
    <SmallCard it={it} fresh={fresh} testID={testID}>
      <AgText variant="lead" numberOfLines={2} style={[s.gname, { fontSize: 13, minHeight: 36 }]}>{it.title}</AgText>
      <GTag icon={cafe ? 'cup' : 'bag'} text={kind} />
      <View style={[s.meta, { paddingHorizontal: 10 }]}>
        <Icon name="pin" size={11} color={c.inkMuted} />
        <AgText variant="hint" numberOfLines={1} style={{ fontSize: 11, lineHeight: 14, flexShrink: 1 }}>{it.location}</AgText>
      </View>
      {ex.home_delivery ? <AgText variant="hint" color={c.r} numberOfLines={1} style={s.gsmall}>{t('agDelivers')}</AgText> : null}
    </SmallCard>
  );
}

/* ---------- ListRow ---------- */

/** One line per result (cafes, shops, a search across every kind): 104 square photo, name, place, price. */
export function ListRow({ it, alt, query, km, testID }: { it: Item; alt?: boolean; query?: string; km?: string; testID?: string }) {
  const { t } = useI18n();
  const ag = useAg();
  const { c } = ag;
  const surface = cardSurface(!!alt, c);
  return (
    <Press accessibilityRole="link" accessibilityLabel={it.title} onPress={() => router.push(listingHref(it, query) as never)}
      style={[s.row, { borderColor: surface.border, boxShadow: ag.shadow.warm }]} testID={testID}>
      <LinearGradient colors={surface.colors} style={StyleSheet.absoluteFill} />
      <Photo uri={photoOf(it)} style={[s.rowImg, { backgroundColor: c.creme2 }]} />
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <View style={s.nameRow}>
          <AgText variant="lead" numberOfLines={2} style={{ flexShrink: 1 }}>{it.title}</AgText>
        </View>
        {showsVerified(it) ? <VerifiedBadge /> : null}
        <View style={[s.meta, { alignItems: 'flex-start' }]}>
          <View style={{ marginTop: 2 }}><Icon name="pin" size={14} color={c.r} /></View>
          <AgText variant="meta" numberOfLines={2} style={{ flexShrink: 1 }}>{km ? `${km} · ` : ''}{it.location}</AgText>
        </View>
        <Price it={it} />
      </View>
    </Press>
  );
}

/* ---------- the six categories ---------- */

type Tile = { key: string; go: string; icon: IconName; title: StringKey };
const TILES: Tile[] = [
  { key: 'stays', go: '/category/homestay', icon: 'home', title: 'agTileStays' },
  { key: 'cars', go: '/category/driver', icon: 'car', title: 'agTileCars' },
  { key: 'spots', go: '/category/spot', icon: 'mountain', title: 'agTileSpots' },
  { key: 'food', go: '/category/cafe', icon: 'cup', title: 'agTileFood' },
  { key: 'guides', go: '/category/guide', icon: 'trek', title: 'agTileGuides' },
  { key: 'shops', go: '/category/shop', icon: 'bag', title: 'agTileShops' },
];

/** Every label on two lines, split as the website splits them ("Car &" / "Driver", "Home" / "Stays"). */
function twoLines(label: string): string {
  const words = label.trim().split(/\s+/);
  if (words.length > 1) {
    const k = words[1] === '&' ? 2 : 1;
    return `${words.slice(0, k).join(' ')}\n${words.slice(k).join(' ')}`;
  }
  if (/^homestay$/i.test(label.trim())) return 'Home\nStays';
  return label;
}

/** The six categories, three by two, alternating creme and blush (the website's HomeTiles). */
export function HomeTiles({ testIDPrefix }: { testIDPrefix?: string }) {
  const { t } = useI18n();
  const ag = useAg();
  const { c } = ag;
  return (
    <View style={s.tiles} accessibilityLabel={t('agCategories')}>
      {TILES.map((tile, i) => {
        const surface = i % 2 ? { colors: [c.blushHi, c.blush] as const, border: c.blush2 } : { colors: [c.cremeHi, c.creme2] as const, border: c.warmline };
        return (
          <Press key={tile.key} accessibilityRole="link" accessibilityLabel={t(tile.title)} onPress={() => router.push(tile.go as never)}
            style={[s.tile, { borderColor: surface.border, boxShadow: ag.shadow.warm }]} testID={testIDPrefix ? `${testIDPrefix}${tile.key}` : undefined}>
            <LinearGradient colors={surface.colors} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
            <View style={{ marginTop: 2 }}><Icon name={tile.icon} size={20} color={c.r} /></View>
            <AgText variant="lead" numberOfLines={2} style={{ fontSize: 15, lineHeight: 18, letterSpacing: -0.15, minHeight: 36 }}>{twoLines(t(tile.title))}</AgText>
            <View style={[s.tileGo, { borderColor: c.r }]}><Icon name="arrowne" size={13} color={c.r} /></View>
          </Press>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 10, borderRadius: 22, borderWidth: 1, overflow: 'hidden' },
  rowImg: { width: 104, height: 104, borderRadius: 14 },
  distb: { position: 'absolute', top: 10, left: 10, zIndex: 1, flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.92)' },
  heart: { width: BTN.small.height, height: BTN.small.height, borderRadius: BTN.radius, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  stay: { flex: 1, minWidth: 0, borderRadius: 22, borderWidth: 1, overflow: 'hidden' },
  stayWide: { flexDirection: 'row' },
  // photoFirst: the photo leads (4:3, full width), the text under it is one short block.
  heroImg: { aspectRatio: 4 / 3, overflow: 'hidden' },
  heroTags: { position: 'absolute', top: 12, left: 12, right: 12, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  heroRating: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, height: 26, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.92)' },
  heroBody: { gap: 4, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 14 },
  // Price on the left; the wishlist heart, then Reserve, side by side on the right (both 40 tall).
  heroFoot: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  heroCta: { flexShrink: 0 },
  stayImg: { aspectRatio: 4 / 3, borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: 'hidden' },
  stayImgWide: { flex: 1.1, minHeight: 220, borderRightWidth: 1, overflow: 'hidden' },
  // Inside the photo's bottom-left corner, whole (it was half below the photo and got cut off).
  selfie: { position: 'absolute', left: 10, bottom: 10, zIndex: 1, width: 48, height: 48, borderRadius: 24, borderWidth: 3, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  stayBody: { flexGrow: 1, gap: 6, minWidth: 0, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12 },
  stayBodyWide: { flex: 1, gap: 4, padding: 12 },
  nameRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5, minWidth: 0 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 4 },
  stayAct: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 'auto', paddingTop: 8 },
  // Reserve and the heart on the button system's medium size (theme `button.small`: 44, capsule).
  // As wide as its text (design rule): Book and a small arrow, beside the heart.
  reserve: { flexShrink: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8, height: BTN.small.height, paddingLeft: 16, paddingRight: 5, borderRadius: BTN.radius },
  // Under 380 wide the half-width card has no spare room: the tighter padding that just fits Book.
  reserveTight: { gap: 4, paddingLeft: 11, paddingRight: 4 },
  reserveGo: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  spot: { aspectRatio: 3 / 4, borderRadius: 20, overflow: 'hidden', justifyContent: 'flex-end' },
  spotInfo: { gap: 2, padding: 12 },
  spotLoc: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  // Compact festival tiles: the month as a small glass tag in the top-left corner.
  monthTag: { position: 'absolute', top: 6, left: 6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.38)' },
  shadowed: { textShadowColor: 'rgba(0,0,0,0.9)', textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 } },
  best: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', maxWidth: '100%', marginTop: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.45)' },
  stick: { position: 'absolute', top: 8, right: 8, width: 62, height: 62, transform: [{ rotate: '8deg' }] },
  stickText: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 9 },
  gcard: { flex: 1, minWidth: 0, gap: 2, paddingBottom: 10, borderRadius: 22, borderWidth: 1, overflow: 'hidden' },
  gimg: { width: '100%', aspectRatio: 1, marginBottom: 8 },
  newb: { position: 'absolute', top: 8, left: 8, zIndex: 1, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  gname: { paddingHorizontal: 10, fontSize: 14, lineHeight: 18, letterSpacing: -0.14 },
  gtag: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', maxWidth: '90%', marginHorizontal: 10, marginTop: 3, marginBottom: 1, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  gsmall: { paddingHorizontal: 10, fontSize: 11, lineHeight: 14, letterSpacing: 0.25 },
  gprice: { marginTop: 4, paddingHorizontal: 10, fontFamily: 'NotoSans_600SemiBold', fontSize: 13, lineHeight: 16 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { width: '31.5%', flexGrow: 1, justifyContent: 'space-between', gap: 8, paddingTop: 10, paddingRight: 10, paddingBottom: 10, paddingLeft: 12, borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  tileGo: { position: 'absolute', top: 8, right: 8, width: 26, height: 26, borderRadius: 13, borderWidth: 1, alignItems: 'center', justifyContent: 'center', opacity: 0.5 },
});
