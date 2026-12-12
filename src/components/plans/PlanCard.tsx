import { useRouter } from 'expo-router';
import { EyeSlash } from 'phosphor-react-native/src/icons/EyeSlash';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Modal, Share, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { AgText, Box, Button, FONT, Icon, IconButton, Press, Status, useAg, useAgStyles, type Ag } from '@/ag';
import { isApiEnabled } from '@/api/client';
import { apiError, askToJoin, leavePlan, planDate, rupees, setPlanSaved, type TripPlan } from '@/api/plans';
import { useToast } from '@/components/Toast';
import { useI18n, type StringKey } from '@/i18n';
import { WEB_BASE } from '@/lib/legal';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { useStore } from '@/state/store';

type T = (key: StringKey, vars?: Record<string, string | number>) => string;

/** A round initial (or photo) for a person on a plan. */
export function PlanAvatar({ name, avatar, small }: { name: string; avatar: string | null; small?: boolean }) {
  const { c } = useAg();
  const size = small ? 32 : 40;
  const box = { width: size, height: size, borderRadius: size / 2 };
  if (avatar) return <Image source={{ uri: fixMediaUrl(avatar) }} style={[box, { backgroundColor: c.rTint }]} accessibilityIgnoresInvertColors />;
  return (
    <View style={[box, { backgroundColor: c.rTint, alignItems: 'center', justifyContent: 'center' }]} importantForAccessibility="no-hide-descendants">
      <AgText style={{ fontFamily: FONT[500], fontSize: small ? 13 : 16, lineHeight: small ? 16 : 20 }} color={c.r}>
        {(name || 'a').trim().charAt(0).toUpperCase()}
      </AgText>
    </View>
  );
}

/** Share a plan with the phone's share sheet: the same words and /plan/:id link as the website. */
export function sharePlan(plan: TripPlan, t: T) {
  const url = `${WEB_BASE}/plan/${plan.id}`;
  const bits = [
    plan.stops.map((s) => s.place).join(' → '),
    plan.start_date ? planDate(plan.start_date) : '',
    `${plan.nights} ${t('plNightsN')}`,
    plan.cost_per_person != null ? `${rupees(plan.cost_per_person)} ${t('plPerPerson')}` : '',
  ].filter(Boolean);
  const message = `${t('plShareMsg')} ${plan.title} — ${bits.join(', ')}. ${url}`;
  void Share.share({ title: plan.title, message }).catch(() => {});
}

/**
 * A trip plan in the Feed (website components/feed/PlanCard.tsx): the TRIP PLAN band with the date
 * and nights, the organiser, the title, the route, the homestay and driver rows (opening their
 * listings), the cost per person, who has joined against the seats, then Ask to join · seats left,
 * share and save. The organiser sees their seats left and waiting requests instead.
 */
export function PlanCard({
  plan: initial,
  onChange,
  preview = false,
}: {
  plan: TripPlan;
  onChange?: (plan: TripPlan) => void;
  /** The planner's "Check your plan" step: no actions. */
  preview?: boolean;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const { state } = useStore();
  const signedIn = state.signedIn && isApiEnabled();
  const [plan, setPlan] = useState(initial);
  const [busy, setBusy] = useState<'join' | 'save' | null>(null);
  const [sent, setSent] = useState(false);
  useEffect(() => setPlan(initial), [initial]);

  const update = (p: TripPlan) => {
    setPlan(p);
    onChange?.(p);
  };
  const mine = !!plan.viewer?.is_organiser;
  const status = plan.viewer?.join_status ?? null;
  const saved = !!plan.viewer?.saved;
  const open = () => router.push(`/plan/${plan.id}` as never);
  const toLogin = () => router.push('/(onboarding)/login' as never);

  const join = async () => {
    if (!signedIn) return toLogin();
    setBusy('join');
    try {
      update(await askToJoin(plan.id));
      setSent(true);
    } catch (e) {
      toast.error(apiError(e, t('plJoinFailed')));
    } finally {
      setBusy(null);
    }
  };

  const leave = async () => {
    setBusy('join');
    try {
      const p = await leavePlan(plan.id);
      if (p) update(p);
    } catch (e) {
      toast.error(apiError(e, t('plJoinFailed')));
    } finally {
      setBusy(null);
    }
  };

  const toggleSave = async () => {
    if (!signedIn) return toLogin();
    setBusy('save');
    try {
      await setPlanSaved(plan.id, !saved);
      update({ ...plan, viewer: { is_organiser: mine, join_status: status, ...plan.viewer, saved: !saved } });
    } catch (e) {
      toast.error(apiError(e, t('plSaveFailed')));
    } finally {
      setBusy(null);
    }
  };

  const row = (icon: 'home' | 'car', l: TripPlan['stay'], testID: string) =>
    l ? (
      <Press accessibilityRole="link" onPress={() => router.push(`/listing/${l.id}` as never)} style={styles.row} testID={testID}>
        <Icon name={icon} size={18} color={c.r} />
        <AgText variant="label" numberOfLines={1} style={{ flex: 1 }}>{l.title} · {l.location}</AgText>
      </Press>
    ) : (
      <View style={styles.row} testID={testID}>
        <Icon name={icon} size={18} color={c.r} />
        <AgText variant="label" color={c.inkMuted}>{t('plNoneYet')}</AgText>
      </View>
    );

  const when = [planDate(plan.start_date), `${plan.nights} ${t('plNightsN')}`].filter(Boolean).join(' · ');
  const spin = <ActivityIndicator size="small" color={c.fail} />;

  return (
    <Box style={styles.card} testID={`plan-${plan.id}`}>
      <View style={[styles.band, { backgroundColor: c.blush2 }]}>
        <Icon name="t_trip" size={16} color={styles.bandInk.color} />
        <AgText variant="eyebrow" color={styles.bandInk.color}>{t('plTripPlan')}</AgText>
        <AgText variant="meta" color={styles.bandInk.color} style={{ marginLeft: 'auto', fontFamily: FONT[500] }}>{when}</AgText>
      </View>

      {plan.hidden ? (
        <View style={[styles.hidden, { backgroundColor: c.failBg }]}>
          <EyeSlash size={14} color={c.fail} />
          <AgText variant="tag" color={c.fail}>{t('plHiddenNotice')}</AgText>
        </View>
      ) : null}

      <Press accessibilityRole="link" onPress={preview ? undefined : open} disabled={preview} style={styles.head} testID={`plan-open-${plan.id}`}>
        <PlanAvatar name={plan.organiser.name} avatar={plan.organiser.avatar} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AgText variant="lead" numberOfLines={1}>{plan.organiser.name}</AgText>
          <AgText variant="small">{mine ? t('plYourPlan') : t('plTripPlan')}</AgText>
        </View>
        {!preview ? <Icon name="arrowne" size={20} color={c.r} /> : null}
      </Press>

      {plan.cover ? <Image source={{ uri: fixMediaUrl(plan.cover) }} style={[styles.cover, { backgroundColor: c.creme2 }]} accessibilityIgnoresInvertColors /> : null}
      <AgText variant="section" style={{ marginTop: 2 }}>{plan.title}</AgText>
      <View style={styles.route} accessibilityLabel={`${t('plRoute')}: ${plan.stops.map((s) => s.place).join(', ')}`}>
        {plan.stops.map((s, i) => (
          <React.Fragment key={s.place + i}>
            {i > 0 ? <View style={{ transform: [{ rotate: '45deg' }] }}><Icon name="arrowne" size={12} color={c.inkMuted} /></View> : null}
            <AgText variant="label" color={c.r}>{s.place}</AgText>
          </React.Fragment>
        ))}
      </View>

      <View style={{ gap: 6 }}>
        {row('home', plan.stay, `plan-stay-${plan.id}`)}
        {row('car', plan.driver, `plan-driver-${plan.id}`)}
      </View>

      <View style={styles.cost}>
        <View>
          <AgText variant="small">{t('plCost')}</AgText>
          <AgText variant="section">{plan.cost_per_person != null ? rupees(plan.cost_per_person) : '—'}</AgText>
        </View>
        <View style={styles.joiners} accessibilityLabel={`${plan.joined_count}/${plan.seats}`}>
          {plan.members.map((m) => (
            <View key={m.id} style={[styles.joiner, { backgroundColor: c.rTint, borderColor: c.surface }]}>
              <AgText style={{ fontFamily: FONT[600], fontSize: 11, lineHeight: 13 }} color={c.r}>{(m.name || 'a').charAt(0).toUpperCase()}</AgText>
            </View>
          ))}
          <AgText variant="small" style={{ marginLeft: 8 }}>{plan.joined_count}/{plan.seats}</AgText>
        </View>
      </View>

      {!preview ? (
        <View style={styles.act}>
          {mine ? (
            <Press accessibilityRole="link" onPress={open} style={[styles.stat, { backgroundColor: c.okBg }]} testID={`plan-mine-${plan.id}`}>
              <Icon name="check" size={16} color={c.ok} />
              <AgText style={styles.statText} color={c.ok}>
                {t('plYourPlan')} · {plan.seats_left} {t('plSeatsLeft')}
                {plan.pending_count ? ` · ${plan.pending_count} ${plan.pending_count === 1 ? t('plRequest1') : t('plRequestsN')}` : ''}
              </AgText>
            </Press>
          ) : status === 'accepted' || status === 'pending' ? (
            <>
              <View style={[styles.stat, { backgroundColor: status === 'accepted' ? c.okBg : c.pendingBg }]} testID={`plan-status-${plan.id}`}>
                <Icon name={status === 'accepted' ? 'check' : 'bell'} size={16} color={status === 'accepted' ? c.ok : c.pending} />
                <AgText style={styles.statText} color={status === 'accepted' ? c.ok : c.pending}>
                  {status === 'accepted' ? t('plConfirmed') : t('plWaiting')}
                </AgText>
              </View>
              <Button variant="stop" size="sm" label={t('plChanged')} onPress={() => void leave()} disabled={busy !== null}
                icon={busy === 'join' ? spin : 'close'} testID={`plan-leave-${plan.id}`} />
            </>
          ) : status === 'declined' ? (
            <View style={[styles.stat, { backgroundColor: c.failBg }]} testID={`plan-status-${plan.id}`}>
              <AgText style={styles.statText} color={c.fail}>{t('plDeclined')}</AgText>
            </View>
          ) : plan.full ? (
            <Button size="sm" label={t('plFull')} disabled testID={`plan-join-${plan.id}`} />
          ) : (
            <Button size="sm" label={`${t('plAskJoin')} · ${plan.seats_left}`} onPress={() => void join()} disabled={busy !== null}
              icon={busy === 'join' ? <ActivityIndicator size="small" color={c.r} /> : 'person'} testID={`plan-join-${plan.id}`} />
          )}
          <View style={styles.ics}>
            <IconButton label={t('plShare')} icon={<Icon name="share" size={18} color={c.r} />} onPress={() => sharePlan(plan, t)} testID={`plan-share-${plan.id}`} />
            {!mine ? (
              <Press accessibilityRole="button" accessibilityLabel={t('plSave')} accessibilityState={{ selected: saved, disabled: busy !== null }}
                onPress={() => void toggleSave()} disabled={busy !== null} testID={`plan-save-${plan.id}`}
                style={[styles.save, { borderColor: saved ? c.r : c.outline, backgroundColor: saved ? c.rTint : c.surface }]}>
                <Icon name="heart" size={18} color={c.r} />
                {saved ? <View pointerEvents="none" style={StyleSheet.absoluteFill}><HeartFill color={c.r} /></View> : null}
              </Press>
            ) : null}
          </View>
        </View>
      ) : null}

      <Modal visible={sent} transparent animationType="fade" onRequestClose={() => setSent(false)} statusBarTranslucent>
        <View style={styles.pop}>
          <View style={[styles.popBox, { backgroundColor: c.surface }]} testID="plan-sent" accessibilityViewIsModal>
            <View style={[styles.popDot, { backgroundColor: c.okBg }]}><Icon name="check" size={24} color={c.ok} /></View>
            <AgText variant="question" accessibilityRole="header" style={{ fontSize: 22, lineHeight: 28 }}>{t('plSentH')}</AgText>
            <AgText variant="lead">{plan.title}</AgText>
            <AgText variant="small">{t('plSentS')}</AgText>
            <View style={styles.popAct}>
              <Button variant="primary" go label={t('plSentOpen')} onPress={() => { setSent(false); open(); }} testID="plan-sent-open" />
              <Button variant="text" label={t('plSentLater')} onPress={() => setSent(false)} testID="plan-sent-later" />
            </View>
          </View>
        </View>
      </Modal>
    </Box>
  );
}

/** The saved heart, filled (the website fills the same path with currentColor). */
function HeartFill({ color }: { color: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={18} height={18} viewBox="0 0 24 24">
        <Path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" fill={color} stroke={color} strokeWidth={2} strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

const makeStyles = ({ c, dark }: Ag) =>
  StyleSheet.create({
    card: { gap: 10, paddingTop: 0, overflow: 'hidden' },
    band: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: -16, paddingHorizontal: 16, paddingVertical: 10 },
    // The website lightens the band's ink in dark mode (color-mix of the accent and white).
    bandInk: { color: dark ? c.ink7 : c.rPress },
    hidden: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
    head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, marginTop: 4, borderWidth: 1, borderColor: c.hairline, borderRadius: 14, backgroundColor: c.surface },
    cover: { width: '100%', aspectRatio: 16 / 9, borderRadius: 14 },
    route: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: c.hairline, borderRadius: 12, backgroundColor: c.surface },
    cost: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
    joiners: { flexDirection: 'row', alignItems: 'center', paddingLeft: 6 },
    joiner: { width: 26, height: 26, marginLeft: -6, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
    act: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
    stat: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 14, borderRadius: 22, flexShrink: 1 },
    statText: { fontFamily: FONT[600], fontSize: 13, lineHeight: 18, flexShrink: 1 },
    ics: { flexDirection: 'row', gap: 8, marginLeft: 'auto' },
    save: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
    pop: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', padding: 16, paddingBottom: 96, backgroundColor: 'rgba(0,0,0,0.55)' },
    popBox: { width: '100%', maxWidth: 420, alignItems: 'flex-start', gap: 8, padding: 20, borderRadius: 24 },
    popDot: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
    popAct: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  });
