import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { ChatCircleText } from 'phosphor-react-native/src/icons/ChatCircleText';
import { Coffee } from 'phosphor-react-native/src/icons/Coffee';
import { Copy } from 'phosphor-react-native/src/icons/Copy';
import { Heart } from 'phosphor-react-native/src/icons/Heart';
import { House } from 'phosphor-react-native/src/icons/House';
import { Medal } from 'phosphor-react-native/src/icons/Medal';
import { Sparkle } from 'phosphor-react-native/src/icons/Sparkle';
import { Star } from 'phosphor-react-native/src/icons/Star';
import { Storefront } from 'phosphor-react-native/src/icons/Storefront';
import { Suitcase } from 'phosphor-react-native/src/icons/Suitcase';
import { Users } from 'phosphor-react-native/src/icons/Users';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Share, StyleSheet, TextInput, View } from 'react-native';

import { AgText, Box, Button, Icon, IconButton, Press, useAg, useAgStyles, type Ag } from '@/ag';
import { api, isApiEnabled } from '@/api/client';
import { getReferrals } from '@/api/endpoints';
import { WEB_BASE } from '@/lib/legal';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { radius, touch } from '@/theme';

import { travellerPointsRows } from '@/lib/pointsRules';

import { PointsRules } from './PointsRules';
import { useToast } from './Toast';
import { Txt } from './Txt';
import { Card, Touch } from './ui';

/**
 * The traveller dashboard from the board: Aangan Points, Aangan Awards, total travel (trips,
 * homestays, cafes, local shops) and feedback for aangan. The pass card and referrals already sit
 * on the Profile screen. Numbers come from GET /api/users/me/dashboard; the website shows the same
 * panels (frontend/src/components/TravellerPanels.tsx).
 */
type Dashboard = {
  points: number;
  awards: { id: string; earned: boolean; progress: number; goal: number }[];
  totals: { trips: number; homestays: number; cafes: number; shops: number };
  referrals?: { joined: number };
  profile?: { complete: boolean; missing: string[] };
  points_rules?: Parameters<typeof travellerPointsRows>[0];
  points_breakdown?: Parameters<typeof travellerPointsRows>[1];
};

const AWARD_TEXT: Record<string, { title: string; how: string }> = {
  first_trip: { title: 'First trip', how: 'Finish your first booking' },
  homestay_explorer: { title: 'Homestay explorer', how: 'Stay at 3 homestays' },
  cafe_hopper: { title: 'Cafe hopper', how: 'Visit 3 cafes' },
  local_supporter: { title: 'Local supporter', how: 'Buy from 3 local shops' },
  road_tripper: { title: 'Road tripper', how: 'Take 3 rides or guided trips' },
  storyteller: { title: 'Storyteller', how: 'Write 3 reviews' },
  connector: { title: 'Connector', how: 'Invite a friend who joins' },
  pass_holder: { title: 'Pass holder', how: 'Take the aangan pass' },
  profile_complete: { title: 'All set', how: 'Complete your profile' },
};

export function TravellerPanels() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const toast = useToast();
  const { state } = useStore();
  const router = useRouter();
  const [data, setData] = useState<Dashboard | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const live = state.signedIn && isApiEnabled();

  useEffect(() => {
    if (!live) return;
    let on = true;
    api
      .get<Dashboard>('/api/users/me/dashboard', { auth: true })
      .then((d) => on && setData(d))
      .catch(() => {});
    getReferrals().then((r) => on && setCode(r.code)).catch(() => {});
    return () => {
      on = false;
    };
  }, [live, state.bookings.length]);

  if (!live) return null;

  const send = async () => {
    if (message.trim().length < 5) {
      toast.error(t('appFeedbackTooShort'));
      return;
    }
    setSending(true);
    try {
      await api.post('/api/feedback/aangan', { message: message.trim(), rating: rating || null }, { auth: true });
      setMessage('');
      setRating(0);
      toast.success(t('appFeedbackThanks'));
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSending(false);
    }
  };

  // The website's six figures: the four totals, Saved (opens Saved) and Friends joined.
  const totals = data
    ? [
        { label: t('totalTrips'), value: data.totals.trips, Icon: Suitcase },
        { label: t('totalHomestays'), value: data.totals.homestays, Icon: House },
        { label: t('totalCafes'), value: data.totals.cafes, Icon: Coffee },
        { label: t('totalShops'), value: data.totals.shops, Icon: Storefront },
        { label: t('b3Saved'), value: state.savedIds.length, Icon: Heart, go: '/saved', testID: 'dashboard-saved' },
        { label: t('b3FriendsJoined'), value: data.referrals?.joined ?? 0, Icon: Users },
      ]
    : [];

  // Opens sign-in with the code filled in (the website's Login reads ?ref=).
  const inviteLink = `${WEB_BASE}/login?ref=${encodeURIComponent(code || '')}`;
  const shareInvite = async () => {
    if (!code) return;
    try {
      await Share.share({ message: t('b3ShareText', { code, link: inviteLink }) });
    } catch {
      /* closed */
    }
  };
  const copyCode = () => {
    if (!code) return;
    void Clipboard.setStringAsync(code).then(() => toast.success(t('b3CodeCopied'))).catch(() => {});
  };

  return (
    <View style={{ gap: 12, marginTop: 12 }} testID="traveller-panels">
      {!data ? (
        <ActivityIndicator color={c.r} style={{ marginVertical: 12 }} />
      ) : (
        <>
          {data.profile && !data.profile.complete ? (
            <Press accessibilityRole="link" onPress={() => router.push('/edit-profile' as never)} testID="panel-finish-profile">
              <Box tone="blush" flat style={styles.nudge}>
                <View style={styles.micon}><Icon name="person" size={20} color={c.r} /></View>
                <AgText variant="body" color={c.inkStrong} style={{ flex: 1 }}>
                  <AgText variant="body" color={c.inkStrong} style={{ fontFamily: 'NotoSans_500Medium' }}>{t('b3FinishProfile')}</AgText>
                  {` ${t('b3FinishProfileRest', { left: data.profile.missing.length })}`}
                </AgText>
                <Icon name="arrowne" size={18} color={c.r} />
              </Box>
            </Press>
          ) : null}
          <View style={styles.points} testID="panel-points">
            <View style={styles.row}>
              <Sparkle size={14} color={c.rPress} />
              <Txt font="bodyBold" size={11} color={c.rPress} style={{ letterSpacing: 1 }}>
                {t('aanganPoints').toUpperCase()}
              </Txt>
            </View>
            <Txt font="displayBlack" size={34} color={c.rPress} style={{ marginTop: 4 }}>
              {data.points.toLocaleString('en-IN')}
            </Txt>
            {data.points_rules ? (
              <PointsRules rows={travellerPointsRows(data.points_rules, data.points_breakdown)} color={c.rPress} testID="panel-points-rules" />
            ) : (
              <Txt size={12} color={c.rPress}>
                {t('pointsRule')}
              </Txt>
            )}
          </View>

          <View style={styles.totals} testID="panel-totals">
            {totals.map(({ label, value, Icon: Glyph, go, testID }) => {
              const card = (
                <Card key={label} style={go ? styles.totalIn : styles.total} testID={go ? undefined : testID}>
                  <Glyph size={17} color={c.r} />
                  <Txt font="displayBlack" size={22} style={{ marginTop: 4 }}>
                    {value}
                  </Txt>
                  <Txt size={11} color={c.inkMuted} numberOfLines={1}>
                    {label}
                  </Txt>
                </Card>
              );
              return go ? (
                <Press key={label} accessibilityRole="link" accessibilityLabel={label} style={styles.total} onPress={() => router.push(go as never)} testID={testID}>
                  {card}
                </Press>
              ) : card;
            })}
          </View>

          <Button go label={t('bkSeeTrips')} onPress={() => router.push('/trips' as never)} style={{ alignSelf: 'flex-start' }} testID="dashboard-my-trips" />

          {/* Invite a friend, with the referral code (website panel-referrals). */}
          <Box style={{ gap: 10 }} testID="panel-referrals">
            <AgText variant="body">{t('b3ShareFriend')}</AgText>
            {code ? (
              <View style={[styles.row, { flexWrap: 'wrap', gap: 8 }]}>
                <View style={styles.code}><AgText variant="lead" selectable>{code}</AgText></View>
                <AgText variant="small" style={{ flex: 1 }}>{t('b3Joined', { n: data.referrals?.joined ?? 0 })}</AgText>
                <IconButton small icon={<Copy size={16} color={c.inkStrong} />} label={t('b3CopyCode')} onPress={copyCode} testID="panel-copy-code" />
              </View>
            ) : null}
            <View style={{ alignSelf: 'flex-start' }}>
              <IconButton icon="share" tint label={t('b3Invite')} disabled={!code} onPress={() => void shareInvite()} testID="panel-share-invite" />
            </View>
          </Box>

          <Card style={styles.box} testID="panel-awards">
            <View style={[styles.row, { justifyContent: 'space-between' }]}>
              <View style={styles.row}>
                <Medal size={18} color={c.star} />
                <Txt font="displayBold" size={16}>
                  {t('aanganAwards')}
                </Txt>
              </View>
              <Txt font="bodyBold" size={11.5} color={c.inkMuted}>
                {data.awards.filter((a) => a.earned).length} / {data.awards.length}
              </Txt>
            </View>
            <View style={styles.awards}>
              {data.awards.map((a) => {
                const text = AWARD_TEXT[a.id] ?? { title: a.id, how: '' };
                return (
                  <View key={a.id} style={[styles.award, a.earned && styles.awardOn]} testID={`award-${a.id}`}>
                    <Medal size={20} weight={a.earned ? 'fill' : 'regular'} color={a.earned ? c.star : c.inkMuted} />
                    <Txt font="bodyBold" size={12.5} style={{ marginTop: 3 }} numberOfLines={1}>
                      {text.title}
                    </Txt>
                    <Txt size={10.5} lineHeight={14} color={c.inkMuted} numberOfLines={2}>
                      {text.how}
                    </Txt>
                    {!a.earned && a.goal > 1 ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
                        <View style={[styles.bar, { flex: 1, marginTop: 0 }]}>
                          <View style={[styles.barFill, { width: `${(a.progress / a.goal) * 100}%` }]} />
                        </View>
                        <Txt font="bodyBold" size={10.5} color={c.inkMuted}>
                          {a.progress}/{a.goal}
                        </Txt>
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>
          </Card>
        </>
      )}

      <Card style={styles.box} testID="panel-feedback">
        <View style={styles.row}>
          <ChatCircleText size={18} color={c.r} />
          <Txt font="displayBold" size={16}>
            {t('feedbackForAangan')}
          </Txt>
        </View>
        <Txt size={12.5} color={c.inkMuted} style={{ marginTop: 2 }}>
          {t('feedbackLead')}
        </Txt>
        <View style={[styles.row, { marginTop: 8 }]}>
          {[1, 2, 3, 4, 5].map((n) => (
            // Each star is a full 44px button: with hitSlop on a 24px icon the five overlapped
            // and were hard to hit on a phone (audit 2026-11-08).
            <Touch
              key={n}
              accessibilityRole="button"
              accessibilityLabel={`${n} of 5`}
              onPress={() => setRating(rating === n ? 0 : n)}
              style={{ width: touch, height: touch, alignItems: 'center', justifyContent: 'center' }}
            >
              <Star size={24} weight={n <= rating ? 'fill' : 'regular'} color={n <= rating ? c.star : c.inkMuted} />
            </Touch>
          ))}
        </View>
        <TextInput
          value={message}
          onChangeText={setMessage}
          multiline
          maxLength={2000}
          placeholder={t('appFeedbackPlaceholder')}
          placeholderTextColor={c.inkFaint}
          style={styles.input}
          testID="feedback-message"
        />
        <Touch accessibilityRole="button" onPress={() => void send()} disabled={sending} style={[styles.send, sending && { opacity: 0.6 }]} testID="feedback-send">
          <Txt font="bodyBold" size={13} color={c.onR}>
            {sending ? t('feedbackSending') : t('feedbackSend')} →
          </Txt>
        </Touch>
      </Card>
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nudge: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  micon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface },
  code: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: c.soft },
  points: { backgroundColor: c.blush, borderRadius: radius.card, padding: 16 },
  totals: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  total: { width: '47%', flexGrow: 1, padding: 12 },
  totalIn: { padding: 12 },
  box: { padding: 14 },
  awards: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  award: {
    width: '31%',
    flexGrow: 1,
    padding: 9,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: c.hairline,
    backgroundColor: c.page,
  },
  awardOn: { borderColor: c.blush2, backgroundColor: c.rTint },
  bar: { height: 4, borderRadius: 2, backgroundColor: c.hairline, marginTop: 6, overflow: 'hidden' },
  barFill: { height: 4, backgroundColor: c.r },
  input: {
    marginTop: 8,
    minHeight: 76,
    borderWidth: 1,
    borderColor: c.hairline,
    borderRadius: 12,
    padding: 10,
    textAlignVertical: 'top',
    color: c.inkStrong,
    fontFamily: 'NotoSans_500Medium',
    fontSize: 13.5,
  },
  send: {
    marginTop: 10,
    alignSelf: 'flex-start',
    height: touch,
    paddingHorizontal: 18,
    borderRadius: touch / 2,
    backgroundColor: c.r,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
