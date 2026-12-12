import type { ScrollViewInstance } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { ArrowLeft } from 'phosphor-react-native/src/icons/ArrowLeft';
import { Bed } from 'phosphor-react-native/src/icons/Bed';
import { CalendarBlank } from 'phosphor-react-native/src/icons/CalendarBlank';
import { CalendarStar } from 'phosphor-react-native/src/icons/CalendarStar';
import { Car } from 'phosphor-react-native/src/icons/Car';
import { ChatCircle } from 'phosphor-react-native/src/icons/ChatCircle';
import { Clock } from 'phosphor-react-native/src/icons/Clock';
import { Compass } from 'phosphor-react-native/src/icons/Compass';
import { Crosshair } from 'phosphor-react-native/src/icons/Crosshair';
import { FacebookLogo } from 'phosphor-react-native/src/icons/FacebookLogo';
import { ForkKnife } from 'phosphor-react-native/src/icons/ForkKnife';
import { Globe } from 'phosphor-react-native/src/icons/Globe';
import { Heart } from 'phosphor-react-native/src/icons/Heart';
import { InstagramLogo } from 'phosphor-react-native/src/icons/InstagramLogo';
import { MapPin } from 'phosphor-react-native/src/icons/MapPin';
import { Medal } from 'phosphor-react-native/src/icons/Medal';
import { Moped } from 'phosphor-react-native/src/icons/Moped';
import { Mountains } from 'phosphor-react-native/src/icons/Mountains';
import { NavigationArrow } from 'phosphor-react-native/src/icons/NavigationArrow';
import { Phone } from 'phosphor-react-native/src/icons/Phone';
import { PlayCircle } from 'phosphor-react-native/src/icons/PlayCircle';
import { CrownSimple } from 'phosphor-react-native/src/icons/CrownSimple';
import { Storefront } from 'phosphor-react-native/src/icons/Storefront';
import { UsersThree } from 'phosphor-react-native/src/icons/UsersThree';
import { ShareNetwork } from 'phosphor-react-native/src/icons/ShareNetwork';
import { Signpost } from 'phosphor-react-native/src/icons/Signpost';
import { Star } from 'phosphor-react-native/src/icons/Star';
import { Ticket } from 'phosphor-react-native/src/icons/Ticket';
import { Translate } from 'phosphor-react-native/src/icons/Translate';
import { X } from 'phosphor-react-native/src/icons/X';
import { YoutubeLogo } from 'phosphor-react-native/src/icons/YoutubeLogo';
import React from 'react';
import { Image, Linking, Modal, ScrollView, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AgText, Box, Button, Icon, IconButton, PageBack, Status, useAg, useAgStyles, VerifiedBadge, type Ag } from '@/ag';
import { getListing, listListings } from '@/api/endpoints';
import type { ListingDTO, ReviewDTO } from '@/api/types';
import { isApiEnabled } from '@/api/client';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n';
import type { Host, Offer } from '@/lib/listingMeta';
import { radius, shadow, touch } from '@/theme';
import { LocationCard } from './LocationCard';
import { Photo } from './Photo';
import { Txt } from './Txt';
import { PrimaryButton, Touch } from './ui';
import { useNavClearance } from './useNavClearance';
import { IntroVideo, isVideoFile } from './IntroVideo';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { distanceTo, kmLabel, placeFor } from '@/lib/nearPlaces';
import { groupPhotos } from '@/lib/photoGroups';
import { optionLabel } from '@/lib/optionLabel';
import type { Room } from '@/lib/bookingForm';
import { roomFit, roomOpen, roomPerPerson, roomPhotos, roomSpecKeys } from '@/lib/roomFit';
import { AudioGuide } from './AudioGuide';

/**
 * The website's listing detail page (frontend/src/components/listing-detail), rebuilt for the
 * app so every listing type reads the same in both: a full-height photo hero, then one section
 * per topic with the website's headings, backgrounds and order, and the floating price card.
 * Screens choose which sections a type gets, exactly as ListingDetail.tsx does.
 */

/* ── Section primitives (listing-detail/primitives.tsx) ──────────────────── */

/**
 * Every section is one of the website's warm cards (.ag-box), stacked with the page's 16 gap. `tone`
 * keeps the old three backgrounds apart: `mist` sections are the blush card, the rest creme.
 */
export type SectionTone = 'bg' | 'white' | 'mist';

export function DetailSection({ tone, children }: { tone: SectionTone; children: React.ReactNode }) {
  return (
    <View style={{ marginHorizontal: 16 }}>
      <Box tone={tone === 'mist' ? 'blush' : undefined}>{children}</Box>
    </View>
  );
}

/** A section's heading (.ag-listing .ag-box h2: 18/24), an accent eyebrow over it when given. */
export function SectionHead({ label, title, note }: { label?: string; title: string; note?: string }) {
  return (
    <View style={{ gap: 2 }}>
      {label ? <AgText variant="eyebrow">{label}</AgText> : null}
      <AgText variant="section" accessibilityRole="header">{title}</AgText>
      {note ? <AgText variant="small" style={{ marginTop: 4 }}>{note}</AgText> : null}
    </View>
  );
}

export function Stars({ value, size }: { value: number; size: number }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  return (
    <View style={[styles.row, { gap: 2 }]}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} weight="fill" color={n <= Math.round(value) ? c.star : c.hairline} />
      ))}
    </View>
  );
}

/** The detail page: the website's column of cards (gap 16), the book bar pinned above the tab bar. */
export function DetailPage({ children, sticky }: { children: React.ReactNode; sticky?: React.ReactNode }) {
  const styles = useAgStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const navClear = useNavClearance();
  const bottom = Math.max(navClear, insets.bottom);
  return (
    <>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 16, paddingTop: 4, paddingBottom: bottom + (sticky ? 96 : 24) }}>
        {children}
      </ScrollView>
      {/* The bar sits on the screen's bottom edge; its colour runs behind the floating tab bar. */}
      {sticky ? <View style={[styles.stickyWrap, { bottom: 0 }]}>{sticky}</View> : null}
    </>
  );
}

/** Keeps section content readable on a tablet, full width on a phone. */
export function DetailBody({ children }: { children: React.ReactNode }) {
  const { width } = useWindowDimensions();
  return <View style={{ width: Math.min(width, 760), alignSelf: 'center', gap: 16 }}>{children}</View>;
}

/* ── Hero (DetailHero.tsx) ───────────────────────────────────────────────── */

/**
 * Top of the listing page, as the website's DetailHero (prototype V.item): the round back button, the
 * 16:10 photo, the photo strip, then the name, the place, the verified and member tags with the
 * rating, the price, and one row of pills (save, Direction, share). Any photo opens full screen.
 */
export function DetailHero({
  photos,
  title,
  category,
  location,
  price,
  verified,
  member,
  memberNo,
  liked,
  onToggleSave,
  onShare,
  audioAbout,
  fallbackRoute,
  rating,
  reviewCount,
  onDirections,
}: {
  photos: string[];
  title: string;
  category: string;
  location?: string;
  /** e.g. "₹1,800 /head" or "₹200 onwards"; omitted when there is no price. */
  price?: { amount: string; unit: string };
  verified?: boolean;
  /** This listing's paid membership is live (item.provider_member): the Member tag. */
  member?: boolean;
  /** Its membership card number (e.g. AGN-00042), read out with the tag. */
  memberNo?: string | null;
  /** The About text read aloud from a round play button beside the name (left out: no button). */
  audioAbout?: string;
  /** Like and share here only when the page has no book bar to carry them. */
  liked?: boolean;
  onToggleSave?: () => void;
  onShare?: () => void;
  fallbackRoute: string;
  rating?: number;
  reviewCount?: number;
  /** The Direction pill; left out when the page has no place to go to. */
  onDirections?: () => void;
}) {
  const styles = useAgStyles(makeStyles);
  const { t } = useI18n();
  const router = useRouter();
  const ag = useAg();
  const { c } = ag;
  const [zoom, setZoom] = React.useState<number | null>(null);
  const [heroW, setHeroW] = React.useState(0);
  const [page, setPage] = React.useState(0);
  const rated = (reviewCount ?? 0) > 0 && (rating ?? 0) > 0;

  return (
    <View style={{ paddingHorizontal: 16, gap: 12 }}>
      {/* On a phone the header carries back (left of the logo), so the photos start right under it; a wide screen keeps this circle. */}
      <PageBack onBack={() => (router.canGoBack() ? router.back() : router.replace(fallbackRoute as never))} />
      {/* The photos, one at a time: swipe left and right; dots and "2 / 5" say where you are. */}
      <View style={[styles.hero, { backgroundColor: c.creme2 }]} onLayout={(e) => setHeroW(e.nativeEvent.layout.width)} testID="detail-hero">
        {heroW > 0 && photos.length ? (
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={16}
            onScroll={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / heroW))}
            accessibilityLabel={t('agPhotos')} testID="detail-photos">
            {photos.map((uri, i) => (
              <Touch key={uri + i} accessibilityRole="imagebutton" onPress={() => setZoom(i)}
                accessibilityLabel={photos.length > 1 ? t('photoOf', { n: i + 1, total: photos.length }) : t('agViewPhoto')}
                style={{ width: heroW, height: '100%' }}>
                <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel={i === 0 ? title : undefined} />
              </Touch>
            ))}
          </ScrollView>
        ) : null}
        {photos.length > 1 ? (
          <>
            <View style={styles.heroCount} pointerEvents="none">
              <AgText variant="hint" color="#FFFFFF" style={{ fontSize: 12 }}>{`${Math.min(page, photos.length - 1) + 1} / ${photos.length}`}</AgText>
            </View>
            <View style={styles.heroDots} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {photos.map((_, i) => (
                <View key={i} style={[styles.heroDot, i === page ? { width: 16, backgroundColor: '#FFFFFF' } : null]} />
              ))}
            </View>
          </>
        ) : null}
      </View>

      <View style={{ gap: 8 }}>
        <AgText variant="eyebrow">{category}</AgText>
        {/* The name, with the round play button (the listing read aloud) on its right. */}
        <View style={[styles.row, { gap: 12, alignItems: 'center' }]}>
          <AgText variant="question" accessibilityRole="header" testID="listing-title" style={{ flex: 1, minWidth: 0 }}>{title}</AgText>
          {/* Share, then play (the listing read aloud), on the right of the name. */}
          {onShare ? <IconButton label={t('detailShare')} icon={<Icon name="share" size={18} color={c.rInk} />} onPress={onShare} testID="detail-share" /> : null}
          {audioAbout !== undefined ? <AudioGuide title={title} about={audioAbout} compact /> : null}
        </View>
        {location ? (
          <View style={[styles.row, { gap: 8 }]}>
            <Icon name="pin" size={20} color={c.inkMuted} />
            <AgText variant="small" style={{ fontSize: 16, lineHeight: 24, letterSpacing: 0.5, flexShrink: 1 }}>{location}</AgText>
          </View>
        ) : null}
        {verified || member || rated ? (
          <View style={[styles.row, { flexWrap: 'wrap', gap: 8 }]}>
            {verified ? <VerifiedBadge /> : null}
            {member ? (
              <View accessible accessibilityLabel={memberNo ? t('memberBadgeLabel', { no: memberNo }) : t('miniMember')} testID="badge-member"
                style={[styles.row, styles.memberTag, { backgroundColor: c.creme2 }]}>
                <CrownSimple size={13} color={c.inkStrong} weight="fill" />
                <AgText variant="tag" color={c.inkStrong}>{t('miniMember')}</AgText>
              </View>
            ) : null}
            {rated ? (
              <View style={styles.row} accessible accessibilityLabel={t('agOutOf5', { value: Number(rating).toFixed(1) })}>
                <Star size={18} weight="fill" color={c.star} />
                <AgText variant="lead" color={c.star} style={{ fontFamily: 'NotoSans_600SemiBold' }}>{Number(rating).toFixed(1)}</AgText>
                <AgText variant="small">({reviewCount})</AgText>
              </View>
            ) : null}
          </View>
        ) : null}
        {price ? (
          <AgText variant="leadText" color={c.ink7} style={{ letterSpacing: 0.5 }}>
            <AgText variant="leadText">{price.amount}</AgText>
            <AgText variant="small"> {price.unit}</AgText>
          </AgText>
        ) : null}
      </View>

      {onDirections || onToggleSave ? (
        <View style={[styles.row, { gap: 8 }]} testID="detail-actions">
          {onDirections ? <Button variant="tonal" size="sm" icon="pin" label={t('agDirection')} onPress={onDirections} testID="detail-directions" /> : null}
          {onToggleSave ? <IconButton label={liked ? t('unsaveStay') : t('saveStay')} icon={<Icon name="heart" size={18} color={liked ? c.fail : c.r} />} on={liked} onPress={onToggleSave} testID="detail-like" /> : null}
        </View>
      ) : null}

      <PhotoZoom photos={photos} at={zoom} title={title} onClose={() => setZoom(null)} />
    </View>
  );
}

/** A photo full screen, swiping through the rest (the website's PhotoViewer). */
function PhotoZoom({ photos, at, title, onClose }: { photos: string[]; at: number | null; title: string; onClose: () => void }) {
  const styles = useAgStyles(makeStyles);
  const { t } = useI18n();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const pager = React.useRef<ScrollViewInstance>(null);
  return (
    <Modal visible={at != null} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.94)' }} testID="detail-photo-viewer">
        <ScrollView ref={pager} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
          onLayout={() => pager.current?.scrollTo({ x: (at ?? 0) * width, animated: false })}>
          {photos.map((uri, i) => (
            <View key={uri + i} style={{ width, height }}>
              <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="contain" accessibilityLabel={i === 0 ? title : t('photoOf', { n: i + 1, total: photos.length })} />
            </View>
          ))}
        </ScrollView>
        <View style={{ position: 'absolute', top: insets.top + 12, right: 16 }}>
          <Touch accessibilityRole="button" accessibilityLabel={t('agClose')} onPress={onClose} style={styles.zoomClose}>
            <X size={22} color="#FFFFFF" /* on the black photo viewer */ weight="bold" />
          </Touch>
        </View>
      </View>
    </Modal>
  );
}

/* ── Sections (sections.tsx) ─────────────────────────────────────────────── */

export function AboutSection({ label, title, about, tags }: { label: string; title: string; about?: string; tags: string[] }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  return (
    <DetailSection tone="bg">
      {/* Just "About this place" and the text: the listing's name is already at the top. */}
      <SectionHead title={label} />
      {about ? (
        <Txt size={17} lineHeight={27} color={c.inkStrong} style={{ marginTop: 8 }}>
          {about}
        </Txt>
      ) : null}
      {/* Its tags (tea estate and the like) are listed in What this place offers, not repeated here. */}
    </DetailSection>
  );
}

export function HighlightsSection({ highlights }: { highlights: string[] }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  return (
    <DetailSection tone="white">
      <SectionHead label={t('detailHighlights')} title={t('detailHighlights')} note={t('detailHighlightsNote')} />
      <View style={{ gap: 16 }}>
        {highlights.map((h, i) => (
          <View key={i} style={[styles.card, { backgroundColor: c.page, alignItems: 'flex-start' }]}>
            <Compass size={20} color={c.r} />
            <Txt font="bodySemi" size={15} color={c.inkStrong} style={{ flex: 1 }}>
              {h}
            </Txt>
          </View>
        ))}
      </View>
    </DetailSection>
  );
}

export function PhotosSection({ images, title }: { images: string[]; title?: string }) {
  const styles = useAgStyles(makeStyles);
  const { t } = useI18n();
  const { c } = useAg();
  // One big photo (swipe left and right), then a row of all of them; the one shown is outlined.
  const [w, setW] = React.useState(0);
  const [page, setPage] = React.useState(0);
  const big = React.useRef<ScrollViewInstance>(null);
  const thumbs = React.useRef<ScrollViewInstance>(null);
  const show = (i: number) => {
    setPage(i);
    big.current?.scrollTo({ x: i * w, animated: true });
  };
  React.useEffect(() => {
    // Keep the outlined thumbnail in view.
    thumbs.current?.scrollTo({ x: Math.max(0, page * 72 - 72), animated: true });
  }, [page]);
  return (
    <DetailSection tone="white">
      <SectionHead title={title || t('detailPhotosTitle')} note={t('detailPhotosNote')} />
      <View style={{ gap: 10 }} testID="photos-section">
        <View style={[styles.photoBorder, { aspectRatio: 4 / 3, borderRadius: radius.card, overflow: 'hidden', backgroundColor: c.creme2 }]}
          onLayout={(e) => setW(e.nativeEvent.layout.width)}>
          {w > 0 ? (
            <ScrollView ref={big} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={16}
              onScroll={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / w))} testID="photos-big">
              {images.map((uri, i) => (
                <Image key={uri + i} source={{ uri }} style={{ width: w, height: '100%' }} resizeMode="cover"
                  accessibilityLabel={t('photoOf', { n: i + 1, total: images.length })} />
              ))}
            </ScrollView>
          ) : null}
        </View>
        {images.length > 1 ? (
          <ScrollView ref={thumbs} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} testID="photos-thumbs">
            {images.map((uri, i) => {
              const on = i === Math.min(page, images.length - 1);
              return (
                <Touch key={uri + i} accessibilityRole="imagebutton" accessibilityState={{ selected: on }}
                  accessibilityLabel={t('photoOf', { n: i + 1, total: images.length })} onPress={() => show(i)}
                  style={[styles.thumb, { borderColor: on ? c.rInk : 'transparent', opacity: on ? 1 : 0.6 }]} testID={`photos-thumb-${i}`}>
                  <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                </Touch>
              );
            })}
          </ScrollView>
        ) : null}
      </View>
    </DetailSection>
  );
}

export function VisitInfoSection({
  facts,
  howToReach,
}: {
  facts: { timings?: string; entryFee?: string; bestTime?: string; altitude?: string };
  howToReach?: string;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const cards = [
    { key: 'timings', Icon: Clock, label: t('detailTimings'), value: facts.timings },
    { key: 'entry', Icon: Ticket, label: t('detailEntryFee'), value: facts.entryFee },
    { key: 'best', Icon: CalendarStar, label: t('detailBestTime'), value: facts.bestTime },
    { key: 'alt', Icon: Mountains, label: t('detailAltitude'), value: facts.altitude },
  ].filter((c) => !!c.value);
  return (
    <DetailSection tone="mist">
      <SectionHead label={t('detailPlanVisit')} title={t('detailPlanVisit')} note={t('detailPlanVisitNote')} />
      {cards.length ? (
        <View style={{ gap: 16 }}>
          {cards.map(({ key, Icon, label, value }) => (
            <View key={key} style={styles.factCard}>
              <Icon size={22} color={c.r} />
              <Txt font="bodyBold" size={11} color={c.ink7} letterSpacing={1.6} style={{ marginTop: 16 }}>
                {label.toUpperCase()}
              </Txt>
              <Txt font="displayBlack" size={20} lineHeight={26} color={c.inkStrong} style={{ marginTop: 4 }}>
                {value}
              </Txt>
            </View>
          ))}
          <Txt size={12} lineHeight={17} color={c.ink7} style={{ fontStyle: 'italic' }}>
            * {t('detailTicketDisclaimer')}
          </Txt>
        </View>
      ) : null}
      {howToReach ? (
        <View style={[styles.factCard, { marginTop: 24 }]}>
          <View style={styles.row}>
            <Compass size={16} color={c.r} />
            <Txt font="bodyBold" size={11} color={c.ink7} letterSpacing={1.6}>
              {t('detailHowToReach').toUpperCase()}
            </Txt>
          </View>
          <Txt size={17} lineHeight={27} color={c.inkStrong} style={{ marginTop: 12 }}>
            {howToReach}
          </Txt>
        </View>
      ) : null}
    </DetailSection>
  );
}

export function OffersSection({ offers, title }: { offers: Offer[]; title: string }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  return (
    <DetailSection tone="mist">
      <SectionHead title={title} />
      {/* Three to a row: a compact tile each, the icon over a short label. */}
      <View style={styles.offerGrid}>
        {offers.map(({ Icon, label }) => (
          <View key={label} style={[styles.offerTile, { backgroundColor: c.surface, borderColor: c.hairline }]}>
            <Icon size={22} color={c.r} />
            <Txt font="bodySemi" size={13} color={c.inkStrong} center numberOfLines={2}>
              {label}
            </Txt>
          </View>
        ))}
      </View>
    </DetailSection>
  );
}

const PHOTO_GROUP_TITLE = {
  front: 'photoGroupFront',
  outside: 'photoGroupOutside',
  room: 'photoGroupRoom',
  other: 'photoGroupOther',
} as const;

/**
 * "Explore the Stay": the homestay's photos, grouped by what the host labelled them (the front,
 * outside, rooms, more photos), as the website's StayGallerySection. A host who labelled nothing
 * gets one untitled group.
 */
export function StayGallerySection({ images, kinds }: { images: string[]; kinds?: Record<string, string> }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const { width } = useWindowDimensions();
  const tile = Math.floor((Math.min(width, 760) - 32 - 34 - 12) / 2);
  const groups = groupPhotos(images, kinds);
  const titled = groups.length > 1 || groups[0]?.kind !== 'other';
  let n = 0;
  return (
    <DetailSection tone="white">
      <SectionHead label={t('detailPhotosLabel')} title={t('detailStayGalleryTitle')} />
      {groups.map(({ kind, urls }) => (
        <View key={kind} style={{ marginTop: titled ? 28 : 0 }} testID={`gallery-group-${kind}`}>
          {titled ? (
            <Txt font="displayBold" size={17} color={c.inkStrong} style={{ marginBottom: 12 }}>
              {t(PHOTO_GROUP_TITLE[kind])}
            </Txt>
          ) : null}
          <View style={[styles.galleryGrid, titled && { marginTop: 0 }]}>
            {urls.map((uri) => {
              n += 1;
              return (
                <Photo
                  key={uri}
                  uri={uri}
                  label={t('photoOf', { n, total: images.length })}
                  height={Math.round(tile * 0.75)}
                  width={tile}
                  radius={radius.panel}
                  style={styles.photoBorder}
                />
              );
            })}
          </View>
        </View>
      ))}
    </DetailSection>
  );
}

/** The portrait used by "Meet your host" and "Meet your driver": 88, a rounded square. */
function Avatar({ photo, initial, label, size = 88 }: { photo?: string; initial: string; label: string; size?: number }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  return photo ? (
    <Photo uri={photo} label={label} height={size} width={size} radius={Math.round(size / 4)} style={styles.avatarRing} />
  ) : (
    <LinearGradient colors={[c.r, c.rPress]} style={[styles.avatar, styles.avatarRing, { width: size, height: size, borderRadius: Math.round(size / 4) }]}>
      <Txt font="displayBlack" size={Math.round(size * 0.4)} color="#FFFFFF" /* on the accent gradient */>
        {initial}
      </Txt>
    </LinearGradient>
  );
}

/**
 * The person at the top of Meet your host / driver / guide / owner: the picture on the left; the
 * name, the Aangan Verified badge and anything else (the place) stacked on its right.
 */
function PersonHead({ photo, initial, label, name, verified, children }: {
  photo?: string; initial: string; label: string; name?: string; verified: boolean; children?: React.ReactNode;
}) {
  const { c } = useAg();
  // The picture is as tall as the text beside it (measured), between 72 and 120.
  const [textH, setTextH] = React.useState(88);
  const size = Math.max(72, Math.min(120, Math.round(textH)));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
      <Avatar photo={photo} initial={initial} label={label} size={size} />
      <View style={{ flex: 1, minWidth: 0, gap: 6 }} onLayout={(e) => setTextH(e.nativeEvent.layout.height)}>
        {name ? (
          <Txt font="displayBlack" size={20} color={c.inkStrong} numberOfLines={2}>
            {name}
          </Txt>
        ) : null}
        {verified ? <VerifiedBadge testID="host-verified-badge" /> : null}
        {children}
      </View>
    </View>
  );
}

export function HostSection({ host, photo, location, extras }: { host: Host; photo?: string; location: string; extras?: Record<string, unknown> }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const ownLanguages = Array.isArray(extras?.languages) && (extras?.languages as unknown[]).length > 0;
  return (
    <DetailSection tone="bg">
      <SectionHead title={t('detailHostTitle')} />
      <View style={{}}>
        <PersonHead photo={photo} initial={host.initial} label={host.name} name={host.name} verified={host.verified}>
          <View style={styles.row}>
            <MapPin size={13} color={c.ink7} />
            <Txt size={14} color={c.ink7} style={{ flexShrink: 1 }}>
              {location}
            </Txt>
          </View>
        </PersonHead>
        <Txt size={17} lineHeight={27} color={c.inkStrong} style={{ marginTop: 24 }}>
          {host.bio}
        </Txt>
        {ownLanguages ? null : (
          // "Speaks", then each language in its own pill.
          <View style={[styles.row, { marginTop: 20, flexWrap: 'wrap', gap: 8 }]} testID="host-languages">
            <Translate size={18} color={c.r} />
            <Txt size={14} color={c.ink7}>{t('detailSpeaks')}</Txt>
            {host.languages.map((lang) => (
              <View key={lang} style={[styles.langPill, { backgroundColor: c.surface, borderColor: c.outline }]}>
                <Txt font="bodySemi" size={13} color={c.inkStrong}>{lang}</Txt>
              </View>
            ))}
          </View>
        )}
        <HostFacts extras={extras} />
      </View>
    </DetailSection>
  );
}

export function DriverSection({
  name,
  photo,
  verified,
  about,
  chips,
  extras,
}: {
  name: string;
  photo?: string;
  verified: boolean;
  about?: string;
  /** Car model, vehicle type and the like, as the driver gave them. */
  chips: string[];
  /** The driver's profile: languages, experience, video and social links. */
  extras?: Record<string, unknown>;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  return (
    <DetailSection tone="bg">
      <SectionHead label={t('detailMeetDriver')} title={t('detailMeetDriver')} />
      <View style={{}}>
        <PersonHead photo={photo} initial={(name.trim()[0] ?? '?').toUpperCase()} label={name} name={name} verified={verified} />
        {chips.length ? (
          <View style={[styles.tagRow, { marginTop: 12 }]}>
            {chips.map((chip) => (
              <View key={chip} style={styles.whiteChip}>
                <Txt font="bodyBold" size={12} color={c.inkStrong}>
                  {chip}
                </Txt>
              </View>
            ))}
          </View>
        ) : null}
        {about ? (
          <Txt size={17} lineHeight={27} color={c.inkStrong} style={{ marginTop: 24 }}>
            {about}
          </Txt>
        ) : null}
        <HostFacts extras={extras} />
      </View>
    </DetailSection>
  );
}

export function BestTimeSection({ bestTime }: { bestTime: string }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  return (
    <DetailSection tone="white">
      <SectionHead label={t('detailBestTime')} title={t('detailBestTime')} />
      <View style={[styles.factCard, { backgroundColor: c.page, borderRadius: radius.panel, padding: 32 }]}>
        <CalendarStar size={40} color={c.r} />
        <Txt font="displayBold" size={21} lineHeight={28} color={c.inkStrong} style={{ marginTop: 16 }}>
          {bestTime}
        </Txt>
      </View>
    </DetailSection>
  );
}

export type Route = { route: string; price: number; unit?: string };

export function RoutesSection({ routes }: { routes: Route[] }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  return (
    <DetailSection tone="mist">
      <SectionHead label={t('detailRoutesLabel')} title={t('detailRoutesTitle')} note={t('detailRoutesNote')} />
      <View style={{ gap: 12 }}>
        {routes.map((r, i) => (
          <View key={i} style={styles.card}>
            <Signpost size={22} color={c.r} />
            <Txt font="bodySemi" size={15} color={c.inkStrong} style={{ flex: 1 }}>
              {optionLabel(t, r.route)}
            </Txt>
            {r.price > 0 ? (
              <View style={{ alignItems: 'flex-end' }}>
                <Txt font="displayBlack" size={18} color={c.inkStrong}>
                  ₹{r.price}
                </Txt>
                {r.unit ? (
                  <Txt font="bodySemi" size={11} color={c.ink7}>
                    {r.unit === 'trip' ? t('detailPerTrip') : t('perDay')}
                  </Txt>
                ) : null}
              </View>
            ) : null}
          </View>
        ))}
      </View>
    </DetailSection>
  );
}

export function LocationSection({
  latitude,
  longitude,
  label,
  verified,
  spotted,
}: {
  latitude: number;
  longitude: number;
  label: string;
  verified?: boolean;
  /** Biodiversity: where it is most often seen, instead of a "where you'll be". */
  spotted?: string[];
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const isBio = spotted !== undefined;
  return (
    <DetailSection tone="bg">
      {isBio ? (
        <SectionHead label={t('detailSpotted')} title={t('detailSpotted')} note={t('detailSpottedNote')} />
      ) : (
        <SectionHead title={t('detailWhereTitle')} />
      )}
      <View style={{}}>
        <LocationCard latitude={latitude} longitude={longitude} label={label} verified={verified} />
        {isBio && spotted.length ? (
          <View style={styles.tagRow}>
            {spotted.map((s) => (
              <View key={s} style={styles.tag}>
                <Crosshair size={12} color={c.rPress} />
                <Txt font="bodySemi" size={12} color={c.rPress}>
                  {s}
                </Txt>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </DetailSection>
  );
}

/** The mist panel the Reserve and contact sections sit their actions in. */
export function ActionCard({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  return (
    <LinearGradient colors={[c.surface, c.soft]} style={[styles.actionCard, style]}>
      {children}
    </LinearGradient>
  );
}

/** Shops, cafés and events: call, WhatsApp, calendar, directions (ContactSection.tsx). */
export function ContactSection({
  title,
  note,
  canCall,
  callLabel,
  onCall,
  onWhatsApp,
  onCalendar,
  onDirections,
}: {
  title: string;
  note: string;
  canCall: boolean;
  callLabel: string;
  onCall: () => void;
  onWhatsApp: () => void;
  onCalendar?: () => void;
  onDirections: () => void;
}) {
  const { c } = useAg();
  const { t } = useI18n();
  return (
    <DetailSection tone="white">
      <SectionHead label={t('detailReserveLabel')} title={title} note={note} />
      <ActionCard style={{ gap: 12 }}>
        {canCall ? (
          <>
            <WideButton label={callLabel} Icon={Phone} onPress={onCall} background={c.r} />
            <WideButton label={t('whatsappProvider')} Icon={ChatCircle} onPress={onWhatsApp} background="#25D366" /* WhatsApp brand green */ />
          </>
        ) : (
          <Txt size={14} lineHeight={20} color={c.ink7}>
            {t('detailNoContact')}
          </Txt>
        )}
        {onCalendar ? (
          <WideButton label={t('addToCalendar')} Icon={CalendarStar} onPress={onCalendar} background={c.r} />
        ) : null}
        <WideButton label={t('getDirections')} Icon={NavigationArrow} onPress={onDirections} outline iconRight />
      </ActionCard>
    </DetailSection>
  );
}

function WideButton({
  label,
  Icon,
  onPress,
  background,
  outline,
  iconRight,
}: {
  label: string;
  Icon: typeof Phone;
  onPress: () => void;
  background?: string;
  outline?: boolean;
  /** Arrows always sit after the label; other icons (phone, chat, calendar) lead it. */
  iconRight?: boolean;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  // White on the filled ones: the accent, or WhatsApp's own green.
  const fg = outline ? c.inkStrong : '#FFFFFF';
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.wideBtn, outline ? styles.wideBtnOutline : { backgroundColor: background }]}
    >
      {iconRight ? null : <Icon size={18} color={fg} />}
      <Txt font="bodyBold" size={15} color={fg}>
        {label}
      </Txt>
      {iconRight ? <Icon size={18} color={fg} /> : null}
    </Touch>
  );
}

/** Reviews: the score, a write-a-review card, and every review (ReviewsSection.tsx). */
export function ReviewsSection({
  reviews,
  count,
  average,
  myUserId,
  signedIn = true,
  stayRequired = false,
  onWrite,
  onReportReview,
  onReportListing,
}: {
  reviews: ReviewDTO[];
  count: number;
  average: number;
  myUserId: string;
  /** Signed out: show the website's "Been here? Sign in…" prompt instead of the form. */
  signedIn?: boolean;
  /** A homestay, driver or guide the reader has not finished a booking with: a note, no form. */
  stayRequired?: boolean;
  onWrite: () => void;
  onReportReview: (r: ReviewDTO, name: string) => void;
  onReportListing: () => void;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  return (
    <DetailSection tone="bg">
      <SectionHead label={t('detailReviewsLabel')} title={t('detailReviewsTitle')} />
      {count > 0 ? (
        <View style={[styles.row, { marginTop: 16, gap: 10 }]}>
          <Stars value={average} size={22} />
          <Txt font="displayBold" size={18} color={c.inkStrong}>
            {average.toFixed(1)}
          </Txt>
          <Txt size={14} color={c.ink7}>
            {count} {count === 1 ? t('reviewOne') : t('reviews')}
          </Txt>
        </View>
      ) : null}

      {!signedIn ? (
        <ActionCard>
          <Txt size={14} color={c.ink7}>
            {t('reviewSignInPrompt')}
          </Txt>
          {/* Outlined, not filled: Book now stays the page's one strong action. */}
          <Button variant="std" label={t('reviewSignIn')} onPress={onWrite} style={{ marginTop: 14, alignSelf: 'flex-start' }} testID="review-signin" />
        </ActionCard>
      ) : stayRequired && !reviews.some((r) => r.user_id === myUserId) ? (
        // Same as the website: homestays, drivers and guides are reviewed by people who stayed,
        // rode or toured with them.
        <ActionCard>
          <Txt size={14} lineHeight={20} color={c.ink7} testID="review-stay-required">
            {t('reviewStayRequired')}
          </Txt>
        </ActionCard>
      ) : (
      <ActionCard>
        <Txt font="displayBold" size={18} color={c.inkStrong}>
          {reviews.some((r) => r.user_id === myUserId) ? t('b3RevUpdateTitle') : t('writeReview')}
        </Txt>
        <Touch accessibilityRole="button" accessibilityLabel={t('writeReview')} onPress={onWrite}>
          <View style={[styles.row, { marginTop: 14 }]}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Star key={n} size={26} color={c.outline} />
            ))}
          </View>
          <View style={styles.reviewPrompt}>
            <Txt size={14} color={c.inkFaint}>
              {t('detailReviewPrompt')}
            </Txt>
          </View>
        </Touch>
        <PrimaryButton label={reviews.some((r) => r.user_id === myUserId) ? t('b3RevUpdateCta') : t('detailPostReview')} onPress={onWrite} style={{ marginTop: 16, alignSelf: 'flex-start' }} />
      </ActionCard>
      )}

      {reviews.length === 0 ? (
        <Txt size={14} color={c.ink7} style={{ marginTop: 20 }}>
          {t('beFirstToReview')}
        </Txt>
      ) : null}
      <View style={{ marginTop: 24, gap: 16 }}>
        {reviews.map((r) => {
          const name = r.author_name || t('reviewAnonymous');
          return (
            <View key={r.id} style={styles.reviewCard}>
              <View style={styles.row}>
                <LinearGradient colors={[c.r, c.rPress]} style={styles.reviewAvatar}>
                  <Txt font="bodyBold" size={14} color="#FFFFFF" /* on the accent gradient */>
                    {name.trim().charAt(0).toUpperCase()}
                  </Txt>
                </LinearGradient>
                <View style={{ flex: 1, marginLeft: 4 }}>
                  <Txt font="bodyBold" size={14} color={c.inkStrong} numberOfLines={1}>
                    {name}
                  </Txt>
                  <Txt size={11} color={c.ink7}>
                    {new Date(r.created_at).toLocaleDateString('en-IN')}
                  </Txt>
                </View>
                <Stars value={r.rating} size={15} />
                {isApiEnabled() && r.user_id !== myUserId ? (
                  <Touch
                    accessibilityRole="button"
                    accessibilityLabel={`${t('reportReviewTitle')}: ${name}`}
                    hitSlop={10}
                    onPress={() => onReportReview(r, name)}
                    style={{ marginLeft: 10 }}
                  >
                    <Txt font="bodyBold" size={12} color={c.ink7}>
                      {t('reportReviewLink')}
                    </Txt>
                  </Touch>
                ) : null}
              </View>
              {r.comment ? (
                <Txt size={14} lineHeight={21} color={c.inkStrong} style={{ marginTop: 12 }}>
                  {r.comment}
                </Txt>
              ) : null}
              {r.photos && r.photos.length > 0 ? (
                <View style={styles.revPhotos} testID={`review-photos-${r.id}`}>
                  {r.photos.map((p, idx) => (
                    <Touch key={idx} accessibilityRole="imagebutton" accessibilityLabel={t('b3RevAttachment')}
                      onPress={() => void Linking.openURL(fixMediaUrl(p) || p).catch(() => {})} style={styles.revPhoto}>
                      <Image source={{ uri: fixMediaUrl(p) || p }} style={StyleSheet.absoluteFill} />
                    </Touch>
                  ))}
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
      {isApiEnabled() ? (
        <Touch accessibilityRole="button" onPress={onReportListing} style={{ marginTop: 14, alignSelf: 'flex-start', minHeight: touch, justifyContent: 'center' }}>
          <Txt font="bodyBold" size={12} color={c.ink7} style={{ textDecorationLine: 'underline' }}>
            {t('reportListingLink')}
          </Txt>
        </Touch>
      ) : null}
    </DetailSection>
  );
}

/* ── The book bar (.ag-bookbar) ──────────────────────────────────────────── */

/** The book bar in light mode (white on it is 16:1). */
const BAR_DARK = '#1E1C19';
/** Dark mode's bar: bright against the dark page. */
const BAR_BRIGHT = '#F3EFE7';

/** The website's fixed bar on item pages: "From" and the price on the left, the action on the right. */
export function StickyPriceCard({
  price,
  ctaLabel,
  onPress,
  disabled,
  warning,
  onShare,
  liked,
  onToggleSave,
}: {
  /** Omitted when the listing has no price: the bar then holds only the button. */
  price?: { amount: string; unit: string } | { text: string };
  ctaLabel: string;
  onPress: () => void;
  disabled?: boolean;
  warning?: string;
  /** Share and like sit before the button, in that order (left out when not given). */
  onShare?: () => void;
  liked?: boolean;
  onToggleSave?: () => void;
}) {
  const styles = useAgStyles(makeStyles);
  const { t } = useI18n();
  const { c, dark } = useAg();
  const barBottom = useBarBottom();
  // Edge to edge, the page's main action. Light mode: a dark bar, white text, a white Book now.
  // Dark mode: a bright bar, dark text, the accent Book now, so it still stands out from the page.
  const fg = dark ? BAR_DARK : '#FFFFFF';
  const soft = dark ? 'rgba(30,28,25,0.7)' : 'rgba(255,255,255,0.72)';
  const chip = { bg: dark ? 'rgba(30,28,25,0.08)' : 'rgba(255,255,255,0.14)', fg };
  return (
    <View style={[styles.sticky, { backgroundColor: dark ? BAR_BRIGHT : BAR_DARK, paddingBottom: barBottom + 28 }]} testID="book-bar">
      {price ? (
        <View style={{ flex: 1, minWidth: 0 }}>
          <AgText variant="hint" color={soft}>{t('detailFrom')}</AgText>
          {'text' in price ? (
            <AgText variant="lead" color={fg} numberOfLines={1}>{price.text}</AgText>
          ) : onShare || onToggleSave ? (
            // With share and like beside it, the unit gets its own line so neither is cut short.
            <>
              <AgText variant="price" color={fg} numberOfLines={1}>{price.amount}</AgText>
              <AgText variant="hint" color={soft} numberOfLines={1} style={{ fontSize: 11, lineHeight: 15 }}>{price.unit}</AgText>
            </>
          ) : (
            <AgText variant="price" color={fg} numberOfLines={1}>
              {price.amount}
              <AgText variant="hint" color={soft}> {price.unit}</AgText>
            </AgText>
          )}
          {warning ? <AgText variant="error" color={dark ? c.fail : '#FFB4A8'}>{warning}</AgText> : null}
        </View>
      ) : (
        <View style={{ flex: 1 }} />
      )}
      {onShare ? (
        <IconButton label={t('detailShare')} colors={chip} icon={<Icon name="share" size={18} color={fg} />} onPress={onShare} testID="book-bar-share" />
      ) : null}
      {onToggleSave ? (
        <IconButton label={liked ? t('unsaveStay') : t('saveStay')} colors={chip}
          icon={<Icon name="heart" size={18} color={liked ? (dark ? c.fail : '#FF8A80') : fg} />} onPress={onToggleSave} testID="book-bar-like" />
      ) : null}
      {/* White on the dark capsule; narrower when share and like are beside it, so the price keeps its room. */}
      <Button variant={dark ? 'primary' : 'inverse'} go size={onShare || onToggleSave ? 'sm' : undefined} label={ctaLabel} onPress={onPress} disabled={disabled}
        style={[{ alignSelf: 'flex-end' }, onShare || onToggleSave ? null : { minWidth: 170 }]} testID="book-bar-cta" />
    </View>
  );
}

/** "Get directions" on its own, for listings with nothing to book or price (spots, nature). */
export function StickyDirections({ onPress }: { onPress: () => void }) {
  const styles = useAgStyles(makeStyles);
  const { t } = useI18n();
  const { c } = useAg();
  const barBottom = useBarBottom();
  return (
    <View style={[styles.sticky, { backgroundColor: `${c.creme}F5`, borderTopColor: c.warmline, paddingBottom: barBottom + 28 }]}>
      <Button variant="primary" go block center icon="pin" label={t('getDirections')} onPress={onPress} style={{ flex: 1 }} />
    </View>
  );
}

/* ── What hosts fill in on their business profile (backend lib/hostProfile.ts) ── */

const SOCIAL_LINKS = [
  { key: 'instagram', Icon: InstagramLogo, href: (v: string) => (/^https?:/i.test(v) ? v : `https://instagram.com/${v.replace(/^@/, '')}`) },
  { key: 'facebook', Icon: FacebookLogo, href: (v: string) => (/^https?:/i.test(v) ? v : `https://facebook.com/${v}`) },
  { key: 'youtube', Icon: YoutubeLogo, href: (v: string) => (/^https?:/i.test(v) ? v : `https://youtube.com/${v}`) },
  { key: 'website', Icon: Globe, href: (v: string) => (/^https?:/i.test(v) ? v : `https://${v}`) },
] as const;

/** Languages, years of experience, an intro video and social links, as one block of facts. */
export function HostFacts({ extras }: { extras?: Record<string, unknown> }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const e = extras ?? {};
  const languages = Array.isArray(e.languages) ? (e.languages as string[]) : [];
  const years = Number(e.experience_years);
  const social = (e.social && typeof e.social === 'object' ? e.social : {}) as Record<string, string>;
  const links = SOCIAL_LINKS.filter((s) => typeof social[s.key] === 'string' && social[s.key]);
  const video = typeof e.intro_video === 'string' ? e.intro_video : '';
  if (!languages.length && !(years > 0) && !links.length && !video) return null;
  return (
    <View style={{ marginTop: 20, gap: 12 }} testID="host-facts">
      {languages.length ? (
        <View style={[styles.row, { alignItems: 'flex-start' }]}>
          <Translate size={18} color={c.r} />
          <Txt size={15} color={c.ink7} style={{ flex: 1 }}>
            {t('detailSpeaks')}: {languages.join(', ')}
          </Txt>
        </View>
      ) : null}
      {years > 0 ? (
        <View style={styles.row}>
          <Medal size={18} color={c.r} />
          <Txt size={15} color={c.ink7}>
            {t(years === 1 ? 'profileExperienceOne' : 'profileExperience', { count: years })}
          </Txt>
        </View>
      ) : null}
      {video && isVideoFile(video) ? <IntroVideo uri={fixMediaUrl(video)} /> : null}
      {(video && !isVideoFile(video)) || links.length ? (
        <View style={[styles.row, { flexWrap: 'wrap', gap: 8 }]}>
          {video && !isVideoFile(video) ? (
            <Touch accessibilityRole="link" onPress={() => void Linking.openURL(video)} style={styles.factPill}>
              <Txt font="bodyBold" size={13} color={c.inkStrong}>
                {t('profileWatchIntro')}
              </Txt>
              <PlayCircle size={16} color={c.r} />
            </Touch>
          ) : null}
          {links.map(({ key, Icon, href }) => (
            <Touch key={key} accessibilityRole="link" accessibilityLabel={key} onPress={() => void Linking.openURL(href(social[key]))} style={styles.socialBtn}>
              <Icon size={18} color={c.inkStrong} />
            </Touch>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const GUIDE_TYPE_KEYS: Record<string, StringKey> = {
  trekking: 'guideTypeTrekking', heritage: 'guideTypeHeritage', nature: 'guideTypeNature', birding: 'guideTypeBirding',
  tea: 'guideTypeTea', cultural: 'guideTypeCultural', city: 'guideTypeCity', photography: 'guideTypePhotography',
};
const SEASON_KEYS: Record<string, StringKey> = {
  spring: 'seasonSpring', summer: 'seasonSummer', monsoon: 'seasonMonsoon', autumn: 'seasonAutumn', winter: 'seasonWinter',
};
const UNIT_KEYS: Record<string, StringKey> = {
  day: 'unitDay', trip: 'unitTrip', hour: 'unitHour', person: 'unitPerson', night: 'unitNight', head: 'unitHead', meal: 'unitMeal',
  plate: 'unitPlate', item: 'unitItem', cup: 'unitCup', piece: 'unitPiece', kg: 'unitKg', gram: 'unitGram', litre: 'unitLitre',
  pack: 'unitPack', dozen: 'unitDozen',
};
export const guideTypeKey = (g: string): StringKey | undefined => GUIDE_TYPE_KEYS[g];
export const seasonKey = (s: string): StringKey | undefined => SEASON_KEYS[s];
export const unitKey = (u: string): StringKey => UNIT_KEYS[u] ?? 'unitDay';

/** "Meet your guide": portrait, name, the kinds of guiding they do, seasons and the facts. */
export function GuideSection({ name, photo, verified, extras }: { name: string; photo?: string; verified: boolean; extras?: Record<string, unknown> }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const e = extras ?? {};
  const types = (Array.isArray(e.guide_types) ? (e.guide_types as string[]) : []).map((g) => (GUIDE_TYPE_KEYS[g] ? t(GUIDE_TYPE_KEYS[g]) : g));
  const age = Number(e.age);
  const gender = typeof e.gender === 'string' ? e.gender : '';
  const chips = [
    ...types,
    ...(age > 0 ? [t('profileAge', { count: age })] : []),
    ...(gender ? [t(gender === 'male' ? 'genderMale' : gender === 'female' ? 'genderFemale' : 'genderOther')] : []),
  ];
  const seasons = (Array.isArray(e.seasons) ? (e.seasons as string[]) : []).map((s) => (SEASON_KEYS[s] ? t(SEASON_KEYS[s]) : s));
  const bio = typeof e.host_bio === 'string' ? e.host_bio : '';
  return (
    <DetailSection tone="bg">
      <SectionHead label={t('detailMeetGuide')} title={t('detailMeetGuide')} />
      <View style={{}} testID="detail-guide">
        <PersonHead photo={photo} initial={(name.trim()[0] ?? '?').toUpperCase()} label={name} name={name} verified={verified} />
        {chips.length ? (
          <View style={[styles.tagRow, { marginTop: 12 }]}>
            {chips.map((chip) => (
              <View key={chip} style={styles.whiteChip}>
                <Txt font="bodyBold" size={12} color={c.inkStrong}>
                  {chip}
                </Txt>
              </View>
            ))}
          </View>
        ) : null}
        {bio ? (
          <Txt size={17} lineHeight={27} color={c.inkStrong} style={{ marginTop: 24 }}>
            {bio}
          </Txt>
        ) : null}
        {seasons.length ? (
          <View style={[styles.row, { marginTop: 16 }]}>
            <CalendarBlank size={18} color={c.r} />
            <Txt size={15} color={c.ink7} style={{ flex: 1 }}>
              {t('profileSeasons')}: {seasons.join(', ')}
            </Txt>
          </View>
        ) : null}
        <HostFacts extras={e} />
      </View>
    </DetailSection>
  );
}

export type Priced = { name: string; price: number; unit?: string; photo?: string };

function PriceRows({ rows, Icon, fallbackUnit }: { rows: Priced[]; Icon: typeof Phone; fallbackUnit: string }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  return (
    <View style={{ gap: 12 }}>
      {rows.map((r, i) => (
        <View key={i} style={styles.card}>
          {r.photo ? (
            <Image source={{ uri: fixMediaUrl(r.photo) }} style={{ width: 56, height: 56, borderRadius: 12, backgroundColor: c.soft }} />
          ) : (
            <Icon size={22} color={c.r} />
          )}
          <Txt font="bodySemi" size={15} color={c.inkStrong} style={{ flex: 1 }}>
            {r.name}
          </Txt>
          {r.price > 0 ? (
            <View style={{ alignItems: 'flex-end' }}>
              <Txt font="displayBlack" size={18} color={c.inkStrong}>
                ₹{r.price.toLocaleString('en-IN')}
              </Txt>
              <Txt font="bodySemi" size={11} color={c.ink7}>
                {t(unitKey(r.unit || fallbackUnit))}
              </Txt>
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
}

/** A guide's services, each with its charge. */
export function ServicesSection({ services }: { services: Priced[] }) {
  const { t } = useI18n();
  if (!services.length) return null;
  return (
    <DetailSection tone="mist">
      <SectionHead label={t('detailServicesLabel')} title={t('detailServicesTitle')} note={t('detailServicesNote')} />
      <View style={{}} testID="detail-services">
        <PriceRows rows={services} Icon={Compass} fallbackUnit="day" />
      </View>
    </DetailSection>
  );
}

/** The label of one thing a room has (lib/roomFit.ts roomSpecKeys): "Double bed", "Attached bathroom", "Breakfast included". */
const ROOM_SPEC: Record<string, StringKey> = {
  bed_double: 'bkRoomBedDouble', bed_twin: 'bkRoomBedTwin', bed_single: 'bkRoomBedSingle', bed_family: 'bkRoomBedFamily',
  bath_attached: 'bkRoomBathAttached', bath_shared: 'bkRoomBathShared',
  food_none: 'bkRoomFoodNone', food_breakfast: 'bkRoomFoodBreakfast', food_all: 'bkRoomFoodAll',
};

/**
 * A homestay's rooms and food, each with its charge, as the website's profileSections.tsx
 * RoomsFoodSection: each room says what it sleeps and how many more fit on an extra mattress (and
 * for how much), what it has (bed, bathroom, food), whether it is full, and per person a night or per
 * night; its cover opens all its photos.
 */
export function RoomsFoodSection({ rooms, meals }: { rooms: Room[]; meals: Priced[] }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  // The room whose photos are open in the viewer (each room has up to 4, lib/roomFit.ts roomPhotos).
  const [zoom, setZoom] = React.useState<{ name: string; photos: string[] } | null>(null);
  if (!rooms.length && !meals.length) return null;
  return (
    <DetailSection tone="mist">
      <SectionHead title={meals.length && !rooms.length ? t('profileMeals') : t('bkRooms')} />
      <View style={{ gap: 24 }} testID="detail-rooms">
        {rooms.length ? (
          <View style={{ gap: 12 }}>
            {rooms.map((r, i) => {
              const size = Number(r.occ || (r as { capacity?: number }).capacity);
              // "2 people · +1 on extra mattress (₹400)": what the room sleeps and how many more fit.
              const fit = roomFit(r);
              const extra = fit.extraBeds > 0
                ? ` · ${t(fit.extraBeds === 1 ? 'bkExtraMattress1' : 'bkExtraMattress', { count: fit.extraBeds })}${fit.extraBedPrice > 0 ? ` (₹${fit.extraBedPrice.toLocaleString('en-IN')})` : ''}`
                : '';
              // Then what the room has: "Double bed · Attached bathroom · Breakfast included".
              const sizeText = [size > 0 ? `${size} ${t('bkPpl')}${extra}` : '', ...roomSpecKeys(r).map((k) => (ROOM_SPEC[k] ? t(ROOM_SPEC[k]) : ''))]
                .filter(Boolean).join(' · ');
              const photos = roomPhotos(r).map((u) => fixMediaUrl(u) || u);
              const price = Number(r.price) || 0;
              return (
                <View key={i} style={styles.card} testID={`detail-room-${i}`}>
                  {photos.length ? (
                    <Touch accessibilityRole="button" onPress={() => setZoom({ name: r.name, photos })}
                      accessibilityLabel={t(photos.length === 1 ? 'bkSeeRoomPhoto1' : 'bkSeeRoomPhotos', { count: photos.length, room: r.name })}>
                      <Image source={{ uri: photos[0] }} style={{ width: 56, height: 56, borderRadius: 12, backgroundColor: c.soft }} />
                      {photos.length > 1 ? (
                        <View style={[styles.photoCount, { backgroundColor: c.inkStrong }]}>
                          <AgText variant="tag" color={c.surface}>{photos.length}</AgText>
                        </View>
                      ) : null}
                    </Touch>
                  ) : (
                    <Bed size={22} color={c.r} />
                  )}
                  <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                    <Txt font="bodySemi" size={15} color={c.inkStrong}>{r.name}</Txt>
                    {/* A room the host has let outside the app is shown, marked full (lib/roomFit.ts roomOpen). */}
                    {!roomOpen(r) ? <Status testID="detail-room-full">{t('bkRoomFull')}</Status> : null}
                    {sizeText ? <AgText variant="small" style={{ fontSize: 13, lineHeight: 18 }}>{sizeText}</AgText> : null}
                  </View>
                  {price > 0 ? (
                    <View style={{ alignItems: 'flex-end' }}>
                      <Txt font="displayBlack" size={18} color={c.inkStrong}>₹{price.toLocaleString('en-IN')}</Txt>
                      <Txt font="bodySemi" size={11} color={c.ink7}>{roomPerPerson(r) ? t('bkUnitPersonNight') : t('unitNight')}</Txt>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        ) : null}
        {meals.length ? (
          <View>
            {rooms.length ? (
              <Txt font="bodyBold" size={11} color={c.ink7} letterSpacing={1.6} style={{ marginBottom: 10 }}>
                {t('profileMeals').toUpperCase()}
              </Txt>
            ) : null}
            <PriceRows rows={meals} Icon={ForkKnife} fallbackUnit="meal" />
          </View>
        ) : null}
      </View>
      <PhotoZoom photos={zoom?.photos ?? []} at={zoom ? 0 : null} title={zoom?.name ?? ''} onClose={() => setZoom(null)} />
    </DetailSection>
  );
}

/**
 * "Meet the owner" for a cafe or a shop: only what the owner filled in on their business profile
 * (no stand-in story), with languages, experience, the intro video and social links. Same as the
 * website's OwnerSection.
 */
export function OwnerSection({ title, verified, extras }: { title: string; verified: boolean; extras?: Record<string, unknown> }) {
  const { c } = useAg();
  const { t } = useI18n();
  const e = extras ?? {};
  const name = typeof e.host_name === 'string' ? e.host_name : '';
  const bio = typeof e.host_bio === 'string' ? e.host_bio : '';
  const avatar = typeof e.host_avatar === 'string' ? e.host_avatar : '';
  const has = name || bio || avatar || e.intro_video || (Array.isArray(e.languages) && e.languages.length) || Number(e.experience_years) > 0;
  if (!has) return null;
  return (
    <DetailSection tone="bg">
      <SectionHead label={t('detailOwnerLabel')} title={t('detailOwnerTitle')} />
      <View style={{}} testID="detail-owner">
        <PersonHead photo={avatar ? fixMediaUrl(avatar) : undefined} initial={((name || title).trim()[0] ?? '?').toUpperCase()} label={name || title} name={name} verified={verified} />
        {bio ? (
          <Txt size={17} lineHeight={27} color={c.inkStrong} style={{ marginTop: 24 }}>
            {bio}
          </Txt>
        ) : null}
        <HostFacts extras={e} />
      </View>
    </DetailSection>
  );
}

/** A cafe's menu or a shop's goods, each with its price, and whether they deliver. */
export function PriceListSection({
  kind,
  rows,
  homeDelivery,
  capacity = 0,
  shopKind,
}: {
  kind: 'menu' | 'goods';
  rows: Priced[];
  homeDelivery?: boolean;
  capacity?: number;
  shopKind?: string;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  if (!rows.length && !homeDelivery && !(capacity > 0)) return null;
  const menu = kind === 'menu';
  return (
    <DetailSection tone="mist">
      <SectionHead
        label={t(menu ? 'detailMenuLabel' : 'detailGoodsLabel')}
        title={t(menu ? 'detailMenuTitle' : 'detailGoodsTitle')}
        note={t(menu ? 'detailMenuNote' : 'detailGoodsNote')}
      />
      <View style={{ gap: 24 }} testID={`detail-${kind}`}>
        {shopKind ? (
          <View style={[styles.whiteChip, { alignSelf: 'flex-start' }]} testID="detail-shop-kind">
            <Txt font="bodyBold" size={12} color={c.inkStrong}>
              {shopKind}
            </Txt>
          </View>
        ) : null}
        {rows.length ? <PriceRows rows={rows} Icon={menu ? ForkKnife : Storefront} fallbackUnit={menu ? 'plate' : 'item'} /> : null}
        {homeDelivery ? (
          <View style={styles.row} testID="detail-home-delivery">
            <Moped size={18} color={c.r} />
            <Txt size={15} color={c.ink7}>
              {t(menu ? 'profileHomeDeliveryOn' : 'profileHomeDeliveryShop')}
            </Txt>
          </View>
        ) : null}
        {capacity > 0 ? (
          <View style={styles.row} testID="detail-capacity">
            <UsersThree size={18} color={c.r} />
            <Txt size={15} color={c.ink7}>
              {t(menu ? 'profileCapacityCafe' : 'profileCapacityShop', { count: capacity })}
            </Txt>
          </View>
        ) : null}
      </View>
    </DetailSection>
  );
}

/** The drivers a homestay recommends, each opening the driver's own page. */
/** Within 40 km of the place, nearest first (the website's nearbyFor). */
const NEAR_KM = 40;

/**
 * The listings of a type that "Nearby" rows measure from, shared for two minutes: each listing page
 * downloaded 60 of them per row, again on every listing opened. (A server-side distance filter would
 * shrink this to the four shown; until then, one download serves every page in a browse.)
 */
const NEARBY_FRESH_MS = 120_000;
const nearbyPool = new Map<string, { at: number; items: Promise<ListingDTO[]> }>();
function nearbyListings(type: string): Promise<ListingDTO[]> {
  const hit = nearbyPool.get(type);
  if (hit && Date.now() - hit.at < NEARBY_FRESH_MS) return hit.items;
  const items = listListings({ type, limit: 60 });
  nearbyPool.set(type, { at: Date.now(), items });
  items.catch(() => nearbyPool.delete(type));
  return items;
}

function useNearby(type: string, from: { lat: number; lng: number } | null) {
  const [rows, setRows] = React.useState<{ item: ListingDTO; km: number; approx: boolean }[] | null>(null);
  React.useEffect(() => {
    if (!from) {
      setRows([]);
      return undefined;
    }
    let cancelled = false;
    nearbyListings(type)
      .then((items) => {
        const near = items
          .filter((l) => l.extras?.available !== false)
          .map((l) => ({ item: l, d: distanceTo(from, l) }))
          .filter((r): r is { item: ListingDTO; d: { km: number; approx: boolean } } => !!r.d && r.d.km <= NEAR_KM)
          .sort((a, b) => a.d.km - b.d.km)
          .slice(0, 4)
          .map((r) => ({ item: r.item, km: r.d.km, approx: r.d.approx }));
        if (!cancelled) setRows(near);
      })
      .catch(() => {
        if (!cancelled) setRows([]);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the pin
  }, [type, from?.lat, from?.lng]);
  return rows;
}

function NearRow({ type, label, title, from }: { type: string; label: string; title: string; from: { lat: number; lng: number } }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const router = useRouter();
  const rows = useNearby(type, from);
  if (rows === null) return null;
  return (
    <DetailSection tone="white">
      <SectionHead label={label} title={title} />
      {rows.length ? (
        <View style={{ gap: 12 }}>
          {rows.map((r) => (
            <Touch
              key={r.item.id}
              accessibilityRole="button"
              onPress={() => router.push(`/listing/${r.item.id}` as never)}
              style={styles.card}
              testID={`detail-near-${type}-${r.item.id}`}
            >
              <Photo uri={r.item.image || undefined} label={r.item.title} height={56} width={56} radius={radius.input} />
              <View style={{ flex: 1 }}>
                <Txt font="bodyBold" size={15} color={c.inkStrong} numberOfLines={1}>
                  {r.item.title}
                </Txt>
                <Txt size={13} color={c.ink7} numberOfLines={1}>
                  {r.item.location} · {kmLabel({ km: r.km, approx: r.approx })}
                </Txt>
              </View>
              <Icon name="arrowne" size={16} color={c.r} />
            </Touch>
          ))}
        </View>
      ) : (
        <Txt size={13} color={c.ink7}>
          {t('bkNothingNear')}
        </Txt>
      )}
    </DetailSection>
  );
}

/**
 * A place to visit leads on to the rest of the trip: stays and drivers within 40 km of its pin
 * (prototype nearbyFor: "Stay nearby", "Drivers nearby").
 */
export function NearbySection({ item }: { item: ListingDTO }) {
  const { t } = useI18n();
  const pin =
    item.latitude != null && item.longitude != null
      ? { lat: Number(item.latitude), lng: Number(item.longitude) }
      : placeFor(`${item.title} ${item.location}`);
  return (
    <View style={{ gap: 12 }} testID="detail-getting-there">
      {pin ? <NearRow type="homestay" label={t('bkStayNear')} title={t('bkStays')} from={pin} /> : null}
      {pin ? <NearRow type="driver" label={t('bkRideNear')} title={t('bkCars')} from={pin} /> : null}
    </View>
  );
}

export function RecommendedDriversSection({ ids }: { ids: string[] }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const router = useRouter();
  const [drivers, setDrivers] = React.useState<ListingDTO[]>([]);
  const key = ids.join(',');
  React.useEffect(() => {
    let cancelled = false;
    Promise.all(ids.slice(0, 10).map((id) => getListing(id).catch(() => null))).then((rows) => {
      if (!cancelled) setDrivers(rows.filter((d): d is ListingDTO => !!d && d.type === 'driver'));
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the ids' contents
  }, [key]);
  if (!drivers.length) return null;
  return (
    <DetailSection tone="white">
      <SectionHead label={t('detailRecommendedLabel')} title={t('detailRecommendedTitle')} note={t('detailRecommendedNote')} />
      <View style={{ gap: 12 }}>
        {drivers.map((d) => (
          <Touch key={d.id} accessibilityRole="button" onPress={() => router.push(`/listing/${d.id}` as never)} style={styles.card}>
            <Photo uri={d.image || undefined} label={d.title} height={56} width={56} radius={radius.input} />
            <View style={{ flex: 1 }}>
              <Txt font="bodyBold" size={15} color={c.inkStrong} numberOfLines={1}>
                {d.title}
              </Txt>
              <Txt size={13} color={c.ink7} numberOfLines={1}>
                {d.location}
              </Txt>
            </View>
            <Car size={18} color={c.r} />
          </Touch>
        ))}
      </View>
    </DetailSection>
  );
}

/** Shown in place of booking when a host has switched availability off, or every room is full. */
export function UnavailableNotice({ roomsFull }: { roomsFull?: boolean } = {}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  return (
    <View style={styles.factCard} testID="host-unavailable">
      <Txt font="bodyBold" size={15} color={c.inkStrong}>
        {t('detailUnavailableTitle')}
      </Txt>
      <Txt size={14} lineHeight={20} color={c.ink7} style={{ marginTop: 4 }}>
        {roomsFull ? t('bkRoomsFullBody') : t('detailUnavailableBody')}
      </Txt>
    </View>
  );
}

/** The website's "Not live yet" box (ListingDetail.tsx): only the host sees a listing that is not public yet. */
export function NotLiveNotice() {
  const { t } = useI18n();
  return (
    <View style={{ marginHorizontal: 16 }}>
      <Box flat style={{ gap: 8, paddingVertical: 12 }} testID="listing-not-live">
        <Status style={{ alignSelf: 'flex-start' }}>{t('b3NotLiveTag')}</Status>
        <AgText variant="small">{t('b3NotLiveBody')}</AgText>
      </Box>
    </View>
  );
}

/** A tourist spot's Wikimedia photo credit (CC BY / BY-SA asks for the author), linked to its source. */
export function PhotoCredit({ credit, source }: { credit: string; source?: string }) {
  const { c } = useAg();
  const { t } = useI18n();
  const link = source && /^https?:\/\//i.test(source) ? source : '';
  return (
    <View style={{ marginHorizontal: 16, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 }} testID="detail-photo-credit">
      <AgText variant="small">{t('b3PhotoCredit')}:</AgText>
      {link ? (
        <Touch accessibilityRole="link" onPress={() => void Linking.openURL(link).catch(() => {})} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <AgText variant="small" color={c.inkStrong} style={{ fontFamily: 'NotoSans_500Medium' }}>{credit}</AgText>
          <Icon name="arrowne" size={14} color={c.r} />
        </Touch>
      ) : (
        <AgText variant="small">{credit}</AgText>
      )}
    </View>
  );
}

/** The entry ticket box of a place to visit (website sections.tsx TicketBox, prototype .tktbox). */
export function TicketBox({ price, entryFee }: { price: number; entryFee?: string }) {
  const { c } = useAg();
  const { t } = useI18n();
  const paid = price > 0 || !!entryFee;
  const head = price > 0
    ? `${t('agStickTicket')} ₹${price.toLocaleString('en-IN')} ${t('unitPerson')}`
    : entryFee ? `${t('agStickTicket')}: ${entryFee}` : t('agFreeEntry');
  return (
    <View style={{ marginHorizontal: 16 }} testID="detail-fact-entry_fee">
      <Box style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: c.soft }}>
            <Icon name="t_trip" size={22} color={c.r} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <AgText variant="lead">{head}</AgText>
            <AgText variant="small">{paid ? t('b3TktGate') : t('b3TktFree')}</AgText>
          </View>
        </View>
        <AgText variant="small">{t('b3NoBookSpot')}</AgText>
      </Box>
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  revPhotos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  revPhoto: { width: 80, height: 80, borderRadius: 12, overflow: 'hidden', backgroundColor: c.soft },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  factPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: c.hairline,
    backgroundColor: c.surface,
    minHeight: touch,
  },
  socialBtn: {
    width: touch,
    height: touch,
    borderRadius: touch / 2,
    borderWidth: 1,
    borderColor: c.hairline,
    backgroundColor: c.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },

  heroTop: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  heroContent: { position: 'absolute', left: 16, right: 16, bottom: 104, alignItems: 'flex-start' },
  heroTitle: { marginTop: 18, letterSpacing: -1 },
  heroBadges: { marginTop: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  heroMeta: { marginTop: 18, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 24, rowGap: 8 },

  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 24 },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: c.soft,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  langPill: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, borderWidth: 1 },
  whiteChip: {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.hairline,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  photoBorder: { borderWidth: 1, borderColor: c.hairline },
  photoCount: { position: 'absolute', right: -4, bottom: -4, minWidth: 20, height: 20, paddingHorizontal: 4, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 20,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.hairline,
    borderRadius: radius.card,
  },
  factCard: { padding: 24, backgroundColor: c.surface, borderWidth: 1, borderColor: c.hairline, borderRadius: radius.card },
  galleryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  avatar: { width: 88, height: 88, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  avatarRing: { borderWidth: 3, borderColor: c.surface, ...shadow.card },
  // What this place offers: three equal tiles a row (31.5% each, the gaps between).
  offerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  offerTile: { width: '31.6%', minHeight: 84, alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, paddingHorizontal: 6, borderRadius: 14, borderWidth: 1 },
  actionCard: { padding: 16, borderRadius: 18, borderWidth: 1, borderColor: c.hairline },
  wideBtn: {
    minHeight: 50,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  wideBtnOutline: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.hairline },
  reviewPrompt: {
    marginTop: 14,
    minHeight: 80,
    padding: 14,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.hairline,
    borderRadius: radius.input,
  },
  reviewCard: { padding: 16, backgroundColor: c.surface, borderWidth: 1, borderColor: c.hairline, borderRadius: radius.card },
  reviewAvatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },

  stickyWrap: { position: 'absolute', left: 0, right: 0 },
  // Flat and edge to edge, taller (16 above and below), with a gap under it for the floating tab bar.
  // Like and Book now sit on the bottom line, level with the price's last line.
  sticky: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 16, paddingTop: 16 },
  hero: { width: '100%', aspectRatio: 16 / 10, minHeight: 200, borderRadius: 20, overflow: 'hidden' },
  thumb: { width: 64, height: 48, borderRadius: 10, borderWidth: 2, overflow: 'hidden' },
  heroCount: { position: 'absolute', top: 12, right: 12, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.5)' },
  heroDots: { position: 'absolute', bottom: 12, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  heroDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.6)' },
  memberTag: { gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  zoomClose: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.16)' /* on the black photo viewer */ },
  stickyDirections: {
    minHeight: 50,
    borderRadius: radius.pill,
    backgroundColor: c.r,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...shadow.card,
  },
});

/** Room under the book bar's content: clears the floating tab bar (or the phone's home bar). */
function useBarBottom(): number {
  const insets = useSafeAreaInsets();
  return Math.max(useNavClearance(), insets.bottom);
}
