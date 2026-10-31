import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  CalendarStar,
  ChatCircle,
  Clock,
  Compass,
  Crosshair,
  Heart,
  MapPin,
  Mountains,
  NavigationArrow,
  Phone,
  SealCheck,
  ShareNetwork,
  Signpost,
  Star,
  Tag,
  Ticket,
  Translate,
} from 'phosphor-react-native';
import React from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ReviewDTO } from '@/api/types';
import { isApiEnabled } from '@/api/client';
import { useI18n } from '@/i18n';
import type { Host, Offer } from '@/lib/listingMeta';
import { colors, radius, shadow } from '@/theme';
import { LocationCard } from './LocationCard';
import { Photo } from './Photo';
import { Txt } from './Txt';
import { PrimaryButton, Touch } from './ui';
import { useNavClearance } from './useNavClearance';

/**
 * The website's listing detail page (frontend/src/components/listing-detail), rebuilt for the
 * app so every listing type reads the same in both: a full-height photo hero, then one section
 * per topic with the website's headings, backgrounds and order, and the floating price card.
 * Screens choose which sections a type gets, exactly as ListingDetail.tsx does.
 */

/* ── Section primitives (listing-detail/primitives.tsx) ──────────────────── */

const SECTION_BG = { bg: colors.bg, white: colors.surface, mist: colors.mist } as const;
export type SectionTone = keyof typeof SECTION_BG;

export function DetailSection({ tone, children }: { tone: SectionTone; children: React.ReactNode }) {
  return <View style={[styles.section, { backgroundColor: SECTION_BG[tone] }]}>{children}</View>;
}

export function SectionHead({ label, title, note }: { label?: string; title: string; note?: string }) {
  return (
    <View>
      {label ? (
        <Txt font="bodyBold" size={11} color={colors.inkSoft} letterSpacing={1.6} style={{ marginBottom: 12 }}>
          {label.toUpperCase()}
        </Txt>
      ) : null}
      <Txt font="displayBlack" size={28} lineHeight={33} color={colors.ink} style={{ letterSpacing: -0.4 }}>
        {title}
      </Txt>
      {note ? (
        <Txt size={15} lineHeight={22} color={colors.inkSoft} style={{ marginTop: 10 }}>
          {note}
        </Txt>
      ) : null}
    </View>
  );
}

export function Stars({ value, size }: { value: number; size: number }) {
  return (
    <View style={[styles.row, { gap: 2 }]}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} weight="fill" color={n <= Math.round(value) ? colors.gold : colors.borderStrong} />
      ))}
    </View>
  );
}

/** The detail page's own layout: scrolling sections, with the floating card pinned over them. */
export function DetailPage({ children, sticky }: { children: React.ReactNode; sticky?: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  // Above the bottom tab bar on a phone, as the website's card sits above its bottom nav.
  const navClear = useNavClearance();
  const bottom = Math.max(navClear, insets.bottom) + 8;
  return (
    <>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: bottom + 90 }}>
        {children}
      </ScrollView>
      {sticky ? <View style={[styles.stickyWrap, { bottom }]}>{sticky}</View> : null}
    </>
  );
}

/** Keeps section content readable on a tablet, full width on a phone. */
export function DetailBody({ children }: { children: React.ReactNode }) {
  const { width } = useWindowDimensions();
  return <View style={{ width: Math.min(width, 760), alignSelf: 'center' }}>{children}</View>;
}

/* ── Hero (DetailHero.tsx) ───────────────────────────────────────────────── */

export function DetailHero({
  photos,
  title,
  category,
  location,
  price,
  verified,
  liked,
  onToggleSave,
  onShare,
  fallbackRoute,
}: {
  photos: string[];
  title: string;
  category: string;
  location?: string;
  /** e.g. "₹1,800 /head" or "₹200 onwards"; omitted when there is no price. */
  price?: { amount: string; unit: string };
  verified?: boolean;
  liked: boolean;
  onToggleSave: () => void;
  onShare: () => void;
  fallbackRoute: string;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [index, setIndex] = React.useState(0);
  const heroHeight = Math.round(height * 0.86);

  return (
    <View style={{ height: heroHeight, backgroundColor: colors.mist }}>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / Math.max(1, width)))}
      >
        {(photos.length ? photos : [undefined]).map((uri, i) => (
          <Photo
            key={uri ?? 'none'}
            uri={uri}
            label={i === 0 ? title : t('photoOf', { n: i + 1, total: photos.length })}
            height={heroHeight}
            width={width}
          />
        ))}
      </ScrollView>
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(0,0,0,0.45)', 'rgba(0,0,0,0.40)', 'rgba(0,0,0,0.85)']}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />

      <View style={[styles.heroTop, { top: insets.top + 12 }]}>
        <Touch
          accessibilityRole="button"
          accessibilityLabel={t('detailBack')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace(fallbackRoute as never))}
          style={styles.heroBtn}
        >
          <ArrowLeft size={18} color={colors.ink} />
        </Touch>
        <View style={styles.row}>
          <Touch
            accessibilityRole="button"
            accessibilityState={{ selected: liked }}
            accessibilityLabel={liked ? t('unsaveStay') : t('saveStay')}
            onPress={onToggleSave}
            style={styles.heroBtn}
          >
            <Heart size={18} weight={liked ? 'fill' : 'regular'} color={liked ? colors.flag : colors.ink} />
          </Touch>
          <Touch accessibilityRole="button" accessibilityLabel={t('detailShare')} onPress={onShare} style={styles.heroBtn}>
            <ShareNetwork size={18} color={colors.ink} />
          </Touch>
        </View>
      </View>

      {photos.length > 1 ? (
        <View style={[styles.counter, { top: insets.top + 68 }]}>
          <Txt font="bodySemi" size={11} color="#FFFFFF">
            {index + 1} / {photos.length}
          </Txt>
        </View>
      ) : null}

      <View pointerEvents="none" style={styles.heroContent}>
        <View style={styles.heroChip}>
          <Txt font="bodySemi" size={12} color={colors.chipInk}>
            {category}
          </Txt>
        </View>
        <Txt font="displayBlack" size={42} lineHeight={44} color="#FFFFFF" style={styles.heroTitle}>
          {title}
        </Txt>
        {verified ? (
          <View style={styles.heroVerified}>
            <SealCheck size={14} color={colors.pine} />
            <Txt font="bodyBold" size={12} color={colors.pine}>
              {t('detailVerified')}
            </Txt>
          </View>
        ) : null}
        <View style={styles.heroMeta}>
          {location ? (
            <View style={styles.row}>
              <MapPin size={18} color="rgba(255,255,255,0.9)" />
              <Txt font="bodySemi" size={16} color="rgba(255,255,255,0.92)">
                {location}
              </Txt>
            </View>
          ) : null}
          {price ? (
            <Txt font="bodySemi" size={16} color="rgba(255,255,255,0.92)">
              {price.amount}
              <Txt size={16} color="rgba(255,255,255,0.75)">
                {' '}
                {price.unit}
              </Txt>
            </Txt>
          ) : null}
        </View>
      </View>
    </View>
  );
}

/* ── Sections (sections.tsx) ─────────────────────────────────────────────── */

export function AboutSection({ label, title, about, tags }: { label: string; title: string; about?: string; tags: string[] }) {
  return (
    <DetailSection tone="bg">
      <SectionHead label={label} title={title} />
      {about ? (
        <Txt size={17} lineHeight={27} color={colors.ink} style={{ marginTop: 24 }}>
          {about}
        </Txt>
      ) : null}
      {tags.length ? (
        <View style={styles.tagRow}>
          {tags.map((tag) => (
            <View key={tag} style={styles.tag}>
              <Tag size={11} color={colors.chipInk} />
              <Txt font="bodySemi" size={12} color={colors.chipInk}>
                {tag}
              </Txt>
            </View>
          ))}
        </View>
      ) : null}
    </DetailSection>
  );
}

export function HighlightsSection({ highlights }: { highlights: string[] }) {
  const { t } = useI18n();
  return (
    <DetailSection tone="white">
      <SectionHead label={t('detailHighlights')} title={t('detailHighlights')} note={t('detailHighlightsNote')} />
      <View style={{ marginTop: 32, gap: 16 }}>
        {highlights.map((h, i) => (
          <View key={i} style={[styles.card, { backgroundColor: colors.bg, alignItems: 'flex-start' }]}>
            <Compass size={20} color={colors.pine} />
            <Txt font="bodySemi" size={15} color={colors.ink} style={{ flex: 1 }}>
              {h}
            </Txt>
          </View>
        ))}
      </View>
    </DetailSection>
  );
}

export function PhotosSection({ images }: { images: string[] }) {
  const { t } = useI18n();
  const { width } = useWindowDimensions();
  const w = Math.min(width, 760) - 32;
  return (
    <DetailSection tone="white">
      <SectionHead title={t('detailPhotosTitle')} note={t('detailPhotosNote')} />
      <View style={{ marginTop: 32, gap: 16 }}>
        {images.map((uri, i) => (
          <Photo
            key={uri}
            uri={uri}
            label={t('photoOf', { n: i + 1, total: images.length })}
            height={Math.round((w * 3) / 4)}
            radius={radius.card}
            style={styles.photoBorder}
          />
        ))}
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
        <View style={{ marginTop: 32, gap: 16 }}>
          {cards.map(({ key, Icon, label, value }) => (
            <View key={key} style={styles.factCard}>
              <Icon size={22} color={colors.pine} />
              <Txt font="bodyBold" size={11} color={colors.inkSoft} letterSpacing={1.6} style={{ marginTop: 16 }}>
                {label.toUpperCase()}
              </Txt>
              <Txt font="displayBlack" size={20} lineHeight={26} color={colors.ink} style={{ marginTop: 4 }}>
                {value}
              </Txt>
            </View>
          ))}
          <Txt size={12} lineHeight={17} color={colors.inkSoft} style={{ fontStyle: 'italic' }}>
            * {t('detailTicketDisclaimer')}
          </Txt>
        </View>
      ) : null}
      {howToReach ? (
        <View style={[styles.factCard, { marginTop: 24 }]}>
          <View style={styles.row}>
            <Compass size={16} color={colors.pine} />
            <Txt font="bodyBold" size={11} color={colors.inkSoft} letterSpacing={1.6}>
              {t('detailHowToReach').toUpperCase()}
            </Txt>
          </View>
          <Txt size={17} lineHeight={27} color={colors.ink} style={{ marginTop: 12 }}>
            {howToReach}
          </Txt>
        </View>
      ) : null}
    </DetailSection>
  );
}

export function OffersSection({ offers, title }: { offers: Offer[]; title: string }) {
  return (
    <DetailSection tone="mist">
      <SectionHead title={title} />
      <View style={{ marginTop: 32, gap: 16 }}>
        {offers.map(({ Icon, label }) => (
          <View key={label} style={styles.card}>
            <Icon size={24} color={colors.pine} />
            <Txt font="bodySemi" size={15} color={colors.ink} style={{ flex: 1 }}>
              {label}
            </Txt>
          </View>
        ))}
      </View>
    </DetailSection>
  );
}

export function StayGallerySection({ images }: { images: string[] }) {
  const { t } = useI18n();
  const { width } = useWindowDimensions();
  const tile = (Math.min(width, 760) - 48) / 2;
  return (
    <DetailSection tone="white">
      <SectionHead label={t('detailPhotosLabel')} title={t('detailStayGalleryTitle')} />
      <View style={styles.galleryGrid}>
        {images.map((uri, i) => (
          <Photo
            key={uri}
            uri={uri}
            label={t('photoOf', { n: i + 1, total: images.length })}
            height={Math.round(tile * 0.75)}
            width={tile}
            radius={radius.panel}
            style={styles.photoBorder}
          />
        ))}
      </View>
    </DetailSection>
  );
}

/** The round portrait used by "Meet your host" and "Meet your driver". */
function Avatar({ photo, initial, label }: { photo?: string; initial: string; label: string }) {
  return photo ? (
    <Photo uri={photo} label={label} height={144} width={144} radius={72} style={styles.avatarRing} />
  ) : (
    <LinearGradient colors={[colors.pine, colors.pineDark]} style={[styles.avatar, styles.avatarRing]}>
      <Txt font="displayBlack" size={56} color="#FFFFFF">
        {initial}
      </Txt>
    </LinearGradient>
  );
}

function NameRow({ name, verified }: { name: string; verified: boolean }) {
  const { t } = useI18n();
  return (
    <View style={[styles.row, { marginTop: 24, flexWrap: 'wrap', gap: 8 }]}>
      <Txt font="displayBlack" size={24} color={colors.ink}>
        {name}
      </Txt>
      {verified ? (
        <View style={styles.verifiedPill}>
          <SealCheck size={12} color={colors.pine} />
          <Txt font="bodyBold" size={11} color={colors.pine}>
            {t('detailVerified')}
          </Txt>
        </View>
      ) : null}
    </View>
  );
}

export function HostSection({ host, photo, location }: { host: Host; photo?: string; location: string }) {
  const { t } = useI18n();
  return (
    <DetailSection tone="bg">
      <SectionHead title={t('detailHostTitle')} />
      <View style={{ marginTop: 32 }}>
        <Avatar photo={photo} initial={host.initial} label={host.name} />
        <NameRow name={host.name} verified={host.verified} />
        <View style={[styles.row, { marginTop: 8 }]}>
          <MapPin size={13} color={colors.inkSoft} />
          <Txt size={14} color={colors.inkSoft}>
            {location}
          </Txt>
        </View>
        <Txt size={17} lineHeight={27} color={colors.ink} style={{ marginTop: 24 }}>
          {host.bio}
        </Txt>
        <View style={[styles.row, { marginTop: 20, alignItems: 'flex-start' }]}>
          <Translate size={18} color={colors.pine} />
          <Txt size={15} color={colors.inkSoft} style={{ flex: 1 }}>
            {t('detailSpeaks')}: {host.languages.join(', ')}
          </Txt>
        </View>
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
}: {
  name: string;
  photo?: string;
  verified: boolean;
  about?: string;
  /** Car model, vehicle type and the like, as the driver gave them. */
  chips: string[];
}) {
  const { t } = useI18n();
  return (
    <DetailSection tone="bg">
      <SectionHead label={t('detailMeetDriver')} title={t('detailMeetDriver')} />
      <View style={{ marginTop: 32 }}>
        <Avatar photo={photo} initial={(name.trim()[0] ?? '?').toUpperCase()} label={name} />
        <NameRow name={name} verified={verified} />
        {chips.length ? (
          <View style={[styles.tagRow, { marginTop: 12 }]}>
            {chips.map((c) => (
              <View key={c} style={styles.whiteChip}>
                <Txt font="bodyBold" size={12} color={colors.ink}>
                  {c}
                </Txt>
              </View>
            ))}
          </View>
        ) : null}
        {about ? (
          <Txt size={17} lineHeight={27} color={colors.ink} style={{ marginTop: 24 }}>
            {about}
          </Txt>
        ) : null}
      </View>
    </DetailSection>
  );
}

export function BestTimeSection({ bestTime }: { bestTime: string }) {
  const { t } = useI18n();
  return (
    <DetailSection tone="white">
      <SectionHead label={t('detailBestTime')} title={t('detailBestTime')} />
      <View style={[styles.factCard, { marginTop: 32, backgroundColor: colors.bg, borderRadius: radius.panel, padding: 32 }]}>
        <CalendarStar size={40} color={colors.pine} />
        <Txt font="displayBold" size={21} lineHeight={28} color={colors.ink} style={{ marginTop: 16 }}>
          {bestTime}
        </Txt>
      </View>
    </DetailSection>
  );
}

export type Route = { route: string; price: number; unit?: string };

export function RoutesSection({ routes }: { routes: Route[] }) {
  const { t } = useI18n();
  return (
    <DetailSection tone="mist">
      <SectionHead label={t('detailRoutesLabel')} title={t('detailRoutesTitle')} note={t('detailRoutesNote')} />
      <View style={{ marginTop: 32, gap: 12 }}>
        {routes.map((r, i) => (
          <View key={i} style={styles.card}>
            <Signpost size={22} color={colors.pine} />
            <Txt font="bodySemi" size={15} color={colors.ink} style={{ flex: 1 }}>
              {r.route}
            </Txt>
            {r.price > 0 ? (
              <View style={{ alignItems: 'flex-end' }}>
                <Txt font="displayBlack" size={18} color={colors.ink}>
                  ₹{r.price}
                </Txt>
                {r.unit ? (
                  <Txt font="bodySemi" size={11} color={colors.inkSoft}>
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
  const { t } = useI18n();
  const isBio = spotted !== undefined;
  return (
    <DetailSection tone="bg">
      {isBio ? (
        <SectionHead label={t('detailSpotted')} title={t('detailSpotted')} note={t('detailSpottedNote')} />
      ) : (
        <SectionHead title={t('detailWhereTitle')} />
      )}
      <View style={{ marginTop: 32 }}>
        <LocationCard latitude={latitude} longitude={longitude} label={label} verified={verified} />
        {isBio && spotted.length ? (
          <View style={styles.tagRow}>
            {spotted.map((s) => (
              <View key={s} style={styles.tag}>
                <Crosshair size={12} color={colors.chipInk} />
                <Txt font="bodySemi" size={12} color={colors.chipInk}>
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
  return (
    <LinearGradient colors={['#FFFFFF', colors.mist]} style={[styles.actionCard, style]}>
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
  const { t } = useI18n();
  return (
    <DetailSection tone="white">
      <SectionHead label={t('detailReserveLabel')} title={title} note={note} />
      <ActionCard style={{ gap: 12 }}>
        {canCall ? (
          <>
            <WideButton label={callLabel} Icon={Phone} onPress={onCall} background={colors.button} />
            <WideButton label={t('whatsappProvider')} Icon={ChatCircle} onPress={onWhatsApp} background="#25D366" />
          </>
        ) : (
          <Txt size={14} lineHeight={20} color={colors.inkSoft}>
            {t('detailNoContact')}
          </Txt>
        )}
        {onCalendar ? (
          <WideButton label={t('addToCalendar')} Icon={CalendarStar} onPress={onCalendar} background={colors.button} />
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
  const fg = outline ? colors.ink : '#FFFFFF';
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
  onWrite,
  onReportReview,
  onReportListing,
}: {
  reviews: ReviewDTO[];
  count: number;
  average: number;
  myUserId: string;
  onWrite: () => void;
  onReportReview: (r: ReviewDTO, name: string) => void;
  onReportListing: () => void;
}) {
  const { t } = useI18n();
  return (
    <DetailSection tone="bg">
      <SectionHead label={t('detailReviewsLabel')} title={t('detailReviewsTitle')} />
      {count > 0 ? (
        <View style={[styles.row, { marginTop: 16, gap: 10 }]}>
          <Stars value={average} size={22} />
          <Txt font="displayBold" size={18} color={colors.ink}>
            {average.toFixed(1)}
          </Txt>
          <Txt size={14} color={colors.inkSoft}>
            {count} {count === 1 ? t('reviewOne') : t('reviews')}
          </Txt>
        </View>
      ) : null}

      <ActionCard>
        <Txt font="displayBold" size={18} color={colors.ink}>
          {t('writeReview')}
        </Txt>
        <Touch accessibilityRole="button" accessibilityLabel={t('writeReview')} onPress={onWrite}>
          <View style={[styles.row, { marginTop: 14 }]}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Star key={n} size={26} color={colors.borderStrong} />
            ))}
          </View>
          <View style={styles.reviewPrompt}>
            <Txt size={14} color={colors.textFaint}>
              {t('detailReviewPrompt')}
            </Txt>
          </View>
        </Touch>
        <PrimaryButton label={t('detailPostReview')} onPress={onWrite} style={{ marginTop: 16, alignSelf: 'flex-start' }} />
      </ActionCard>

      {reviews.length === 0 ? (
        <Txt size={14} color={colors.inkSoft} style={{ marginTop: 20 }}>
          {t('beFirstToReview')}
        </Txt>
      ) : null}
      <View style={{ marginTop: 24, gap: 16 }}>
        {reviews.map((r) => {
          const name = r.author_name || t('reviewAnonymous');
          return (
            <View key={r.id} style={styles.reviewCard}>
              <View style={styles.row}>
                <LinearGradient colors={[colors.pine, colors.pineDark]} style={styles.reviewAvatar}>
                  <Txt font="bodyBold" size={14} color="#FFFFFF">
                    {name.trim().charAt(0).toUpperCase()}
                  </Txt>
                </LinearGradient>
                <View style={{ flex: 1, marginLeft: 4 }}>
                  <Txt font="bodyBold" size={14} color={colors.ink} numberOfLines={1}>
                    {name}
                  </Txt>
                  <Txt size={11} color={colors.inkSoft}>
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
                    <Txt font="bodyBold" size={12} color={colors.inkSoft}>
                      {t('reportReviewLink')}
                    </Txt>
                  </Touch>
                ) : null}
              </View>
              {r.comment ? (
                <Txt size={14} lineHeight={21} color={colors.ink} style={{ marginTop: 12 }}>
                  {r.comment}
                </Txt>
              ) : null}
            </View>
          );
        })}
      </View>
      {isApiEnabled() ? (
        <Touch accessibilityRole="button" onPress={onReportListing} style={{ marginTop: 24, alignSelf: 'flex-start' }}>
          <Txt font="bodyBold" size={12} color={colors.inkSoft} style={{ textDecorationLine: 'underline' }}>
            {t('reportListingLink')}
          </Txt>
        </Touch>
      ) : null}
    </DetailSection>
  );
}

/* ── The floating card (MobileStickyBar) ─────────────────────────────────── */

export function StickyPriceCard({
  price,
  ctaLabel,
  onPress,
  disabled,
  warning,
}: {
  /** Omitted when the listing has no price: the card then holds only the button. */
  price?: { amount: string; unit: string } | { text: string };
  ctaLabel: string;
  onPress: () => void;
  disabled?: boolean;
  warning?: string;
}) {
  const { t } = useI18n();
  return (
    <View style={styles.sticky}>
      {price ? (
        <View style={{ flex: 1 }}>
          <Txt font="bodyBold" size={10} color={colors.inkSoft} letterSpacing={1.2}>
            {t('detailFrom')}
          </Txt>
          {'text' in price ? (
            <Txt font="displayBold" size={15} color={colors.ink}>
              {price.text}
            </Txt>
          ) : (
            <Txt font="displayBlack" size={17} color={colors.ink}>
              {price.amount}
              <Txt size={11} color={colors.inkSoft}>
                {price.unit}
              </Txt>
            </Txt>
          )}
          {warning ? (
            <Txt font="bodyBold" size={10.5} color={colors.danger}>
              {warning}
            </Txt>
          ) : null}
        </View>
      ) : (
        <View style={{ flex: 1 }} />
      )}
      <PrimaryButton label={ctaLabel} arrow onPress={onPress} disabled={disabled} style={{ paddingHorizontal: 22 }} />
    </View>
  );
}

/** "Get directions" on its own, for listings with nothing to book or price (spots, nature). */
export function StickyDirections({ onPress }: { onPress: () => void }) {
  const { t } = useI18n();
  return (
    <Touch accessibilityRole="button" accessibilityLabel={t('getDirections')} onPress={onPress} style={styles.stickyDirections}>
      <Txt font="bodyBold" size={15} color="#FFFFFF">
        {t('getDirections')}
      </Txt>
      <NavigationArrow size={16} color="#FFFFFF" />
    </Touch>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  section: { paddingHorizontal: 16, paddingVertical: 64 },

  heroTop: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  heroBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroContent: { position: 'absolute', left: 16, right: 16, bottom: 104, alignItems: 'flex-start' },
  heroChip: { backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  heroTitle: { marginTop: 18, letterSpacing: -1 },
  heroVerified: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  heroMeta: { marginTop: 18, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 24, rowGap: 8 },
  counter: {
    position: 'absolute',
    right: 16,
    backgroundColor: 'rgba(20,32,26,0.7)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },

  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 24 },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.mist,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  whiteChip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  photoBorder: { borderWidth: 1, borderColor: colors.line },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
  },
  factCard: { padding: 24, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card },
  galleryGrid: { marginTop: 32, flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  avatar: { width: 144, height: 144, borderRadius: 72, alignItems: 'center', justifyContent: 'center' },
  avatarRing: { borderWidth: 4, borderColor: '#FFFFFF', ...shadow.card },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(0,124,133,0.1)',
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  actionCard: { marginTop: 32, padding: 24, borderRadius: radius.panel, borderWidth: 1, borderColor: colors.line },
  wideBtn: {
    minHeight: 50,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  wideBtnOutline: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  reviewPrompt: {
    marginTop: 14,
    minHeight: 80,
    padding: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.input,
  },
  reviewCard: { padding: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card },
  reviewAvatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },

  stickyWrap: { position: 'absolute', left: 16, right: 16 },
  sticky: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 18,
    paddingRight: 8,
    paddingVertical: 8,
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    ...shadow.card,
  },
  stickyDirections: {
    minHeight: 50,
    borderRadius: radius.pill,
    backgroundColor: colors.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...shadow.card,
  },
});
