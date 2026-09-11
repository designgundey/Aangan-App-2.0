import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  Body,
  Card,
  Chip,
  FilterPill,
  Photo,
  Placeholder,
  Screen,
  Slab,
  Touch,
  Txt,
} from '@/components';
import { NATURE_SIGHTINGS, TRAILS, type Trail } from '@/data/content';
import { isApiEnabled } from '@/api/client';
import { useListings } from '@/data/useListings';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors, gutter, radius } from '@/theme';

type Category = Trail['category'];

/** 06 · BIODIVERSITY / NATURE */
export default function NatureScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const [cat, setCat] = useState<Category>('trails');

  const tabs: { id: Category; label: string }[] = [
    { id: 'trails', label: t('tabTrails') },
    { id: 'birds', label: t('tabBirds') },
    { id: 'flora', label: t('tabFlora') },
    { id: 'sanctuaries', label: t('tabSanctuaries') },
  ];

  // Guided walks are bundled fixtures with no backend behind them: a listing row has a title,
  // a price and a location, but no difficulty, duration, meeting point or season. Against a
  // server they are hidden rather than shown as inventory — booking one used to create a local
  // row that auto-confirmed itself twenty seconds later, under a hardcoded guide's name, for a
  // walk nobody had been told about.
  const list = isApiEnabled() ? [] : TRAILS.filter((tr) => tr.category === cat);

  /**
   * The species strip runs on live `biodiversity` listings when there is a backend.
   *
   * The guided-walk list below it does not, and cannot yet: a listing row has a title, a price
   * and a location, but no difficulty, duration, meeting point or season — the fields a walk is
   * chosen on. Those need columns before this screen can be honest about them.
   */
  const { items: species, live: speciesLive } = useListings('biodiversity', { limit: 12 });
  const sightings = speciesLive
    ? species.slice(0, 2).map((dto) => ({
        id: dto.id,
        label: (dto.tags?.[0] ?? 'SPOTTED HERE').toUpperCase(),
        title: dto.title,
        meta: dto.location,
      }))
    : isApiEnabled() ? [] : NATURE_SIGHTINGS.map((n) => ({ ...n, id: undefined }));
  const hero = list.find((tr) => tr.featured) ?? list[0];
  const rest = list.filter((tr) => tr.id !== hero?.id);

  /**
   * What this tab actually shows against a backend.
   *
   * Emptying the guided-walk list was right — see the comment above — but nothing replaced it,
   * so all four category chips rendered over "Nothing listed here yet — check the other tabs",
   * and the other tabs were equally empty. Every filter in the tab was a dead end while four
   * real biodiversity listings sat in the catalogue with only two of them visible, in a strip.
   *
   * The chips filter `Trail.category`, which live listings do not carry, so they are hidden
   * rather than left as controls that change nothing.
   */
  const speciesCards = speciesLive ? species.slice(sightings.length) : [];

  return (
    <Screen tone="ink">
      <View style={styles.header}>
        <Slab color={colors.sage} letterSpacing={1.26}>
          {t('natureLabel')}
        </Slab>
        <Txt
          font="displayBlack"
          size={25}
          lineHeight={28}
          color={colors.cream}
          style={{ marginTop: 5, letterSpacing: -0.5 }}
        >
          {t('natureTitle')}
        </Txt>

        {isApiEnabled() ? null : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabs}
          >
            {tabs.map((tab) => (
              <FilterPill
                key={tab.id}
                label={tab.label}
                size={12}
                onDark
                active={cat === tab.id}
                activeBackground={colors.lime}
                activeColor={colors.limeInk}
                onPress={() => setCat(tab.id)}
              />
            ))}
          </ScrollView>
        )}
      </View>

      <Body bottomPad={20} contentContainerStyle={{ gap: 12, paddingTop: 14 }}>
        {hero ? <TrailHero trail={hero} /> : null}

        <View style={styles.sightingRow}>
          {sightings.map((s) => (
            <Touch
              key={s.title}
              accessibilityRole="button"
              accessibilityLabel={s.title}
              disabled={!s.id}
              onPress={() => s.id && router.push(`/listing/${s.id}` as never)}
              style={{ flex: 1 }}
            >
            <View style={styles.sighting}>
              <Slab size={10} color={colors.sage} letterSpacing={0.6}>
                {s.label}
              </Slab>
              <Txt font="displayBold" size={14.5} color={colors.cream} style={{ marginTop: 5 }}>
                {s.title}
              </Txt>
              <Txt size={11} color={colors.textOnDarkMuted} style={{ marginTop: 2 }}>
                {s.meta}
              </Txt>
            </View>
            </Touch>
          ))}
        </View>

        {rest.map((trail) => (
          <TrailCard key={trail.id} trail={trail} />
        ))}

        {speciesCards.map((dto) => (
          <Touch
            key={dto.id}
            accessibilityRole="button"
            accessibilityLabel={dto.title}
            onPress={() => router.push(`/listing/${dto.id}` as never)}
          >
            <Card style={styles.speciesCard}>
              <Photo uri={dto.image} label={dto.title} height={118} />
              <View style={styles.speciesBody}>
                <Txt font="displayBold" size={15}>
                  {dto.title}
                </Txt>
                <Txt size={12} color={colors.textMuted} style={{ marginTop: 2 }}>
                  {dto.location}
                </Txt>
              </View>
            </Card>
          </Touch>
        ))}

        {list.length === 0 && sightings.length === 0 && speciesCards.length === 0 ? (
          <Txt size={13} color={colors.textOnDarkMuted} center style={{ paddingVertical: 30 }}>
            {t('natureEmpty')}
          </Txt>
        ) : null}
      </Body>
    </Screen>
  );
}

function TrailHero({ trail }: { trail: Trail }) {
  return (
    <View style={styles.heroCard}>
      {trail.photoLabel ? <Placeholder label={trail.photoLabel} height={118} /> : null}
      <View style={styles.heroBody}>
        <View style={styles.rowBetween}>
          <Txt font="displayBold" size={15} style={{ flex: 1 }}>
            {trail.name}
          </Txt>
          <Txt font="bodyBold" size={12} color={trail.difficultyColor}>
            {trail.difficulty}
          </Txt>
        </View>
        <Txt size={12} color={colors.textMuted} style={{ marginTop: 2 }}>
          {trail.meta}
        </Txt>
        {trail.chips ? (
          <View style={styles.chipRow}>
            {trail.chips.map((c) => (
              <Chip key={c} label={c} size={10.5} />
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

function TrailCard({ trail }: { trail: Trail }) {
  const router = useRouter();
  const { t } = useI18n();
  const { state, requestBooking } = useStore();

  const book = () => {
    if (!state.hasPass) {
      router.push('/pass');
      return;
    }
    const booking = requestBooking({
      type: 'walk',
      subjectId: trail.id,
      title: trail.name,
      subtitle: `${trail.meta}`,
      providerName: 'Dawa Sherpa',
      providerFirstName: 'Dawa',
      amount: trail.price,
      guests: 2,
    });
    router.push(`/request-sent/${booking.id}`);
  };

  return (
    <View style={styles.lightCard}>
      <View style={styles.rowBetween}>
        <Txt font="displayBold" size={15} style={{ flex: 1 }}>
          {trail.name}
        </Txt>
        <Txt font="bodyBold" size={12} color={trail.difficultyColor}>
          {trail.difficulty}
        </Txt>
      </View>
      <Txt size={12} color={colors.textMuted} style={{ marginTop: 2 }}>
        {trail.meta}
      </Txt>
      {trail.chips ? (
        <View style={styles.chipRow}>
          {trail.chips.map((c) => (
            <Chip key={c} label={c} size={10.5} />
          ))}
        </View>
      ) : null}
      <Touch accessibilityRole="button" onPress={book} style={styles.bookBtn}>
        <Txt font="bodyBold" size={12.5} color={colors.cream} center>
          {t('ctaBook')}
        </Txt>
      </Touch>
    </View>
  );
}

const styles = StyleSheet.create({
  speciesCard: { overflow: 'hidden', borderRadius: radius.card },
  speciesBody: { padding: 12 },
  header: { paddingHorizontal: gutter, paddingTop: 12 },
  tabs: { gap: 8, paddingTop: 12, paddingRight: 4 },
  heroCard: { backgroundColor: colors.bg, borderRadius: radius.card, overflow: 'hidden' },
  heroBody: { paddingHorizontal: 15, paddingTop: 11, paddingBottom: 13 },
  lightCard: {
    backgroundColor: colors.bg,
    borderRadius: radius.card,
    paddingHorizontal: 15,
    paddingVertical: 13,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  chipRow: { flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' },
  sightingRow: { flexDirection: 'row', gap: 11 },
  sighting: {
    flex: 1,
    backgroundColor: colors.onDarkFill,
    borderWidth: 1,
    borderColor: colors.onDarkLineSoft,
    borderRadius: radius.cardSm,
    padding: 13,
  },
  bookBtn: {
    marginTop: 9,
    backgroundColor: colors.green,
    borderRadius: radius.chip,
    paddingVertical: 9,
  },
});
