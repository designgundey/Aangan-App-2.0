import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { Check } from 'phosphor-react-native/src/icons/Check';
import { Copy } from 'phosphor-react-native/src/icons/Copy';
import { CrownSimple } from 'phosphor-react-native/src/icons/CrownSimple';
import { Globe } from 'phosphor-react-native/src/icons/Globe';
import { Info } from 'phosphor-react-native/src/icons/Info';
import { Megaphone } from 'phosphor-react-native/src/icons/Megaphone';
import { SealCheck } from 'phosphor-react-native/src/icons/SealCheck';
import { ShareNetwork } from 'phosphor-react-native/src/icons/ShareNetwork';
import { Star } from 'phosphor-react-native/src/icons/Star';
import React, { useState } from 'react';
import { Image, ScrollView, Share, StyleSheet, View } from 'react-native';

import { AgSheet, AgText, Box, Press, SecHead, Status, useAg, useAgStyles, type Ag } from '@/ag';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n';
import { shownSections, type SiteLayout, type SiteSection } from '@/lib/hostSite';
import { fixMediaUrl } from '@/lib/mediaUrl';

import { joinedDate, PAGE_TYPE, viewerPhotos, withAlpha } from './hostpage/logic';
import { PhotoViewer } from './hostpage/PhotoViewer';
import { unitKey } from './listingDetail';
import { useToast } from './Toast';

/**
 * A host's mini website, laid out exactly as the website's
 * frontend/src/components/provider/HostMiniSite.tsx (board: "all profiles should look like
 * individual websites"): the address with Copy and Share, the host's notice, the cover, the host's
 * photo, name with the blue tick and Member badge, headline, type and experience, the rating, place
 * and joining date, the page's actions (filled by the public page), then what they offer, the
 * listings, the story, the photos and the reviews in the host's chosen order (hidden ones left out,
 * reviews never). Any photo opens full screen.
 *
 * Contact details are never drawn here: as on the website, a traveller reaches the host by asking
 * to book, and the numbers open on the booking once it is confirmed.
 */

export type MiniSiteItem = { name: string; price: number; unit?: string; photo?: string };

export type MiniSiteData = {
  type: string;
  name: string;
  hostName?: string;
  avatar?: string;
  cover?: string;
  /** Documents checked by aangan: the blue tick. */
  verified: boolean;
  /** Paid plan live: the Member badge. */
  member?: boolean;
  /** The saved page address; the preview falls back to one made from the name. */
  slug?: string | null;
  experienceYears?: number;
  joinedAt?: string | null;
  rating?: number | null;
  reviewCount?: number;
  location?: string;
  about?: string;
  languages?: string[];
  items: MiniSiteItem[];
  gallery: string[];
  available: boolean;
  homeDelivery?: boolean;
  /** The host's own layout (Customise your page); none keeps the default order with everything shown. */
  site?: SiteLayout | null;
  /** The business colour (palette key or "#RRGGBB", profile.theme); the screen paints it with AgScope. */
  theme?: string | null;
};

/** The address a host's page will have: aanganerp.in/<type>/<business-name>. */
export function miniSiteSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/[\s_]+/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 60) || 'my-business'
  );
}

const ITEMS_TITLE: Record<string, StringKey> = {
  driver: 'miniItemsDriver', homestay: 'miniItemsHomestay', guide: 'miniItemsGuide', cafe: 'miniItemsCafe', shop: 'miniItemsShop',
};

/** The documents-checked blue, the same on every theme (the website's sky-500). */
const VERIFIED = '#0EA5E9';

/** One badge in the (i) sheet: its mark, what it says, and a line under it. */
function BadgeLine({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
      <View style={{ marginTop: 2 }}>{icon}</View>
      <View style={{ flex: 1 }}>
        <AgText variant="label">{title}</AgText>
        <AgText variant="small">{body}</AgText>
      </View>
    </View>
  );
}

/**
 * Slots the public page fills, as on the website:
 * - copyUrl: the page's live address; the address pill gets Copy and Share.
 * - underAddress: under the address, the owner's "Your view / Guest view" switch.
 * - actions: the action row under the name (Ask to book, Direction, Save; Edit page for the owner).
 * - ownerView: the host is looking at their own page; the badge sheet speaks to them.
 * - services, reviews: the listings and reviews, placed where the host's order puts them.
 */
export function HostMiniSite({ data, copyUrl, underAddress, actions, ownerView = false, services, reviews }: {
  data: MiniSiteData; copyUrl?: string; underAddress?: React.ReactNode; actions?: React.ReactNode; ownerView?: boolean;
  services?: React.ReactNode; reviews?: React.ReactNode;
}) {
  const { t } = useI18n();
  const toast = useToast();
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const [badgeInfo, setBadgeInfo] = useState(false);
  // The photo open full screen: the host's face alone, or the cover and the photos to browse.
  const [zoom, setZoom] = useState<{ photos: string[]; index: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const media = (u: string) => fixMediaUrl(u);
  const pictures = viewerPhotos(data.cover, data.gallery);
  const openPicture = (src: string) => setZoom({ photos: pictures.map(media), index: Math.max(0, pictures.indexOf(src)) });
  const address = `aanganerp.in/${data.type}/${data.slug || miniSiteSlug(data.name)}`;
  const copy = () => {
    if (!copyUrl) return;
    Clipboard.setStringAsync(copyUrl)
      .then(() => {
        setCopied(true);
        toast.success(t('hpLinkCopied'));
        setTimeout(() => setCopied(false), 1600);
      })
      .catch(() => {});
  };
  // The phone's share sheet (WhatsApp and the rest).
  const share = () => {
    if (!copyUrl) return;
    Share.share({ title: data.name, message: t('hpShareText', { name: data.name, url: copyUrl }) }).catch(() => {});
  };
  const initial = (data.hostName || data.name || '?').trim().charAt(0).toUpperCase();
  const joined = joinedDate(data.joinedAt);
  const stars = Math.round(data.rating || 0);
  const typeLabel = PAGE_TYPE[data.type] ? t(PAGE_TYPE[data.type]) : data.type;
  const ring = withAlpha(c.r, 0.35);

  // The parts of the page the host can order and hide (Customise your page).
  const sections: Record<SiteSection, React.ReactNode> = {
    // What they offer: photo tiles with the rate.
    offers: data.items.length > 0 ? (
      <View>
        <SecHead title={t(ITEMS_TITLE[data.type] ?? 'miniItems')} style={{ marginTop: 0 }} />
        <View style={styles.grid}>
          {data.items.map((it, i) => {
            const photo = it.photo || data.gallery[i];
            const blush = i % 2 === 1;
            return (
              <View key={i} style={[styles.card, { borderColor: blush ? c.blush2 : c.warmline }]}>
                <LinearGradient colors={blush ? [c.blushHi, c.blush] : [c.cremeHi, c.creme]} style={StyleSheet.absoluteFill} />
                <View style={styles.cardImg}>
                  {photo ? <Image source={{ uri: media(photo) }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
                </View>
                <View style={styles.cardBody}>
                  <AgText variant="lead" numberOfLines={1}>{it.name}</AgText>
                  {it.price > 0 ? (
                    <AgText variant="lead">
                      ₹{it.price.toLocaleString('en-IN')} <AgText variant="hint">{it.unit ? t(unitKey(it.unit)) : ''}</AgText>
                    </AgText>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
      </View>
    ) : null,
    services: services ?? null,
    about: data.about || data.hostName || data.languages?.length ? (
      <Box>
        <AgText variant="section" accessibilityRole="header">{t('miniAbout')}</AgText>
        {data.hostName ? <AgText variant="lead">{data.hostName}</AgText> : null}
        {data.about ? <AgText variant="body">{data.about}</AgText> : null}
        {data.languages && data.languages.length > 0 ? (
          <View style={styles.langs} testID="mini-site-languages">
            <AgText variant="small" style={{ marginRight: 4 }}>{t('detailSpeaks')}</AgText>
            {data.languages.map((l) => (
              <View key={l} style={styles.lang}><AgText variant="meta" color={c.inkStrong}>{l}</AgText></View>
            ))}
          </View>
        ) : null}
        {data.homeDelivery ? <Status tone="ok">{t('miniHomeDelivery')}</Status> : null}
      </Box>
    ) : null,
    photos: data.gallery.length > 0 ? (
      <View>
        <SecHead title={t('miniPhotos')} style={{ marginTop: 0 }} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }}
          contentContainerStyle={{ gap: 10, paddingHorizontal: 16, paddingBottom: 4 }}>
          {data.gallery.slice(0, 12).map((src, i) => (
            <Press key={i} accessibilityRole="imagebutton" accessibilityLabel={t('miniViewPhoto')} onPress={() => openPicture(src)}
              style={styles.photo} testID={`mini-site-photo-${i}`}>
              <Image source={{ uri: media(src) }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            </Press>
          ))}
        </ScrollView>
      </View>
    ) : null,
    reviews: reviews ?? null,
  };

  return (
    <View style={styles.page} testID="host-mini-site">
      {/* The page's address, highlighted, with Copy and Share on the live page. */}
      <View style={{ gap: 8 }}>
        <View style={[styles.address, { borderColor: ring }]}>
          <Globe size={16} color={c.r} />
          <AgText variant="label" numberOfLines={1} style={[styles.addressText, { textDecorationColor: c.r }]} testID="mini-site-address">
            {address}
          </AgText>
          {copyUrl ? (
            <View style={{ flexDirection: 'row', gap: 4 }}>
              <Press accessibilityRole="button" accessibilityLabel={t('hpCopyLink')} onPress={copy} hitSlop={6} style={styles.pillBtn} testID="host-page-copy">
                {copied ? <Check size={16} color={c.r} weight="bold" /> : <Copy size={16} color={c.r} />}
              </Press>
              <Press accessibilityRole="button" accessibilityLabel={t('hostShare')} onPress={share} hitSlop={6} style={styles.pillBtn} testID="host-page-share">
                <ShareNetwork size={16} color={c.r} />
              </Press>
            </View>
          ) : <View style={{ width: 8 }} />}
        </View>
        {underAddress}
      </View>

      {/* The host's notice ("Closed 1-5 Jan", "Snow chains needed"): first thing a traveller reads. */}
      {data.site?.notice ? (
        <View style={[styles.notice, { borderColor: ring }]} accessibilityRole="text" testID="mini-site-notice">
          <Megaphone size={20} color={c.r} style={{ marginTop: 1 }} />
          <AgText variant="small" color={c.inkStrong} style={{ flex: 1, letterSpacing: 0 }}>{data.site.notice}</AgText>
        </View>
      ) : null}

      {/* Cover */}
      <View style={styles.cover}>
        {data.cover ? (
          <Press accessibilityRole="imagebutton" accessibilityLabel={t('miniViewPhoto')} onPress={() => openPicture(data.cover!)}
            style={StyleSheet.absoluteFill} testID="mini-site-cover">
            <Image source={{ uri: media(data.cover) }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          </Press>
        ) : null}
        {!data.available ? <Status style={styles.away}>{t('miniNotTaking')}</Status> : null}
      </View>

      {/* Identity: photo, name with the two marks, headline, type and experience. */}
      <View style={styles.identity}>
        {data.avatar ? (
          <Press accessibilityRole="imagebutton" accessibilityLabel={t('miniViewPhoto')} testID="host-avatar"
            onPress={() => setZoom({ photos: [media(data.avatar!)], index: 0 })} style={styles.avatar}>
            <Image source={{ uri: media(data.avatar) }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          </Press>
        ) : (
          <View style={styles.avatar}>
            <AgText variant="pageTitle" color={c.r} style={{ fontSize: 36, lineHeight: 40, letterSpacing: 0 }}>{initial}</AgText>
          </View>
        )}
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <View style={styles.nameRow}>
            <AgText variant="pageTitle" accessibilityRole="header" style={styles.name}>{data.name || t('miniYourBusiness')}</AgText>
            {data.verified ? (
              <View accessible accessibilityLabel={t('hpDocsVerified')} testID="badge-verified">
                <SealCheck size={24} color={VERIFIED} weight="fill" />
              </View>
            ) : null}
            {data.member ? (
              <View style={[styles.member, { backgroundColor: c.rTint }]} testID="badge-member">
                <CrownSimple size={14} color={c.rPress} weight="fill" />
                <AgText variant="tag" color={c.rPress}>{t('miniMember')}</AgText>
              </View>
            ) : null}
            {data.verified || data.member ? (
              <Press accessibilityRole="button" accessibilityLabel={t('miniBadgesInfo')} onPress={() => setBadgeInfo(true)} hitSlop={6}
                style={styles.info} testID="badge-info">
                <Info size={18} color={c.inkMuted} />
              </Press>
            ) : null}
          </View>
          {data.site?.tagline ? <AgText variant="body" testID="mini-site-tagline">{data.site.tagline}</AgText> : null}
          <AgText variant="small">
            {typeLabel}
            {data.experienceYears ? ` · ${t(data.experienceYears === 1 ? 'profileExperienceOne' : 'profileExperience', { count: data.experienceYears })}` : ''}
          </AgText>
          {data.hostName && data.hostName !== data.name ? <AgText variant="small">{data.hostName}</AgText> : null}
        </View>
      </View>

      {/* Rating, place and joining date: under the photo, from the left edge. */}
      <View style={{ gap: 4, marginTop: -8 }} testID="mini-site-facts">
        <View style={styles.stars} accessible
          accessibilityLabel={data.reviewCount ? `${(data.rating || 0).toFixed(1)} / 5` : t('miniNew')}>
          {[1, 2, 3, 4, 5].map((i) => (
            <Star key={i} size={16} weight={i <= stars ? 'fill' : 'regular'} color={i <= stars ? c.star : c.inkFaint} />
          ))}
          {data.reviewCount ? <AgText variant="label" style={{ marginLeft: 4 }}>{(data.rating || 0).toFixed(1)}</AgText> : null}
          <AgText variant="small" style={{ marginLeft: 4 }}>
            {data.reviewCount ? t('hpReviewCount', { count: data.reviewCount }) : t('miniNew')}
          </AgText>
        </View>
        {data.location ? <AgText variant="small">{data.location}</AgText> : null}
        {joined ? <AgText variant="small">{t('miniJoined', { date: joined })}</AgText> : null}
      </View>

      {actions}

      {/* What they offer, the listings, the story, the photos and the reviews, in the host's order. */}
      {shownSections(data.site).map((k) => <React.Fragment key={k}>{sections[k]}</React.Fragment>)}

      {/* The (i): a sheet, so opening it doesn't push the page down. */}
      <AgSheet visible={badgeInfo && (data.verified || !!data.member)} onClose={() => setBadgeInfo(false)} title={t('miniBadgesInfo')} testID="badge-info-panel">
        <View style={{ gap: 14 }}>
          {data.verified ? (
            <BadgeLine icon={<SealCheck size={20} color={VERIFIED} weight="fill" />}
              title={t(ownerView ? 'badgeOwnVerified' : 'badgeGuestVerified')}
              body={t(ownerView ? 'badgeOwnVerifiedBody' : 'badgeGuestVerifiedBody')} />
          ) : null}
          {data.member ? (
            <BadgeLine icon={<CrownSimple size={20} color={c.r} weight="fill" />}
              title={t(ownerView ? 'badgeOwnMember' : 'badgeGuestMember')}
              body={t(ownerView ? 'badgeOwnMemberBody' : 'badgeGuestMemberBody')} />
          ) : ownerView ? (
            <BadgeLine icon={<CrownSimple size={20} color={c.inkMuted} />} title={t('badgeOwnNone')} body={t('badgeOwnNoneBody')} />
          ) : null}
        </View>
      </AgSheet>

      <PhotoViewer photos={zoom?.photos ?? []} index={zoom ? zoom.index : null} caption={data.hostName || data.name}
        onClose={() => setZoom(null)} testID="host-avatar-viewer" />
    </View>
  );
}

const makeStyles = ({ c, shape }: Ag) => StyleSheet.create({
  page: { gap: 16 },
  address: {
    flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', maxWidth: '100%',
    paddingVertical: 4, paddingLeft: 12, paddingRight: 4, borderRadius: 999, borderWidth: 1, backgroundColor: c.rTint,
  },
  addressText: { flexShrink: 1, minWidth: 0, textDecorationLine: 'underline' },
  pillBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 12, borderRadius: shape.card, borderWidth: 1, backgroundColor: c.rTint },
  cover: { aspectRatio: 16 / 9, overflow: 'hidden', borderRadius: shape.card, borderWidth: 1, borderColor: c.warmline, backgroundColor: c.creme2 },
  away: { position: 'absolute', right: 12, top: 12 },
  identity: { flexDirection: 'row', alignItems: 'flex-start', gap: 16 },
  // Pulled up over the cover, ringed in the surface colour, as on the website.
  avatar: {
    zIndex: 1, marginTop: -48, width: 96, height: 96, borderRadius: 48, overflow: 'hidden', borderWidth: 4, borderColor: c.surface,
    backgroundColor: c.rTint, alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 2px rgba(0,0,0,0.08)',
  },
  nameRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  name: { fontSize: 28, lineHeight: 34, letterSpacing: -0.56, flexShrink: 1 },
  member: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: shape.status },
  info: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.hairline, backgroundColor: c.surface },
  stars: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  card: { width: '48.5%', overflow: 'hidden', borderRadius: shape.card, borderWidth: 1 },
  cardImg: { aspectRatio: 4 / 3, backgroundColor: c.creme2, borderBottomWidth: 1, borderBottomColor: c.warmline },
  cardBody: { gap: 4, paddingTop: 12, paddingHorizontal: 14, paddingBottom: 14 },
  langs: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  lang: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.surface },
  photo: { width: 176, aspectRatio: 4 / 3, overflow: 'hidden', borderRadius: 18, borderWidth: 1, borderColor: c.warmline, backgroundColor: c.creme2 },
});
