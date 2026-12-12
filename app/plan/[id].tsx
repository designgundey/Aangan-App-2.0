import { useLocalSearchParams, useRouter } from 'expo-router';
import { Flag } from 'phosphor-react-native/src/icons/Flag';
import { Trash } from 'phosphor-react-native/src/icons/Trash';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { AgText, Box, Button, FieldError, Status, useAg, useAgStyles, type Ag } from '@/ag';
import { ApiError, isApiEnabled } from '@/api/client';
import { answerRequest, apiError, dayDate, deletePlan, fetchPlan, isNotVerified, updatePlan, type TripPlan } from '@/api/plans';
import { Body, ReportSheet, Screen, ScreenHeader, useToast } from '@/components';
import type { ReportTarget } from '@/components';
import { PlanAvatar, PlanCard } from '@/components/plans/PlanCard';
import { VerifyToPost } from '@/components/plans/VerifyToPost';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';

/**
 * One trip plan (website pages/PlanDetail.tsx, /plan/:id, the link Share sends): the card with Ask
 * to join, the day notes and the organiser's notes. The organiser also sees who asked to join and
 * confirms or declines each, and can delete the plan.
 */
export default function PlanDetail() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { id: rawId } = useLocalSearchParams<{ id?: string | string[] }>();
  const id = (Array.isArray(rawId) ? rawId[0] : rawId) ?? '';
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const { state } = useStore();
  const signedIn = state.signedIn && isApiEnabled();
  const [plan, setPlan] = useState<TripPlan | null>(null);
  const [status, setStatus] = useState<'loading' | 'missing' | 'error' | 'ok'>('loading');
  const [busy, setBusy] = useState<string | null>(null);
  const [report, setReport] = useState<ReportTarget | null>(null);
  // Posting a kept plan in the Feed needs a verified person; not verified yet shows how to get there.
  const [needVerify, setNeedVerify] = useState(false);

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      setPlan(await fetchPlan(id));
      setStatus('ok');
    } catch (e) {
      setStatus(e instanceof ApiError && e.status === 404 ? 'missing' : 'error');
    }
  }, [id]);
  useEffect(() => { void load(); }, [load, state.user.id]);

  const answer = async (userId: string, action: 'accept' | 'decline') => {
    setBusy(userId + action);
    try {
      setPlan(await answerRequest(id, userId, action));
    } catch (e) {
      toast.error(apiError(e, t('plAnswerFailed')));
    } finally {
      setBusy(null);
    }
  };

  const toFeed = async () => {
    setBusy('feed');
    try {
      setPlan(await updatePlan(id, { visibility: 'public' }));
      toast.success(t('plDone'));
    } catch (e) {
      if (isNotVerified(e)) setNeedVerify(true);
      else toast.error(apiError(e, t('plPostFailed')));
    } finally {
      setBusy(null);
    }
  };

  const remove = () => {
    Alert.alert(t('plDelete'), t('plDeleteConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('plDelete'),
        style: 'destructive',
        onPress: async () => {
          setBusy('delete');
          try {
            await deletePlan(id);
            toast.success(t('plDeleted'));
            router.replace('/feed' as never);
          } catch (e) {
            toast.error(apiError(e, t('plDeleteFailed')));
            setBusy(null);
          }
        },
      },
    ]);
  };

  if (status === 'loading') {
    return (
      <Screen>
        <ScreenHeader />
        <View style={styles.centre}><ActivityIndicator color={c.inkMuted} /></View>
      </Screen>
    );
  }
  if (status !== 'ok' || !plan) {
    return (
      <Screen>
        <ScreenHeader />
        <Body contentContainerStyle={styles.page}>
          <Box testID="plan-missing">
            <FieldError>{status === 'missing' ? t('plMissing') : t('plLoadFailed')}</FieldError>
            <View style={styles.flowbar}>
              {status === 'error' ? <Button size="sm" label={t('plRetry')} onPress={() => void load()} /> : null}
              <Button size="sm" go label={t('plSeeFeed')} onPress={() => router.replace('/feed' as never)} />
            </View>
          </Box>
        </Body>
      </Screen>
    );
  }

  const mine = !!plan.viewer?.is_organiser;
  const requests = plan.requests || [];
  const waiting = requests.filter((r) => r.status === 'pending');
  const inTrip = requests.filter((r) => r.status === 'accepted');

  return (
    <Screen>
      <ScreenHeader />
      <Body contentContainerStyle={styles.page} testID="plan-detail">
        <PlanCard plan={plan} onChange={setPlan} />

        {mine && plan.visibility === 'private' ? (
          <>
            <Status>{t('plPrivate')}</Status>
            {needVerify ? <VerifyToPost next={`/plan/${plan.id}`} /> : (
              <Button variant="primary" go label={t('plPostToFeed')} onPress={() => void toFeed()} disabled={busy !== null} testID="plan-to-feed" />
            )}
          </>
        ) : null}

        {mine ? (
          <Box style={{ gap: 8 }} testID="plan-requests">
            <AgText variant="section" accessibilityRole="header">{t('plRequestsH')}</AgText>
            {!waiting.length ? <AgText variant="small">{t('plNoRequests')}</AgText> : null}
            {waiting.map((r) => (
              <View key={r.user.id} style={styles.req} testID={`plan-req-${r.user.id}`}>
                <View style={styles.who}>
                  <PlanAvatar name={r.user.name} avatar={r.user.avatar} small />
                  <AgText variant="label" numberOfLines={1} style={{ flexShrink: 1 }}>{r.user.name}</AgText>
                </View>
                <View style={styles.reqBtns}>
                  <Button variant="primary" size="sm" label={t('plAccept')} onPress={() => void answer(r.user.id, 'accept')} disabled={busy !== null || plan.full}
                    style={styles.reqBtn} testID={`plan-accept-${r.user.id}`} />
                  <Button variant="stop" size="sm" label={t('plDecline')} onPress={() => void answer(r.user.id, 'decline')} disabled={busy !== null}
                    style={styles.reqBtn} testID={`plan-decline-${r.user.id}`} />
                </View>
              </View>
            ))}
            {plan.full && waiting.length > 0 ? <AgText variant="small">{t('plFullNote')}</AgText> : null}
            {inTrip.length > 0 ? (
              <>
                <AgText variant="eyebrow" style={{ marginTop: 8 }}>{t('plInTrip')}</AgText>
                {inTrip.map((r) => (
                  <View key={r.user.id} style={styles.req} testID={`plan-member-${r.user.id}`}>
                    <View style={styles.who}>
                      <PlanAvatar name={r.user.name} avatar={r.user.avatar} small />
                      <AgText variant="label" numberOfLines={1} style={{ flexShrink: 1 }}>{r.user.name}</AgText>
                    </View>
                    <Status tone="ok">{t('plConfirmed')}</Status>
                  </View>
                ))}
              </>
            ) : null}
          </Box>
        ) : null}

        {plan.days.length > 0 ? (
          <Box style={{ gap: 8 }}>
            <AgText variant="section" accessibilityRole="header">{t('plDayPlan')}</AgText>
            {plan.days.map((x) => (
              <View key={x.day} style={styles.dayline}>
                <AgText variant="label" style={{ fontSize: 15 }}>
                  {t('plDay')} {x.day}{plan.start_date ? ` · ${dayDate(plan.start_date, x.day - 1)}` : ''}
                </AgText>
                <AgText variant="body" style={{ flex: 1 }}>{x.text}</AgText>
              </View>
            ))}
          </Box>
        ) : null}

        {plan.notes ? (
          <Box style={{ gap: 8 }}>
            <AgText variant="section" accessibilityRole="header">{t('plNotesH')}</AgText>
            <AgText variant="body">{plan.notes}</AgText>
          </Box>
        ) : null}

        {plan.viewer?.join_status === 'accepted' ? (
          <Box>
            <AgText variant="small">{t('plAcceptedS')}</AgText>
          </Box>
        ) : null}

        <View style={styles.flowbar}>
          {mine ? (
            <Button variant="stop" size="sm" label={t('plDelete')} icon={<Trash size={18} color={c.fail} />} onPress={remove} disabled={busy !== null} testID="plan-delete" />
          ) : signedIn ? (
            <Button variant="text" size="sm" label={t('plReport')} icon={<Flag size={18} color={c.r} />} testID="plan-report"
              onPress={() => setReport({ type: 'plan', id: plan.id, authorId: plan.organiser.id, authorName: plan.organiser.name })} />
          ) : null}
        </View>
      </Body>
      <ReportSheet target={report} onClose={() => setReport(null)} onBlocked={() => router.replace('/feed' as never)}
        onNeedsAccount={() => router.push('/(onboarding)/login' as never)} />
    </Screen>
  );
}

const makeStyles = ({ c }: Ag) =>
  StyleSheet.create({
    page: { gap: 16, paddingTop: 12 },
    centre: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 64 },
    flowbar: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    req: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 8, borderTopWidth: 1, borderTopColor: c.hairline },
    who: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1, minWidth: 0 },
    reqBtns: { flexDirection: 'row', gap: 6 },
    reqBtn: { height: 44, minHeight: 44, paddingLeft: 12, paddingRight: 12 },
    dayline: { flexDirection: 'row', gap: 10 },
  });
