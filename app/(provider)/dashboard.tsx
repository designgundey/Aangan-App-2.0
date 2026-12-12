import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import { useFocusEffect, useRouter } from 'expo-router';
import { Copy } from 'phosphor-react-native/src/icons/Copy';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Share, StyleSheet, Switch, View } from 'react-native';

import { AgScope, AgSheet, AgText, Box, Button, Chip, Chips, Icon, MenuIcon, PageHead, Press, SecHead, Status, useAg, useAgStyles, type Ag, type IconName } from '@/ag';
import { myProvider, providerProfile, providerStats, setBusinessTaking, setListingTaking, type ProviderStatsDTO } from '@/api/endpoints';
import type { ListingDTO, ProviderDTO, ProviderProfileDTO } from '@/api/types';
import { ApprovalNotice, Body, DeliveryRequestsPanel, HostPassLine, HostReviewsCard, ListingMembershipCard, Photo, Screen, ScreenHeader, useToast } from '@/components';
import { useMyListings } from '@/data/useMyListings';
import { useI18n } from '@/i18n';
import { WEB_BASE } from '@/lib/legal';
import { waShare } from '@/lib/tripMessages';
import { BAND_ICON, TYPE_LABEL } from '@/provider/bookings/bookingStage';
import { NextStepCard } from '@/provider/dashboard/NextStepCard';
import { useStore } from '@/state/store';

/** The first time a host flips a listing's switch, the "what does this mean" sheet opens once. */
const TGSEEN = 'ag-host-tgseen';
const HELP_WA = '919093277919';
const BOOKINGS = '/(provider)/bookings';

/** Morning 5–11, afternoon 12–16, evening otherwise ("Good night" is a goodbye). */
function greetKey(hour = new Date().getHours()): 'hdGreetMorning' | 'hdGreetAfternoon' | 'hdGreetEvening' {
  if (hour >= 5 && hour < 12) return 'hdGreetMorning';
  if (hour >= 12 && hour < 17) return 'hdGreetAfternoon';
  return 'hdGreetEvening';
}

type Listing = Partial<ListingDTO>;

/** What a listing needs from the host right now, for the dashboard's filter (website listingState). */
type ListingState = 'on' | 'paused' | 'due';
function listingState(l: Listing, taking?: boolean): ListingState {
  const plan = l.plan;
  if (plan?.needed && (plan.lapsed || plan.grace?.paused)) return 'due';
  const on = taking ?? l.extras?.available !== false;
  return on ? 'on' : 'paused';
}

/**
 * The business dashboard, laid out as the website's (frontend/src/pages/ProviderDashboard.tsx):
 * the greeting, the type and place, the business name and its status; "Your listings" (one card
 * per listing with its photo, type, price, its own membership card, Website / Edit / Menu /
 * Bookings / Verification and its own Taking bookings switch, filtered by type and status, and
 * "Add more listings"); "Business overview" (four figures that open Bookings); the business-wide
 * switch when everything is paused; the next step; WhatsApp help until live; home delivery for
 * cafes and shops; ratings and reviews; and the share link. Per-type figures and points live on
 * the Bookings screen, as on the website. Shown with or without an active plan (the status then
 * reads Payment pending); a person with no business is offered the sign-up instead.
 */
export default function ProviderDashboard() {
  const { c } = useAg();
  const { t } = useI18n();
  const router = useRouter();
  const { state, usingApi } = useStore();

  if (!state.hydrated) return null;
  if (!state.provider) {
    // The stored host profile can be a launch behind: wait for this launch's answer first.
    if (usingApi && !state.providerChecked) {
      return (
        <Screen>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }} testID="dashboard-loading">
            <ActivityIndicator color={c.r} />
          </View>
        </Screen>
      );
    }
    return (
      <Screen>
        <ScreenHeader />
        <Body contentContainerStyle={{ gap: 16, paddingTop: 14 }}>
          <PageHead eyebrow={t('hdDashboardTitle')} title={t('hdNoBusinessTitle')} sub={t('hdNoBusinessNote')} />
          <Button variant="primary" go label={t('hdOnboard')} onPress={() => router.push('/provider/join' as never)} testID="onboard-cta" />
        </Body>
      </Screen>
    );
  }
  return <Dashboard />;
}

/**
 * The dashboard in the business's own colour (profile.theme, picked on Theme colour), as the website
 * wraps ProviderDashboard in themeVars(provider.theme). The page reports the colour once it has read
 * the business; until then it is the person's own.
 */
function Dashboard() {
  const [theme, setTheme] = useState<string | null>(null);
  return (
    <AgScope themeKey={theme}>
      <DashboardPage onTheme={setTheme} />
    </AgScope>
  );
}

function DashboardPage({ onTheme }: { onTheme: (theme: string | null) => void }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const { state, setMode, syncProviderInbox, syncProvider, usingApi } = useStore();
  const provider = state.provider!;
  const live = usingApi && state.signedIn;

  const { listings, reload: reloadListings } = useMyListings();
  const [me, setMe] = useState<ProviderDTO | null>(null);
  const [kyc, setKyc] = useState<ProviderProfileDTO | null>(null);
  const [stats, setStats] = useState<ProviderStatsDTO | null>(null);
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [stateFilter, setStateFilter] = useState<ListingState | 'all'>('all');
  const [tgPop, setTgPop] = useState(false);
  const [switching, setSwitching] = useState<string | null>(null);
  // A flipped switch shows its new place at once; the reloaded listings then agree with it.
  const [takingNow, setTakingNow] = useState<Record<string, boolean>>({});
  useEffect(() => setTakingNow({}), [listings]);
  const [photoW, setPhotoW] = useState(0);

  const loadMine = useCallback(() => {
    if (!live) return;
    void syncProviderInbox().catch(() => {});
    myProvider().then(setMe).catch(() => {});
    providerProfile().then(setKyc).catch(() => {});
    providerStats().then(setStats).catch(() => {});
  }, [live, syncProviderInbox]);

  // Every visit (back from editing a listing, paying, sending a document) shows what is current.
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      loadMine();
      if (firstFocus.current) firstFocus.current = false;
      else reloadListings();
    }, [loadMine, reloadListings])
  );

  const type = me?.business_type || provider.role;
  const typeLabel = (ty?: string) => (ty && TYPE_LABEL[ty] ? t(TYPE_LABEL[ty]) : ty ?? '');
  const icon = (ty?: string): IconName => (ty && BAND_ICON[ty]) || 'home';
  // As on the website, a business is live once it is active; documents earn the Verified tick.
  const active = me ? me.status === 'active' : provider.planActive;
  const liveOn = active;
  const missing = me?.profile_missing ?? [];
  const taking = me?.extras?.available !== false;
  const pagePath = me?.page_path ?? null;
  const pageUrl = pagePath ? `${WEB_BASE}${pagePath}` : '';
  const businessName = me?.business_name || provider.businessName;
  const location = me?.location ?? provider.location ?? '';
  const hostName = typeof me?.extras?.host_name === 'string' ? me.extras.host_name : '';
  // GET /providers/me sends the business colour as 	heme (from profile.theme).
  const theme = (me as { theme?: unknown } | null)?.theme ?? me?.extras?.theme;
  useEffect(() => onTheme(typeof theme === 'string' && theme ? theme : null), [theme, onTheme]);

  // Overview, as the website counts it: new requests, upcoming, completed, earned.
  const bookings = state.providerRequests;
  const nNew = bookings.filter((b) => b.status === 'pending').length;
  const nUp = bookings.filter((b) => (b.status === 'accepted' || b.status === 'confirmed') && !b.completed).length;
  const doneList = bookings.filter((b) => b.completed && b.status !== 'cancelled');
  const earned = doneList.reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
  const nAsk = bookings.filter((b) => b.awaitingHost === true).length;

  // Documents the team still needs (a missing or bounced document gets the "!" on the cards).
  const kycItems = kyc?.checklist.filter((item) => item.kind === 'kyc') ?? [];
  const docsDue = kycItems.some((item) => item.required && (item.state === 'missing' || item.state === 'rejected'));
  // Before the list loads, count what this type is asked for: homestays and drivers 3, the rest 2.
  const docsLabel = t('hdDocsN', { count: kycItems.filter((item) => item.required).length || (type === 'homestay' || type === 'driver' ? 3 : 2) });

  const greetName = String(hostName || state.user?.name || '').trim().split(/\s+/)[0] || '';

  const openBookings = () => router.push(BOOKINGS as never);
  const openDocs = () => router.push('/provider/kyc' as never);
  const editListing = (id: string, section?: string) =>
    router.push(`/provider/listing-editor?id=${id}${section ? `&section=${section}` : ''}` as never);
  const afterPaid = async () => {
    await syncProvider().catch(() => {});
    reloadListings();
    loadMine();
  };

  // The same switch for one listing (its own extras.available). The first time, explain it.
  const toggleListing = async (l: Listing, on: boolean) => {
    if (!l.id) return;
    const id = l.id;
    try {
      if (!(await AsyncStorage.getItem(TGSEEN))) {
        setTgPop(true);
        await AsyncStorage.setItem(TGSEEN, '1');
      }
    } catch {
      // The explanation is a nicety; the switch still works.
    }
    setSwitching(id);
    setTakingNow((m) => ({ ...m, [id]: on }));
    try {
      await setListingTaking(id, on);
      reloadListings();
    } catch (err) {
      setTakingNow((m) => {
        const { [id]: _gone, ...rest } = m;
        return rest;
      });
      toast.error((err as Error).message || t('hdCouldNotSave'));
    } finally {
      setSwitching(null);
    }
  };

  // "Taking bookings" for the whole business: the server copies it onto every listing.
  const toggleBusiness = async (on: boolean) => {
    setSwitching('business');
    try {
      await setBusinessTaking(on);
      myProvider().then(setMe).catch(() => {});
      reloadListings();
    } catch (err) {
      toast.error((err as Error).message || t('hdCouldNotSave'));
    } finally {
      setSwitching(null);
    }
  };

  const copy = () => {
    Clipboard.setStringAsync(pageUrl).then(() => toast.success(t('hdLinkCopied'))).catch(() => {});
  };
  const share = async () => {
    if (!pageUrl) return;
    const text = t('hdShareMessage', { name: businessName, url: pageUrl });
    try {
      await Share.share({ message: text, title: businessName });
    } catch {
      void Linking.openURL(waShare(text)).catch(() => {});
    }
  };

  // The next step: verification steps, a profile with gaps, documents left, or that the host is live.
  let nextStep: React.ReactNode = null;
  if (provider.approvalPending) {
    nextStep = <ApprovalNotice />;
  } else if (missing.length) {
    nextStep = (
      <NextStepCard testID="dashboard-profile-card" percent={kyc?.completion_percent} title={t('hdFinish')}
        detail={`${missing[0].label}${missing.length > 1 ? ` · ${t('hdNMore', { count: missing.length - 1 })}` : ''}`}
        goLabel={t('hdFinish')} onGo={() => router.push('/provider/profile' as never)} />
    );
  } else if (kyc && kyc.completion_percent < 100) {
    // Hosts who were live before approval was required: what is left, or that it is with the team.
    const actionable = kyc.checklist.filter((item) => item.state === 'missing' || item.state === 'rejected').length;
    nextStep = (
      <NextStepCard testID="kyc-progress-card" percent={kyc.completion_percent}
        title={actionable ? t('hdKycComplete') : t('hdKycReviewTitle')}
        detail={actionable ? t(actionable === 1 ? 'hdKycRemainingOne' : 'hdKycRemainingOther', { count: actionable }) : t('hdKycReviewMsg')}
        goLabel={actionable ? t('hdKycCompleteCta') : t('hdKycViewStatus')} onGo={openDocs} />
    );
  } else if (liveOn) {
    nextStep = (
      <Box style={styles.nextOk} testID="host-live-note">
        <Icon name="check" size={20} color={c.r} />
        <AgText variant="label" color={c.r} style={{ flex: 1 }}>{t('hdLiveNote')}</AgText>
      </Box>
    );
  }

  // Only the types and states this host actually has, each with its count.
  const takingOf = (l: Listing) => (l.id && l.id in takingNow ? takingNow[l.id] : undefined);
  const stateOf = (l: Listing) => listingState(l, takingOf(l));
  const types = [...new Set(listings.map((l) => l.type ?? ''))];
  const states = (['on', 'paused', 'due'] as ListingState[]).filter((st) => listings.some((l) => stateOf(l) === st));
  const stateLabel: Record<ListingState, string> = { on: t('hdFOn'), paused: t('hdFPaused'), due: t('hdFDue') };
  const shown = listings.filter((l) => (typeFilter === 'all' || l.type === typeFilter) && (stateFilter === 'all' || stateOf(l) === stateFilter));
  const photoH = photoW ? Math.round(photoW / 2) : 160;

  return (
    <Screen>
      <ScreenHeader />
      <Body contentContainerStyle={styles.body}>
        {/* The greeting comes first, above the business's type and name. */}
        <View style={{ gap: 2 }}>
          {greetName ? (
            <AgText variant="lead" style={styles.greet} testID="host-greeting">{t(greetKey(), { name: greetName })}</AgText>
          ) : null}
          <AgText variant="eyebrow">{`${typeLabel(type)} · ${location}`}</AgText>
          <AgText variant="pageTitle" accessibilityRole="header">{businessName || hostName}</AgText>
        </View>
        <View style={styles.statusRow}>
          <Status tone={liveOn ? 'ok' : 'pending'} testID="provider-status">
            {liveOn ? t('hdLive') : !active ? t('hdPaymentPending') : t('hdPendingReview')}
          </Status>
          {(kyc?.kyc_status ?? provider.kycStatus) === 'verified' ? (
            <Status tone="ok" testID="provider-verified">{t('detailVerified')}</Status>
          ) : null}
          {/* At the top, so a host who wants to book a trip themselves finds it straight away. */}
          <Button size="sm" go label={t('agSwitchTraveller')} style={{ marginLeft: 'auto' }}
            onPress={() => { setMode('tourist'); router.replace('/profile' as never); }} testID="switch-to-traveller" />
        </View>

        {/* ---------- Your listings ---------- */}
        <View style={styles.sec}>
          <SecHead title={`${t('hdYourListings')} ${listings.length}`} />
          {listings.length > 1 ? (
            <View style={{ gap: 8 }} testID="host-listing-filters">
              {types.length > 1 ? (
                <View accessibilityLabel={t('hdFType')}>
                  <Chips scroll>
                    <Chip label={`${t('hdAllListings')} (${listings.length})`} on={typeFilter === 'all'} onPress={() => setTypeFilter('all')} testID="host-filter-type-all" />
                    {types.map((ty) => (
                      <Chip key={ty} label={`${typeLabel(ty)} (${listings.filter((l) => (l.type ?? '') === ty).length})`} on={typeFilter === ty}
                        onPress={() => setTypeFilter(ty)} testID={`host-filter-type-${ty}`} />
                    ))}
                  </Chips>
                </View>
              ) : null}
              {states.length > 1 ? (
                <View accessibilityLabel={t('hdFState')}>
                  <Chips scroll>
                    <Chip label={t('hdFAll')} on={stateFilter === 'all'} onPress={() => setStateFilter('all')} testID="host-filter-state-all" />
                    {states.map((st) => (
                      <Chip key={st} label={`${stateLabel[st]} (${listings.filter((l) => stateOf(l) === st).length})`} on={stateFilter === st}
                        onPress={() => setStateFilter(st)} testID={`host-filter-state-${st}`} />
                    ))}
                  </Chips>
                </View>
              ) : null}
            </View>
          ) : null}

          {shown.length === 0 && listings.length > 0 ? (
            <AgText variant="small" testID="host-filter-empty">
              {t('hdFNone')}{' '}
              <AgText variant="small" color={c.r} onPress={() => { setTypeFilter('all'); setStateFilter('all'); }}>{t('hdFClear')}</AgText>
            </AgText>
          ) : null}

          {shown.map((l, i) => {
            const id = l.id ?? `listing-${i}`;
            const on = takingOf(l) ?? l.extras?.available !== false;
            const isMenu = l.type === 'cafe' || l.type === 'shop';
            const menuItems = l.extras?.[l.type === 'cafe' ? 'menu' : 'goods'];
            const price = Number(l.price) || 0;
            return (
              <View key={id} style={styles.lcard} testID={`host-listing-${id}`}
                onLayout={i === 0 ? (e) => setPhotoW(e.nativeEvent.layout.width) : undefined}>
                <Press accessibilityRole="button" accessibilityLabel={l.title} onPress={() => l.id && editListing(l.id)} testID={`edit-listing-${id}`}>
                  {l.image ? (
                    <Photo uri={l.image} height={photoH} label={l.title} />
                  ) : (
                    <View style={[styles.lphoto, { height: photoH }]}><Icon name={icon(l.type)} size={40} color={c.r} /></View>
                  )}
                </Press>
                <View style={styles.lbody}>
                  <View style={styles.gtag}>
                    <Icon name={icon(l.type)} size={12} color={c.r} />
                    <AgText variant="tag" color={c.r} style={styles.gtagText}>{typeLabel(l.type)}</AgText>
                  </View>
                  <AgText variant="lead">{l.title}</AgText>
                  <AgText variant="small">
                    {l.location ?? ''}{price > 0 ? ` · ${t('hdFrom')} ₹${price.toLocaleString('en-IN')}` : ''}
                  </AgText>
                  {/* Each listing's own membership card (one yearly membership per listing, 2026-11-25). */}
                  {l.plan ? <ListingMembershipCard listing={l} onPaid={afterPaid} /> : i === 0 ? <HostPassLine /> : null}
                  <View style={styles.lacts}>
                    {pagePath ? (
                      <ActButton icon="globe" go label={t('hdSite')} onPress={() => router.push(`/host${pagePath}` as never)}
                        testID={i === 0 ? 'host-page-open' : undefined} />
                    ) : null}
                    {/* Edit and Menu open this listing's own page (its menu or goods are its own). */}
                    <ActButton icon="person" go label={t('hdEdit')} onPress={() => l.id && editListing(l.id)} testID={`host-edit-${id}`} />
                    {isMenu ? (
                      <ActButton icon="cup" go label={t('hdMenuN', { count: Array.isArray(menuItems) ? menuItems.length : 0 })}
                        onPress={() => l.id && editListing(l.id, 'menu')} testID={i === 0 ? 'host-menu-open' : undefined} />
                    ) : null}
                    <ActButton icon="t_trip" label={t('hdBookings')} badge={nAsk > 0 ? String(nAsk) : undefined} onPress={openBookings}
                      testID={i === 0 ? 'tab-bookings' : undefined} />
                    <ActButton icon="check" label={docsLabel} badge={docsDue ? '!' : undefined} warn onPress={openDocs}
                      testID={i === 0 ? 'tab-profile' : undefined} />
                    <View style={styles.tgrow}>
                      <Switch value={on} disabled={switching === l.id} onValueChange={(v) => void toggleListing(l, v)}
                        accessibilityLabel={`${t('hdTaking')}: ${l.title ?? ''}`} testID={`listing-taking-${id}`}
                        trackColor={{ true: c.r, false: c.hairline }} thumbColor="#FFFFFF" />
                      <Press accessibilityRole="button" accessibilityLabel={t('hdTgWhat')} onPress={() => setTgPop(true)} hitSlop={8}
                        style={styles.tginfo} testID={`listing-taking-info-${id}`}>
                        <Icon name="bell" size={18} color={c.r} />
                      </Press>
                    </View>
                  </View>
                </View>
              </View>
            );
          })}
          {listings.length === 0 ? <HostPassLine /> : null}
          <Press accessibilityRole="button" onPress={() => router.push('/provider/setup?add=1' as never)} style={styles.add} testID="add-listing-cta">
            <Icon name="plus" size={26} color={c.r} />
            <AgText variant="label" color={c.r}>{t('hdAddMore')}</AgText>
          </Press>
        </View>

        {/* ---------- Business overview ---------- */}
        <View style={styles.sec}>
          <SecHead title={t('hdOverview')} />
          <View style={styles.stats} testID="host-figures">
            {([
              [String(nNew), 'hdStatNew', nNew > 0],
              [String(nUp), 'hdStatUpcoming', false],
              [String(doneList.length), 'hdStatCompleted', false],
              [`₹${earned.toLocaleString('en-IN')}`, 'hdStatEarned', false],
            ] as const).map(([value, key, hot]) => (
              <Press key={key} accessibilityRole="button" onPress={openBookings} style={[styles.stat, hot && { borderColor: c.pending }]} testID={`host-stat-${key}`}>
                <AgText variant="price" color={hot ? c.pending : c.inkStrong} numberOfLines={1} adjustsFontSizeToFit>{value}</AgText>
                <AgText variant="tileSub" style={styles.statLabel}>{t(key)}</AgText>
              </Press>
            ))}
          </View>
        </View>

        {/* Each listing has its own switch; this business-wide one stays only to undo a pause of everything. */}
        {me && !taking ? (
          <Box style={styles.switchBox} testID="business-taking-box">
            <View style={{ flex: 1, gap: 2 }}>
              <AgText variant="lead">{t('hdTaking')}</AgText>
              <AgText variant="small">{taking ? t('hdAvailOn') : t('hdAvailOff')}</AgText>
            </View>
            <Switch value={taking} disabled={switching === 'business'} onValueChange={(v) => void toggleBusiness(v)}
              accessibilityLabel={t('hdTaking')} testID="business-taking" trackColor={{ true: c.r, false: c.hairline }} thumbColor="#FFFFFF" />
          </Box>
        ) : null}

        {nextStep}

        {!liveOn ? (
          <Box style={{ gap: 12 }} testID="host-help-whatsapp">
            <View style={styles.helpRow}>
              <MenuIcon icon="wa" />
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <AgText variant="lead">{t('hdHelpH')}</AgText>
                <AgText variant="small">{t('hdHelpS')}</AgText>
              </View>
            </View>
            <Button icon="wa" label={t('hdHelpBtn')} testID="host-help-open"
              onPress={() => void Linking.openURL(`https://wa.me/${HELP_WA}?text=${encodeURIComponent(`${t('hdHelpMsg')} ${businessName} (${typeLabel(type)}, ${location})`)}`).catch(() => {})} />
          </Box>
        ) : null}

        {/* Home delivery is for cafes and shops only. */}
        {type === 'cafe' || type === 'shop' ? <DeliveryRequestsPanel /> : null}
        <HostReviewsCard stats={stats} />

        {pageUrl ? (
          <View style={styles.share} testID="host-page-card">
            <View style={{ flex: 1, minWidth: 0 }}>
              <AgText variant="small">{t('hdShare')}</AgText>
              {!liveOn ? <AgText variant="small">{me?.plan_active ? t('hdPrivateApproved') : t('hdPrivateActive')}</AgText> : null}
            </View>
            <View style={styles.shareActs}>
              <Press accessibilityRole="button" accessibilityLabel={t('hdCopyLink')} onPress={copy} style={styles.rowic} testID="host-page-copy">
                <Copy size={18} color={c.r} />
              </Press>
              <Press accessibilityRole="button" accessibilityLabel={t('hdShare')} onPress={() => void share()} style={styles.rowic} testID="host-page-share">
                <Icon name="share" size={18} color={c.r} />
              </Press>
            </View>
          </View>
        ) : null}
      </Body>

      <AgSheet visible={tgPop} onClose={() => setTgPop(false)} title={t('hdTaking')} testID="host-taking-help">
        <View style={{ gap: 12 }}>
          <MenuIcon icon="t_trip" />
          <AgText variant="small">
            <AgText variant="small" color={c.ok} style={styles.bold}>{t('hdOn')}</AgText> {t('hdTgOn')}
          </AgText>
          <AgText variant="small">
            <AgText variant="small" color={c.fail} style={styles.bold}>{t('hdOff')}</AgText> {t('hdTgOff')}
          </AgText>
          <Button variant="primary" label={t('hdTgOk')} onPress={() => setTgPop(false)} testID="host-taking-help-ok" />
        </View>
      </AgSheet>
    </Screen>
  );
}

/** A listing card's action (.ag-host-lacts .ag-btn): 40 high, icon, label, an optional count badge. */
function ActButton({ icon, label, badge, warn, go, onPress, testID }: {
  icon: IconName; label: string; badge?: string; warn?: boolean; go?: boolean; onPress: () => void; testID?: string;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  return (
    <Press accessibilityRole="button" accessibilityLabel={badge ? `${label} (${badge})` : label} onPress={onPress} style={styles.act} testID={testID}>
      <Icon name={icon} size={16} color={c.r} />
      <AgText variant="buttonSmall" style={{ fontSize: 12 }} numberOfLines={1}>{label}</AgText>
      {badge ? (
        <View style={[styles.badge, { backgroundColor: warn ? c.pending : c.r }]}>
          <AgText variant="badge" color={warn ? c.pendingBg : c.onR}>{badge}</AgText>
        </View>
      ) : null}
      {go ? (
        <View style={styles.go}><Icon name="arrowne" size={14} color={c.r} /></View>
      ) : null}
    </Press>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  body: { gap: 14, paddingTop: 14 },
  // .ag-host-greet: 18 over 24.
  greet: { fontSize: 18, lineHeight: 24, marginBottom: 4 },
  statusRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  sec: { gap: 10 },
  // .ag-host-lcard
  lcard: { overflow: 'hidden', borderRadius: 22, borderWidth: 1, borderColor: c.warmline, backgroundColor: c.creme },
  lphoto: { alignItems: 'center', justifyContent: 'center', backgroundColor: c.rTint },
  lbody: { padding: 14, gap: 4 },
  gtag: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: c.rTint },
  gtagText: { fontSize: 10, lineHeight: 14, fontFamily: 'NotoSans_600SemiBold' },
  lacts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 8 },
  act: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: c.outline, backgroundColor: c.surface },
  go: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, borderColor: c.r, alignItems: 'center', justifyContent: 'center', marginRight: -6 },
  badge: { minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  tgrow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tginfo: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  // .ag-host-add: a dashed accent tile.
  add: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 72, borderWidth: 1, borderStyle: 'dashed', borderColor: c.r, borderRadius: 16 },
  // .ag-host-stats: four across.
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, minWidth: 0, gap: 2, paddingVertical: 12, paddingHorizontal: 10, borderWidth: 1, borderColor: c.hairline, borderRadius: 14, backgroundColor: c.surface },
  statLabel: { fontSize: 11, lineHeight: 14, letterSpacing: 0 },
  switchBox: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nextOk: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  helpRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  share: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 6 },
  shareActs: { flexDirection: 'row', gap: 8 },
  rowic: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: c.outline, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' },
  bold: { fontFamily: 'NotoSans_600SemiBold' },
});
