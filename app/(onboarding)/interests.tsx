import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useAg, useAgStyles, type Ag } from '@/ag';
import { Card, PrimaryButton, Screen, ScreenHeader, Tag, Touch, Txt } from '@/components';
import { INTERESTS } from '@/data/content';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { useNavClearance } from '@/components/useNavClearance';
import { radius } from '@/theme';

const MIN_PICKS = 3;

/** 0C · PICK YOUR VIBE (PERSONALIZATION) */
export default function InterestsScreen() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const navClear = useNavClearance();
  const router = useRouter();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const { t } = useI18n();
  const { state, setInterests, setUser } = useStore();
  // This route is also reachable from Profile to refine recommendations. Do not overwrite an
  // existing person's choices with the onboarding defaults when they come back to edit them.
  const [picked, setPicked] = useState<string[]>(() =>
    state.user.interests.length ? state.user.interests : ['nature', 'food', 'culture']
  );

  const toggle = (id: string) =>
    setPicked((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));

  const finish = () => {
    setInterests(picked);
    const firstTime = !state.user.onboarded;
    setUser({ onboarded: true });
    // A signed-in traveller's first time continues to Profile Setup (skippable), as on the board.
    if (firstTime && state.signedIn) router.replace('/edit-profile?setup=1&next=%2F(tourist)%2Fhome' as never);
    else router.replace('/(tourist)/home');
  };

  // Someone who has already onboarded got here from Profile to refine their feed. They need a way
  // back and not the onboarding wording; a first-time visitor has nowhere to go back to.
  const editing = edit === '1' || state.user.onboarded === true;

  return (
    <Screen>
      {editing ? <ScreenHeader /> : null}
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Tag label={editing ? t('interestsTagEdit') : t('interestsTag')} />
        <Txt font="displayBlack" size={28} lineHeight={31} style={styles.title}>
          {t('interestsTitle')}
        </Txt>
        <Txt size={13} color={c.inkMuted} style={{ marginTop: 6 }}>
          {t('interestsSubtitle')}
        </Txt>

        <View style={styles.grid}>
          {INTERESTS.map((item) => {
            const on = picked.includes(item.id);
            return (
              <Touch
                key={item.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={item.title}
                onPress={() => toggle(item.id)}
                style={styles.cell}
              >
                <Card style={[styles.tile, on && styles.tileOn]}>
                  <Txt size={22}>{item.emoji}</Txt>
                  <Txt
                    font="bodyBold"
                    size={14}
                    color={on ? c.onR : c.inkStrong}
                    style={{ marginTop: 8 }}
                  >
                    {item.title}
                  </Txt>
                  <Txt
                    size={11}
                    color={on ? 'rgba(255,255,255,0.78)' /* soft white on the accent */ : c.inkFaint}
                    style={{ marginTop: 2 }}
                  >
                    {item.meta}
                  </Txt>
                </Card>
              </Touch>
            );
          })}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: navClear + 12 }]}>
        <Txt size={12.5} color={c.inkMuted}>
          {picked.length} {t('interestsPicked')}
        </Txt>
        <PrimaryButton
          label={`${t('interestsCta')} →`}
          onPress={finish}
          disabled={picked.length < MIN_PICKS}
          style={{ flex: 1 }}
        />
      </View>
    </Screen>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  content: {
    paddingHorizontal: 24,
    paddingTop: 30,
    paddingBottom: 16,
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },
  title: { marginTop: 12, letterSpacing: -0.6 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 20,
    marginHorizontal: -5.5,
  },
  cell: { width: '50%', paddingHorizontal: 5.5, paddingBottom: 11 },
  tile: {
    borderRadius: radius.cardSm,
    paddingHorizontal: 15,
    paddingVertical: 16,
    minHeight: 118,
  },
  tileOn: { backgroundColor: c.r, borderColor: c.r },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 24,
    paddingBottom: 30,
    paddingTop: 8,
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },
});
