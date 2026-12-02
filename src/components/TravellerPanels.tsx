import { ChatCircleText, Coffee, House, Medal, Sparkle, Star, Storefront, Suitcase } from 'phosphor-react-native';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, TextInput, View } from 'react-native';

import { api, isApiEnabled } from '@/api/client';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors, radius, touch } from '@/theme';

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

const GOLD = '#C69108';

export function TravellerPanels() {
  const { t } = useI18n();
  const toast = useToast();
  const { state } = useStore();
  const [data, setData] = useState<Dashboard | null>(null);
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

  const totals = data
    ? [
        { label: t('totalTrips'), value: data.totals.trips, Icon: Suitcase },
        { label: t('totalHomestays'), value: data.totals.homestays, Icon: House },
        { label: t('totalCafes'), value: data.totals.cafes, Icon: Coffee },
        { label: t('totalShops'), value: data.totals.shops, Icon: Storefront },
      ]
    : [];

  return (
    <View style={{ gap: 12, marginTop: 12 }} testID="traveller-panels">
      {!data ? (
        <ActivityIndicator color={colors.green} style={{ marginVertical: 12 }} />
      ) : (
        <>
          <View style={styles.points} testID="panel-points">
            <View style={styles.row}>
              <Sparkle size={14} color="#0E4A4F" />
              <Txt font="bodyBold" size={11} color="#0E4A4F" style={{ letterSpacing: 1 }}>
                {t('aanganPoints').toUpperCase()}
              </Txt>
            </View>
            <Txt font="displayBlack" size={34} color="#0E4A4F" style={{ marginTop: 4 }}>
              {data.points.toLocaleString('en-IN')}
            </Txt>
            {data.points_rules ? (
              <PointsRules rows={travellerPointsRows(data.points_rules, data.points_breakdown)} color="#0E4A4F" testID="panel-points-rules" />
            ) : (
              <Txt size={12} color="#0E4A4F">
                {t('pointsRule')}
              </Txt>
            )}
          </View>

          <View style={styles.totals} testID="panel-totals">
            {totals.map(({ label, value, Icon }) => (
              <Card key={label} style={styles.total}>
                <Icon size={17} color={colors.pine} />
                <Txt font="displayBlack" size={22} style={{ marginTop: 4 }}>
                  {value}
                </Txt>
                <Txt size={11} color={colors.textMuted} numberOfLines={1}>
                  {label}
                </Txt>
              </Card>
            ))}
          </View>

          <Card style={styles.box} testID="panel-awards">
            <View style={[styles.row, { justifyContent: 'space-between' }]}>
              <View style={styles.row}>
                <Medal size={18} color={GOLD} />
                <Txt font="displayBold" size={16}>
                  {t('aanganAwards')}
                </Txt>
              </View>
              <Txt font="bodyBold" size={11.5} color={colors.textMuted}>
                {data.awards.filter((a) => a.earned).length} / {data.awards.length}
              </Txt>
            </View>
            <View style={styles.awards}>
              {data.awards.map((a) => {
                const text = AWARD_TEXT[a.id] ?? { title: a.id, how: '' };
                return (
                  <View key={a.id} style={[styles.award, a.earned && styles.awardOn]} testID={`award-${a.id}`}>
                    <Medal size={20} weight={a.earned ? 'fill' : 'regular'} color={a.earned ? GOLD : colors.textMuted} />
                    <Txt font="bodyBold" size={12.5} style={{ marginTop: 3 }} numberOfLines={1}>
                      {text.title}
                    </Txt>
                    <Txt size={10.5} lineHeight={14} color={colors.textMuted} numberOfLines={2}>
                      {text.how}
                    </Txt>
                    {!a.earned && a.goal > 1 ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
                        <View style={[styles.bar, { flex: 1, marginTop: 0 }]}>
                          <View style={[styles.barFill, { width: `${(a.progress / a.goal) * 100}%` }]} />
                        </View>
                        <Txt font="bodyBold" size={10.5} color={colors.textMuted}>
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
          <ChatCircleText size={18} color={colors.pine} />
          <Txt font="displayBold" size={16}>
            {t('feedbackForAangan')}
          </Txt>
        </View>
        <Txt size={12.5} color={colors.textMuted} style={{ marginTop: 2 }}>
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
              <Star size={24} weight={n <= rating ? 'fill' : 'regular'} color={n <= rating ? GOLD : colors.textMuted} />
            </Touch>
          ))}
        </View>
        <TextInput
          value={message}
          onChangeText={setMessage}
          multiline
          maxLength={2000}
          placeholder={t('appFeedbackPlaceholder')}
          placeholderTextColor={colors.textFaint}
          style={styles.input}
          testID="feedback-message"
        />
        <Touch accessibilityRole="button" onPress={() => void send()} disabled={sending} style={[styles.send, sending && { opacity: 0.6 }]} testID="feedback-send">
          <Txt font="bodyBold" size={13} color="#FFFFFF">
            {sending ? t('feedbackSending') : t('feedbackSend')} →
          </Txt>
        </Touch>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  points: { backgroundColor: '#DDF0F1', borderRadius: radius.card, padding: 16 },
  totals: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  total: { width: '47%', flexGrow: 1, padding: 12 },
  box: { padding: 14 },
  awards: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  award: {
    width: '31%',
    flexGrow: 1,
    padding: 9,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  awardOn: { borderColor: 'rgba(198,145,8,0.4)', backgroundColor: '#FFF8E6' },
  bar: { height: 4, borderRadius: 2, backgroundColor: colors.border, marginTop: 6, overflow: 'hidden' },
  barFill: { height: 4, backgroundColor: colors.button },
  input: {
    marginTop: 8,
    minHeight: 76,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 10,
    textAlignVertical: 'top',
    color: colors.text,
    fontFamily: 'NotoSans_500Medium',
    fontSize: 13.5,
  },
  send: {
    marginTop: 10,
    alignSelf: 'flex-start',
    height: touch,
    paddingHorizontal: 18,
    borderRadius: touch / 2,
    backgroundColor: colors.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
