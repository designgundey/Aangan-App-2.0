import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { Image, Linking, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AgSheet, AgText, Box, Button, Icon, Press, SecHead, Status, useAg, useAgStyles, type Ag } from '@/ag';
import { listingsCount } from '@/api/endpoints';
import { Body, Screen, ScreenHeader } from '@/components';
import { PageFoot } from '@/components/pages/PageFoot';
import { ABOUT, brand, roughCount, STUDIO_URL } from '@/content/pages';
import { useI18n } from '@/i18n';
import { mix } from '@/lib/businessTheme';
import { WEB_BASE } from '@/lib/legal';

/** Mirik at dusk (the 1947.io photo, cropped): sky, the hills, the town and the lake bridge (900 by 792). */
const HERO_PHOTO = require('../assets/about-mirik-2.jpg');
const RABI_PHOTO = require('../assets/about-rabi.jpg');

/** Team photos are the website's own (frontend/public/media/team/<key>.jpg). */
const photo = (key: string) => `${WEB_BASE}/media/team/${key}.jpg`;

/**
 * About aangan: the website's /about (pages/About.tsx), section for section. The hero with the
 * stats (plus the live "places mapped so far" from GET /listings/count), why we built this, where it
 * works, four promises, three steps, the team (each opens a profile), the host call to action and
 * the site footer.
 */
export default function AboutScreen() {
  const { t } = useI18n();
  const ag = useAg();
  const { c } = ag;
  const styles = useAgStyles(makeStyles);
  const [places, setPlaces] = useState<number | null>(null);
  const [pop, setPop] = useState<number | null>(null);
  // The hero photo's height, from the card's measured width: the photo's own shape (900 by 792), at most 420 tall.
  const [photoH, setPhotoH] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    listingsCount(controller.signal)
      .then((n) => { if (Number.isFinite(n)) setPlaces(n); })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const member = pop != null ? ABOUT.team[pop] : null;
  // Phones: the promises one per row (icon beside the text) so their paragraphs are not squeezed into two narrow columns.
  const winW = useWindowDimensions().width;
  const narrow = winW < 600;
  // Desktop: the hero photo sits beside the text (whole photo), not as a thin strip across a very wide card.
  const wideHero = winW >= 900;

  return (
    <Screen>
      <ScreenHeader />
      <Body bottomPad={0} contentContainerStyle={{ gap: 16, paddingTop: 8 }} testID="about-page">
        {/* Hero: accent wash fading to the surface, the stats under it. */}
        <View style={[styles.hero, wideHero && styles.heroWide]}>
          <LinearGradient colors={[mix(c.surface, c.r, 0.22), c.surface]} locations={[0, 0.7]}
            start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
          {/* Mirik, where aangan is made (the 1947.io photo): across the top on phones, the left side on desktop. */}
          <View style={wideHero ? styles.heroPhotoSide : [styles.heroPhoto, { height: photoH || 300 }]}
            onLayout={wideHero ? undefined : (e) => setPhotoH(Math.round((e.nativeEvent.layout.width * 792) / 900))}>
            <Image source={HERO_PHOTO} style={styles.heroImg} resizeMode="cover"
              accessibilityLabel={ABOUT.madeIn} testID="about-hero-photo" />
          </View>
          <View style={wideHero ? styles.heroTextSide : styles.heroText}>
          <AgText variant="eyebrow">{ABOUT.eyebrow}</AgText>
          <AgText variant="pageTitle" accessibilityRole="header" style={styles.h1}>{ABOUT.heroTitle}</AgText>
          <AgText style={styles.slogan}>{ABOUT.slogan}</AgText>
          <AgText variant="body" style={{ lineHeight: 23 }}>{brand(ABOUT.heroBody)}</AgText>
          <View style={styles.stats}>
            {ABOUT.stats.map((s, i) => (
              <View key={s.l} style={styles.stat} testID={`about-stat-${i}`}>
                <AgText style={styles.statV}>{s.v}</AgText>
                <AgText style={styles.statL}>{s.l}</AgText>
              </View>
            ))}
            {places != null && places > 0 ? (
              <View style={styles.stat} testID="about-stat-places">
                <AgText style={styles.statV}>{roughCount(places)}</AgText>
                <AgText style={styles.statL}>{ABOUT.statPlaces}</AgText>
              </View>
            ) : null}
          </View>
          </View>
        </View>

        {/* Why we built this */}
        <Box>
          <AgText variant="eyebrow">{ABOUT.missionTitle}</AgText>
          <AgText variant="section" accessibilityRole="header" style={styles.h2}>{ABOUT.whyHeadline}</AgText>
          {ABOUT.missionBody.map((p, i) => (
            <AgText key={i} variant="body" style={styles.para}>{brand(p)}</AgText>
          ))}
          <View style={styles.chips}>
            {ABOUT.whyChips.map((chip) => <Status key={chip} tone="ok">{chip}</Status>)}
          </View>
        </Box>

        {/* Three promises: one per row on phones, all three in one row on wider screens. */}
        <View>
          <SecHead eyebrow={ABOUT.pillarsEyebrow} title={ABOUT.pillarsTitle} />
          <View style={styles.grid}>
            {ABOUT.pillars.map((p, i) => (
              <Box key={p.t} style={narrow ? styles.pillarRow : styles.pillar} testID={`about-pillar-${i}`}>
                <View style={styles.pIcon}><Icon name={p.icon} size={18} color={c.r} /></View>
                <View style={narrow ? styles.pText : null}>
                  <AgText style={styles.pH}>{p.t}</AgText>
                  <AgText variant="small" style={narrow ? styles.pBody : null}>{p.d}</AgText>
                </View>
              </Box>
            ))}
          </View>
        </View>

        {/* Three simple steps */}
        <View>
          <SecHead eyebrow={ABOUT.howEyebrow} title={ABOUT.howTitle} />
          {/* The journey left to right: three boxes, each with its number, step and a few words, left aligned. */}
          <View style={styles.journey}>
            {ABOUT.steps.map((s, i) => (
              <Box key={s.t} style={styles.jStep} testID={`about-step-${i}`}>
                <View style={styles.tlDot}><AgText style={styles.stepN}>{i + 1}</AgText></View>
                <AgText style={[styles.tlB, styles.jText]}>{s.t}</AgText>
                <AgText variant="small" style={styles.jText}>{s.d}</AgText>
              </Box>
            ))}
          </View>
        </View>

        {/* The founder's line: a quotation card with Rabi's photo. */}
        <View style={[styles.quoteCard, { backgroundColor: c.rTint, borderColor: c.warmline }]} testID="about-quote">
          <AgText style={[styles.quoteMark, { color: c.r }]} accessibilityElementsHidden importantForAccessibility="no">“</AgText>
          <AgText style={[styles.quoteText, { color: c.inkStrong }]}>{ABOUT.quote}</AgText>
          <View style={styles.quoteBy}>
            <Image source={RABI_PHOTO} style={styles.quotePh} accessibilityLabel={ABOUT.quoteBy} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <AgText style={[styles.memName, { color: c.inkStrong }]}>{ABOUT.quoteBy}</AgText>
              <AgText variant="small">{ABOUT.quoteRole}</AgText>
            </View>
          </View>
        </View>

        {/* The team: photo cards two by two; each opens a profile. */}
        <View testID="about-team">
          <SecHead eyebrow={ABOUT.teamEyebrow} title={ABOUT.teamHeading} />
          <AgText variant="small">{ABOUT.teamLead}</AgText>
          <View style={[styles.grid, { marginTop: 10, marginBottom: 12, rowGap: 12 }]}>
            {ABOUT.team.map((m, i) => (
              <Press key={m.key} accessibilityRole="button" accessibilityLabel={`${m.name}, ${m.role}`} onPress={() => setPop(i)}
                style={styles.mem} testID={`about-team-${m.key}`}>
                <Image source={{ uri: photo(m.key) }} style={styles.ph} accessibilityIgnoresInvertColors />
                <AgText style={[styles.role, styles.memPad]}>{ABOUT.groups[m.group]}</AgText>
                <AgText style={[styles.memName, styles.memPad]}>{m.name}</AgText>
                <AgText variant="small" style={[styles.memPad, { fontSize: 12, lineHeight: 16 }]}>{m.role}</AgText>
              </Press>
            ))}
          </View>
          <AgText style={styles.tag}>
            <AgText style={[styles.tag, { color: c.inkStrong, fontFamily: 'NotoSans_600SemiBold' }]}>{ABOUT.tagB}</AgText> {ABOUT.tag}
          </AgText>
          <Button size="sm" go label={ABOUT.knowStudio} style={{ alignSelf: 'flex-start' }}
            onPress={() => void Linking.openURL(STUDIO_URL)} testID="about-know-studio" />
        </View>

        <PageFoot />
      </Body>

      <AgSheet visible={member != null} onClose={() => setPop(null)} testID="about-team-pop">
        {member ? (
          <View style={styles.pop}>
            <Image source={{ uri: photo(member.key) }} style={styles.popPh} accessibilityLabel={member.name} />
            <AgText style={styles.popName} accessibilityRole="header">{member.name}</AgText>
            <AgText style={styles.role}>{member.role}</AgText>
            {member.spec ? <AgText variant="small">{member.spec}</AgText> : null}
            <View style={styles.popAangan}>
              <Icon name="mountain" size={18} color={c.inkStrong} />
              <AgText variant="body" color={c.inkStrong}>{ABOUT.teamAangan.replace('{group}', ABOUT.groups[member.group])}</AgText>
            </View>
            <AgText variant="small">{ABOUT.teamStudio}</AgText>
          </View>
        ) : null}
      </AgSheet>
    </Screen>
  );
}

const makeStyles = ({ c }: Ag) =>
  StyleSheet.create({
    quoteCard: { gap: 14, padding: 22, borderRadius: 24, borderWidth: 1 },
    quoteMark: { fontSize: 64, lineHeight: 52, fontFamily: 'NotoSans_600SemiBold', marginBottom: -18 },
    quoteText: { fontSize: 22, lineHeight: 31, fontFamily: 'NotoSans_500Medium', letterSpacing: -0.2 },
    quoteBy: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
    quotePh: { width: 56, height: 56, borderRadius: 28 },
    hero: {
      gap: 10, paddingHorizontal: 18, paddingVertical: 22, borderRadius: 24, borderWidth: 1, overflow: 'hidden',
      borderColor: mix(c.warmline, c.r, 0.3),
    },
    // Desktop: photo on the left, text on the right, no padding round the card (the text column has its own).
    heroWide: { flexDirection: 'row', padding: 0, paddingHorizontal: 0, paddingVertical: 0, gap: 0 },
    heroPhotoSide: { width: '44%', minHeight: 380, backgroundColor: c.creme2 },
    heroText: { gap: 10 },
    heroTextSide: { flex: 1, minWidth: 0, gap: 10, paddingHorizontal: 28, paddingVertical: 28, justifyContent: 'center' },
    // Edge to edge across the card (its padding is 18 by 22); the height is set from the measured width.
    heroPhoto: { marginHorizontal: -18, marginTop: -22, marginBottom: 6, overflow: 'hidden', backgroundColor: c.creme2 },
    heroImg: { width: '100%', height: '100%' },
    h1: { fontSize: 28, lineHeight: 34, letterSpacing: -0.56, color: c.inkStrong },
    slogan: { marginTop: -4, marginBottom: 2, fontFamily: 'NotoSans_600SemiBold', fontSize: 18, lineHeight: 24, color: c.r },
    // Wraps when a fourth (places mapped) joins on a narrow phone.
    stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
    stat: { flexGrow: 1, flexBasis: 96, minWidth: 0, gap: 2, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: c.warmline, backgroundColor: c.surface },
    statV: { fontFamily: 'NotoSans_600SemiBold', fontSize: 26, lineHeight: 30, color: c.r },
    statL: { fontFamily: 'NotoSans_400Regular', fontSize: 13, lineHeight: 18, color: c.inkMuted },
    h2: { fontSize: 20, lineHeight: 28 },
    para: { fontSize: 16, lineHeight: 26 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    // How it works, left to right: three equal columns; each line runs from its dot to the next one.
    journey: { flexDirection: 'row', marginTop: 12, gap: 8 },
    jStep: { flex: 1, minWidth: 0, alignItems: 'flex-start', gap: 6, paddingVertical: 12, paddingHorizontal: 12 },
    jText: { textAlign: 'left' },
    tlDot: {
      zIndex: 1, width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: c.r, backgroundColor: c.r,
      alignItems: 'center', justifyContent: 'center',
    },
    stepN: { fontFamily: 'NotoSans_600SemiBold', fontSize: 13, lineHeight: 16, color: c.onR },
    tlB: { fontFamily: 'NotoSans_600SemiBold', fontSize: 15, lineHeight: 20, color: c.inkStrong },
    grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
    // Wider screens: the three promises side by side in one row.
    pillar: { width: '32%', gap: 6 },
    // Phones: full width, icon on the left, the words given the whole row.
    // Compact: tighter padding, a smaller icon, no step number.
    pillarRow: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
    pText: { flex: 1, minWidth: 0, gap: 2 },
    pBody: { fontSize: 14, lineHeight: 20 },
    pIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: c.creme2, alignItems: 'center', justifyContent: 'center' },
    pH: { fontFamily: 'NotoSans_600SemiBold', fontSize: 15, lineHeight: 20, color: c.inkStrong },
    mem: {
      width: '48.3%', gap: 2, paddingBottom: 10, borderRadius: 16, borderWidth: 1, borderColor: c.warmline,
      overflow: 'hidden', backgroundColor: c.surface,
    },
    memPad: { paddingHorizontal: 12 },
    ph: { width: '100%', aspectRatio: 1, marginBottom: 8, backgroundColor: c.creme2 },
    role: { fontFamily: 'NotoSans_600SemiBold', fontSize: 10, lineHeight: 14, letterSpacing: 1, textTransform: 'uppercase', color: c.r },
    memName: { fontFamily: 'NotoSans_600SemiBold', fontSize: 16, lineHeight: 20, color: c.inkStrong },
    tag: { marginTop: 4, marginBottom: 10, fontFamily: 'NotoSans_400Regular', fontSize: 14, lineHeight: 20, color: c.inkMuted },
    pop: { alignItems: 'center', gap: 8, paddingTop: 28 },
    popPh: { width: '100%', maxWidth: 280, aspectRatio: 1, borderRadius: 16, marginBottom: 4, backgroundColor: c.creme2 },
    popName: { marginTop: 4, fontFamily: 'NotoSans_500Medium', fontSize: 22, lineHeight: 28, color: c.inkStrong },
    popAangan: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  });
