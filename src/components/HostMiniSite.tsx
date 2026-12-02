import * as Clipboard from 'expo-clipboard';
import { Check, Copy, CrownSimple, Globe, Info, Lock, Megaphone, NavigationArrow, X, Phone, SealCheck, Star, WhatsappLogo } from 'phosphor-react-native';
import React, { useState } from 'react';
import { Image, Linking, Modal, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useAg, useAgStyles, type Ag } from '@/ag';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n';
import { businessAccent } from '@/lib/businessTheme';
import { shownSections, type SiteLayout, type SiteSection } from '@/lib/hostSite';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { radius } from '@/theme';

import { IntroVideo, isVideoFile } from './IntroVideo';
import { Sheet } from './Sheet';
import { unitKey } from './listingDetail';
import { Txt } from './Txt';
import { Touch } from './ui';

/**
 * A host's mini website, laid out like the board's mock-up (Aangan Blue Print: "all profiles should
 * look like individual websites"): the address, cover, the host's photo, name, type, badge,
 * experience and joining date, a rating, Call / WhatsApp / Direction, the story, the intro video,
 * and a grid of what they offer with photos and rates.
 *
 * Pure layout over `MiniSiteData`: the business profile shows it as a live preview of what is
 * being typed. The website has the same component (frontend/src/components/provider/HostMiniSite.tsx).
 */

export type MiniSiteItem = { name: string; price: number; unit?: string; photo?: string };

export type MiniSiteData = {
  type: string;
  name: string;
  hostName?: string;
  avatar?: string;
  cover?: string;
  /** Documents checked by the aangan team: the blue tick. */
  verified: boolean;
  /** The paid host plan is live: the Member badge. */
  member?: boolean;
  /** The server's page slug; the preview falls back to the business name. */
  slug?: string | null;
  experienceYears?: number;
  joinedAt?: string | null;
  rating?: number | null;
  reviewCount?: number;
  location?: string;
  about?: string;
  video?: string;
  languages?: string[];
  items: MiniSiteItem[];
  gallery: string[];
  available: boolean;
  homeDelivery?: boolean;
  /** The host's own layout (Customise your page); none keeps the default order with everything shown. */
  site?: SiteLayout | null;
  /** The business colour (palette key or "#RRGGBB", profile.theme); none keeps aangan's own. */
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

const TYPE_LABEL: Record<string, string> = {
  driver: 'Drivers', homestay: 'Homestays', guide: 'Guides', cafe: 'Cafes', shop: 'Local shops',
};
const ITEMS_TITLE: Record<string, StringKey> = {
  driver: 'miniItemsDriver', homestay: 'miniItemsHomestay', guide: 'miniItemsGuide', cafe: 'miniItemsCafe', shop: 'miniItemsShop',
};

/** Live buttons on the public page. Without them (the profile preview) the buttons are only shown. */
export type MiniSiteActions = { call?: string | null; whatsapp?: string | null; direction?: string | null; locked?: boolean };

/** One badge in the (i) sheet: its mark, what it says, and a line under it. */
function BadgeLine({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  const { c } = useAg();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
      <View style={{ marginTop: 2 }}>{icon}</View>
      <View style={{ flex: 1 }}>
        <Txt font="bodyBold" size={14} color={c.inkStrong}>{title}</Txt>
        <Txt size={13} color={c.ink7}>{body}</Txt>
      </View>
    </View>
  );
}

/**
 * `ownerView`: the host is looking at their own page (the server's `own`), so the badge sheet
 * speaks to them ("Your aangan membership is active."); a traveller reads what the badges say.
 * `services`, `reviews`: the page's listings and reviews, placed where the host's order puts them.
 * `underAddress`: under the address bar, e.g. the owner's Your view / Guest view switch.
 * `extraActions`: under Call / WhatsApp / Direction, e.g. Request to book and Save.
 * `copyUrl`: the live page's address; the address bar gets a Copy button (the preview has none).
 */
export function HostMiniSite({ data, actions, ownerView = false, services, reviews, underAddress, extraActions, copyUrl }: {
  data: MiniSiteData; actions?: MiniSiteActions; ownerView?: boolean; services?: React.ReactNode; reviews?: React.ReactNode;
  underAddress?: React.ReactNode; extraActions?: React.ReactNode; copyUrl?: string;
}) {
  const { t } = useI18n();
  const styles = useAgStyles(makeStyles);
  const { c, dark } = useAg();
  // The badges keep their own fixed colours whatever the theme: the verified blue and the member gold.
  const VERIFIED = '#1D9BF0'; // fixed "verified" blue, the same on every theme
  const MEMBER = dark ? '#F0B90B' : '#7a5d00'; // fixed "member" gold; the brighter one reads on dark
  // The (i) beside the badges opens a sheet, so the page below never moves.
  const [badgeInfo, setBadgeInfo] = useState(false);
  // A photo opened full screen (cover, the host's photo or one of the gallery), as on the website.
  const [zoom, setZoom] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (!copyUrl) return;
    await Clipboard.setStringAsync(copyUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  // The business's own colour, darkened where needed so white text on it reads (businessTheme.ts).
  const accent = businessAccent(data.theme);
  const initial = (data.hostName || data.name || '?').trim().charAt(0).toUpperCase();
  const joined = data.joinedAt ? new Date(data.joinedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : null;
  const stars = Math.round(data.rating || 0);
  // Exact sizes: percentage widths inside a wrapping row left the photo tiles empty on Android.
  const { width } = useWindowDimensions();
  const thumb = Math.floor((Math.min(width, 760) - 32 - 12) / 3);
  const media = (u?: string) => (u ? fixMediaUrl(u) : undefined);
  const facts = [
    TYPE_LABEL[data.type] ?? data.type,
    data.experienceYears ? t(data.experienceYears === 1 ? 'profileExperienceOne' : 'profileExperience', { count: data.experienceYears }) : '',
    data.location ?? '',
  ].filter(Boolean).join(' · ');

  // The parts of the page the host can order and hide (Customise your page). The intro video
  // belongs to the story, so it moves and hides with About.
  const sections: Record<SiteSection, React.ReactNode> = {
    offers: data.items.length ? (
        <View style={[styles.pad, styles.section]}>
          <Txt font="bodyBold" size={11} color={c.ink7} letterSpacing={1.4} style={{ marginBottom: 8 }}>
            {t(ITEMS_TITLE[data.type] ?? 'miniItems').toUpperCase()}
          </Txt>
          <View style={styles.grid}>
            {data.items.map((it, i) => {
              const photo = it.photo || data.gallery[i];
              return (
                <View key={i} style={styles.tile}>
                  <View style={styles.tilePhoto}>
                    {photo ? <Image source={{ uri: media(photo) }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
                  </View>
                  <View style={{ padding: 10 }}>
                    <Txt font="bodyBold" size={13} color={c.inkStrong} numberOfLines={1}>{it.name}</Txt>
                    {it.price > 0 ? (
                      <Txt size={12} color={c.ink7}>
                        ₹{it.price.toLocaleString('en-IN')} {it.unit ? t(unitKey(it.unit)) : ''}
                      </Txt>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      ) : null,
    // The screen's own listing and review cards keep the width they had beside the mini-site.
    services: services ? <View style={styles.section}>{services}</View> : null,
    about: (
      <>
        {data.about || data.hostName || data.languages?.length ? (
        <View style={[styles.pad, styles.section]}>
          <Txt font="bodyBold" size={11} color={c.ink7} letterSpacing={1.4}>{t('miniAbout').toUpperCase()}</Txt>
          {data.hostName ? <Txt font="bodyBold" size={15} color={c.inkStrong} style={{ marginTop: 4 }}>{data.hostName}</Txt> : null}
          {data.about ? <Txt size={14} lineHeight={21} color={c.inkStrong} style={{ marginTop: 4 }}>{data.about}</Txt> : null}
          {data.languages?.length ? (
            <Txt size={12} color={c.ink7} style={{ marginTop: 6 }}>{t('detailSpeaks')}: {data.languages.join(', ')}</Txt>
          ) : null}
          {data.homeDelivery ? <Txt font="bodySemi" size={12} color={c.r} style={{ marginTop: 4 }}>{t('miniHomeDelivery')}</Txt> : null}
        </View>
      ) : null}
        {data.video && isVideoFile(data.video) ? (
        <View style={[styles.pad, styles.section]}>
          <Txt font="bodyBold" size={11} color={c.ink7} letterSpacing={1.4} style={{ marginBottom: 8 }}>
            {t('miniVideo').toUpperCase()}
          </Txt>
          <IntroVideo uri={fixMediaUrl(data.video)} />
        </View>
      ) : null}
      </>
    ),
    photos: data.gallery.length ? (
        <View style={[styles.pad, styles.section]}>
          <Txt font="bodyBold" size={11} color={c.ink7} letterSpacing={1.4} style={{ marginBottom: 8 }}>
            {t('miniPhotos').toUpperCase()}
          </Txt>
          <View style={styles.gallery}>
            {data.gallery.slice(0, 9).map((src, i) => (
              <Touch key={i} accessibilityRole="imagebutton" accessibilityLabel={t('miniViewPhoto')} onPress={() => setZoom(media(src)!)}
                style={[styles.galleryImg, { width: thumb, height: thumb }]} testID={`mini-site-photo-${i}`}>
                <Image source={{ uri: media(src) }} style={StyleSheet.absoluteFill} resizeMode="cover" />
              </Touch>
            ))}
          </View>
        </View>
      ) : null,
    reviews: reviews ? <View style={styles.section}>{reviews}</View> : null,
  };

  return (
    <View style={styles.page} testID="host-mini-site">
      <View style={styles.address}>
        <Globe size={13} color={c.ink7} />
        <Txt size={11} color={c.ink7} numberOfLines={1} style={{ flex: 1 }}>
          aanganerp.in/{data.type}/{data.slug || miniSiteSlug(data.name)}
        </Txt>
        {copyUrl ? (
          <Touch accessibilityRole="button" accessibilityLabel={t('miniCopyLink')} onPress={() => void copy()} hitSlop={10}
            style={styles.copy} testID="mini-site-copy">
            {copied ? <Check size={13} color={c.r} weight="bold" /> : <Copy size={13} color={c.inkStrong} />}
            <Txt font="bodyBold" size={11} color={copied ? c.r : c.inkStrong}>{t(copied ? 'miniCopied' : 'miniCopy')}</Txt>
          </Touch>
        ) : null}
      </View>

      {underAddress ? <View style={[styles.pad, { paddingTop: 10 }]}>{underAddress}</View> : null}

      {/* The host's notice ("Closed 1-5 Jan"): the first thing a traveller reads. */}
      {data.site?.notice ? (
        <View style={styles.notice} accessibilityRole="text" testID="mini-site-notice">
          <Megaphone size={18} color={accent ?? c.fail} />
          <Txt size={13} lineHeight={19} color={c.fail} style={{ flex: 1 }}>{data.site.notice}</Txt>
        </View>
      ) : null}

      <View style={[styles.cover, accent ? { backgroundColor: accent } : null]}>
        {data.cover ? <Image source={{ uri: media(data.cover) }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
        {data.cover ? (
          <Touch accessibilityRole="imagebutton" accessibilityLabel={t('miniViewPhoto')} onPress={() => setZoom(media(data.cover)!)}
            style={StyleSheet.absoluteFill} testID="mini-site-cover" />
        ) : null}
        {!data.available ? (
          <View style={styles.away}>
            <Txt font="bodyBold" size={11} color={c.inkStrong}>{t('miniNotTaking')}</Txt>
          </View>
        ) : null}
      </View>

      <View style={styles.pad}>
        <View style={[styles.dp, accent ? { backgroundColor: accent } : null]}>
          {data.avatar ? (
            <Touch accessibilityRole="imagebutton" accessibilityLabel={t('miniViewPhoto')} onPress={() => setZoom(media(data.avatar)!)}
              style={StyleSheet.absoluteFill} testID="mini-site-avatar">
              <Image source={{ uri: media(data.avatar) }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            </Touch>
          ) : (
            <Txt font="displayBlack" size={30} color={c.onR}>{initial}</Txt>
          )}
        </View>
        <View style={[styles.row, { marginTop: 12, flexWrap: 'wrap' }]}>
          <Txt font="displayBlack" size={22} color={c.inkStrong}>{data.name || t('miniYourBusiness')}</Txt>
          {data.verified ? (
            <View accessibilityLabel={t('miniVerified')} testID="badge-verified">
              <SealCheck size={20} color={VERIFIED} weight="fill" />
            </View>
          ) : null}
          {data.member ? (
            <View style={styles.member} testID="badge-member">
              <CrownSimple size={12} color={MEMBER} weight="fill" />
              <Txt font="bodyBold" size={11} color={MEMBER}>{t('miniMember')}</Txt>
            </View>
          ) : null}
          {data.verified || data.member ? (
            <Touch accessibilityRole="button" accessibilityLabel={t('miniBadgesInfo')} onPress={() => setBadgeInfo(true)}
              hitSlop={10} style={styles.info} testID="badge-info">
              <Info size={18} color={c.ink7} />
            </Touch>
          ) : null}
        </View>
        <Sheet visible={badgeInfo} onClose={() => setBadgeInfo(false)} title={t('miniBadgesInfo')}>
          <View style={{ gap: 14 }} testID="badge-info-panel">
            {data.verified ? (
              <BadgeLine icon={<SealCheck size={20} color={VERIFIED} weight="fill" />}
                title={t(ownerView ? 'badgeOwnVerified' : 'badgeGuestVerified')}
                body={t(ownerView ? 'badgeOwnVerifiedBody' : 'badgeGuestVerifiedBody')} />
            ) : null}
            {data.member ? (
              <BadgeLine icon={<CrownSimple size={20} color={MEMBER} weight="fill" />}
                title={t(ownerView ? 'badgeOwnMember' : 'badgeGuestMember')}
                body={t(ownerView ? 'badgeOwnMemberBody' : 'badgeGuestMemberBody')} />
            ) : ownerView ? (
              <BadgeLine icon={<CrownSimple size={20} color={c.ink7} />} title={t('badgeOwnNone')} body={t('badgeOwnNoneBody')} />
            ) : null}
          </View>
        </Sheet>
        {data.site?.tagline ? (
          <Txt size={15} lineHeight={22} color={c.inkStrong} style={{ marginTop: 2 }} testID="mini-site-tagline">{data.site.tagline}</Txt>
        ) : null}
        {facts ? <Txt size={13} color={c.ink7} style={{ marginTop: 2 }}>{facts}</Txt> : null}
        {joined ? <Txt size={12} color={c.ink7}>{t('miniJoined', { date: joined })}</Txt> : null}
        <View style={[styles.row, { marginTop: 6, gap: 2 }]}>
          {[1, 2, 3, 4, 5].map((i) => (
            <Star key={i} size={15} weight={i <= stars ? 'fill' : 'regular'} color={i <= stars ? c.star : c.hairline} />
          ))}
          <Txt size={12} color={c.ink7} style={{ marginLeft: 6 }}>
            {data.reviewCount ? t('miniReviews', { count: data.reviewCount }) : t('miniNew')}
          </Txt>
        </View>

        <View style={[styles.row, { marginTop: 16, gap: 8 }]}>
          <Action href={actions?.call} style={[styles.action, { backgroundColor: accent ?? c.r }]} testID="mini-call">
            <Phone size={15} color={c.onR} />
            <Txt font="bodyBold" size={12} color={c.onR}>{t('miniCall')}</Txt>
          </Action>
          {/* WhatsApp's own brand green, with white on it. */}
          <Action href={actions?.whatsapp} style={[styles.action, { backgroundColor: '#25D366' }]} testID="mini-whatsapp">
            <WhatsappLogo size={15} color="#FFFFFF" />
            <Txt font="bodyBold" size={12} color="#FFFFFF">WhatsApp</Txt>
          </Action>
          {/* Direction only where the page has one (a homestay, for travellers); the preview shows it. */}
          {!actions || actions.direction ? (
            <Action href={actions?.direction} style={[styles.action, styles.actionOutline]} testID="mini-direction">
              <NavigationArrow size={15} color={c.inkStrong} />
              <Txt font="bodyBold" size={12} color={c.inkStrong}>{t('miniDirection')}</Txt>
            </Action>
          ) : null}
        </View>
        {actions?.locked ? (
          <View style={[styles.row, { marginTop: 8, gap: 6 }]} testID="mini-locked">
            <Lock size={13} color={c.ink7} />
            <Txt size={11.5} color={c.ink7} style={{ flex: 1 }}>{t('miniLocked')}</Txt>
          </View>
        ) : null}
        {extraActions ? <View style={{ marginTop: 10 }}>{extraActions}</View> : null}
      </View>

      {/* What they offer, the story, the photos, the listings and the reviews, in the host's order. */}
      {shownSections(data.site).map((k) => <React.Fragment key={k}>{sections[k]}</React.Fragment>)}

      <Modal visible={!!zoom} transparent animationType="fade" onRequestClose={() => setZoom(null)} statusBarTranslucent>
        <View style={styles.zoom} testID="mini-site-zoom">
          {zoom ? <Image source={{ uri: zoom }} style={StyleSheet.absoluteFill} resizeMode="contain" accessibilityLabel={data.hostName || data.name} /> : null}
          <Touch accessibilityRole="button" accessibilityLabel={t('miniClose')} onPress={() => setZoom(null)} style={styles.zoomClose} testID="mini-site-zoom-close">
            {/* White on the black photo scrim. */}
            <X size={22} color="#FFFFFF" weight="bold" />
          </Touch>
        </View>
      </Modal>
      <View style={{ height: 24 }} />
    </View>
  );
}

/** A real link when there is an address to open; otherwise just the look of the button. */
function Action({ href, style, testID, children }: { href?: string | null; style: any; testID: string; children: React.ReactNode }) {
  if (!href) return <View style={[style, href === null && { opacity: 0.55 }]} testID={testID}>{children}</View>;
  return (
    <Touch accessibilityRole="link" onPress={() => void Linking.openURL(href).catch(() => {})} style={style} testID={testID}>
      {children}
    </Touch>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  page: { backgroundColor: c.page },
  copy: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, minHeight: 28, borderRadius: radius.pill, backgroundColor: c.surface },
  // Photo scrims: black and white alpha over the full-screen photo.
  zoom: { flex: 1, backgroundColor: 'rgba(0,0,0,0.94)' },
  zoomClose: { position: 'absolute', top: 48, right: 16, width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.16)' },
  address: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: c.soft },
  cover: { height: 150, backgroundColor: c.r, overflow: 'hidden' },
  away: { position: 'absolute', top: 10, right: 10, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: c.surface },
  pad: { paddingHorizontal: 16 },
  dp: {
    marginTop: -40, width: 84, height: 84, borderRadius: 20, overflow: 'hidden', borderWidth: 4, borderColor: c.page,
    backgroundColor: c.r, alignItems: 'center', justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  info: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.hairline },
  member: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: 'rgba(240,185,11,0.22)' }, // the fixed member gold, as a tint
  action: { flex: 1, height: 40, borderRadius: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  actionOutline: { borderWidth: 1, borderColor: c.hairline, backgroundColor: c.surface },
  section: { marginTop: 22 },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginHorizontal: 16, marginVertical: 10, padding: 12, borderRadius: radius.cardXs, backgroundColor: c.failBg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '48%', borderRadius: 16, borderWidth: 1, borderColor: c.hairline, overflow: 'hidden', backgroundColor: c.surface },
  tilePhoto: { aspectRatio: 4 / 3, backgroundColor: c.soft },
  gallery: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  galleryImg: { borderRadius: 8, overflow: 'hidden', backgroundColor: c.soft },
});
