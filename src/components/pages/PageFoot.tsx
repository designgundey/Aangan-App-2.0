import React from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { AgText, Button, IconButton, Press, Status, useAg } from '@/ag';
import { Wordmark } from '@/components/Wordmark';
import { ABOUT, brand, COMPANY, FACEBOOK_URL, INSTAGRAM_URL, PHONE, PHONE_TEL, WHATSAPP_URL } from '@/content/pages';
import { useI18n, type StringKey } from '@/i18n';

import { FooterFeedback, type FootTone } from './FooterFeedback';
import { openWebPath } from './links';

/** The website footer's row of links (frontend/src/components/Footer.tsx LINKS), in its order. */
const LINKS: { to: string; key: StringKey }[] = [
  { to: '/about', key: 'pgFootAbout' },
  { to: '/explore', key: 'pgFootExplore' },
  { to: '/provider/onboard', key: 'pgFootProvider' },
  { to: '/responsible', key: 'pgFootResponsible' },
  { to: '/faq', key: 'pgFootFaq' },
  { to: '/privacy', key: 'pgFootPrivacy' },
  { to: '/terms', key: 'pgFootTerms' },
  { to: '/refunds', key: 'pgFootRefunds' },
  // Grievances in Contact's place: Contact is already in the menu, and it is where grievances go.
  { to: '/contact', key: 'pgGrievances' },
];

/** Splits the links into two columns, the first one taking the extra when the count is odd. */
function columns<T>(items: T[]): [T[], T[]] {
  const half = Math.ceil(items.length / 2);
  return [items.slice(0, half), items.slice(half)];
}

/**
 * The footer closing Home and the about, help and legal pages: a rounded box in the accent colour
 * with white text (reversed in dark mode: a white box with accent text), holding the wordmark with
 * Beta, the buttons, feedback, the site links, the copyright line and the entity with its
 * grievance link.
 */
export function PageFoot({ home }: {
  /** Kept for callers; the box sits inside the page's own padding now. */
  inset?: number;
  /** Home's footer: where aangan is made, then About aangan, Email and Instagram, instead of Call / Email / Instagram / Facebook. */
  home?: boolean;
} = {}) {
  const { t } = useI18n();
  const { c, dark } = useAg();
  const fail = t('legalOpenFailed');
  const entity = [
    t('pgOperatedBy', { name: COMPANY.legalName }),
    COMPANY.grievanceOfficer ? t('pgGrievanceOfficer', { name: COMPANY.grievanceOfficer }) : '',
  ].filter(Boolean).join(' · ');

  // Light: accent box, white text. Dark: reversed, a white box with accent text.
  const tone: FootTone = dark
    ? { bg: '#FFFFFF', fg: c.r, soft: 'rgba(17,17,17,0.72)', rule: 'rgba(17,17,17,0.12)', dark }
    : { bg: c.r, fg: '#FFFFFF', soft: 'rgba(255,255,255,0.86)', rule: 'rgba(255,255,255,0.32)', dark };
  // Buttons stand out against the box: white ones on the accent, accent ones on the white.
  const btn = dark ? 'primary' : 'inverse';
  const icon = dark ? { colors: { bg: c.r, fg: '#FFFFFF' } } : { inverse: true };

  return (
    <View style={[styles.foot, { backgroundColor: tone.bg }]} testID="site-footer">
      <View style={styles.brand}>
        <Wordmark height={22} color={tone.fg} />
        <Status tone="info">{t('pgBeta')}</Status>
        <AgText variant="meta" color={tone.soft}>{t('pgByStudio', { name: 'studio 1947' })}</AgText>
      </View>
      {home ? (
        // Home: where aangan is made and where it works, in the body copy.
        <AgText variant="small" color={tone.soft} testID="footer-about-block">{brand(ABOUT.homeBody)}</AgText>
      ) : null}
      {home ? (
        // About aangan, Email, Instagram, WhatsApp in one line.
        <View style={styles.actions}>
          <View style={[styles.row, { flexWrap: 'nowrap', marginTop: 0 }]}>
            <Button size="sm" variant={btn} go label={t('pgFootAbout')} onPress={() => openWebPath('/about', fail)} testID="footer-about" />
            <IconButton {...icon} label={t('pgEmailUs', { email: COMPANY.email })} icon="mail"
              onPress={() => void Linking.openURL(`mailto:${COMPANY.email}`)} testID="footer-email" />
            <IconButton {...icon} label={t('pgFollowInsta')} icon="insta" onPress={() => void Linking.openURL(INSTAGRAM_URL)} testID="footer-instagram" />
            <IconButton {...icon} label={t('pgWhatsApp')} icon="wa" onPress={() => void Linking.openURL(WHATSAPP_URL)} testID="footer-whatsapp" />
          </View>
        </View>
      ) : (
        <View style={styles.row}>
          <Button size="sm" variant={btn} icon="phone" label={t('pgCall')} testID="footer-phone"
            accessibilityLabel={t('pgCallUs', { phone: PHONE })} onPress={() => void Linking.openURL(PHONE_TEL)} />
          <Button size="sm" variant={btn} icon="mail" label={t('pgEmail')} accessibilityLabel={t('pgEmailUs', { email: COMPANY.email })}
            onPress={() => void Linking.openURL(`mailto:${COMPANY.email}`)} />
          <IconButton {...icon} label={t('pgFollowInsta')} icon="insta" onPress={() => void Linking.openURL(INSTAGRAM_URL)} />
          <IconButton {...icon} label={t('pgWhatsApp')} icon="wa" onPress={() => void Linking.openURL(WHATSAPP_URL)} />
          <IconButton {...icon} label={t('pgFollowFb')} icon="fb" onPress={() => void Linking.openURL(FACEBOOK_URL)} />
        </View>
      )}
      {/* Two columns, filled top to bottom. Home drops About: its About aangan button is already above. */}
      <View style={styles.links} accessibilityLabel={t('pgFootLinks')}>
        {columns(home ? LINKS.filter((l) => l.to !== '/about') : LINKS).map((col, i) => (
          <View key={i} style={styles.col}>
            {col.map(({ to, key }) => (
              <Press key={to} accessibilityRole="link" onPress={() => openWebPath(to, fail)} hitSlop={6} style={styles.link} testID={`footer-link-${to.slice(1).replace('/', '-')}`}>
                <AgText variant="meta" color={tone.fg} style={{ fontFamily: 'NotoSans_500Medium' }}>{t(key)}</AgText>
              </Press>
            ))}
          </View>
        ))}
      </View>
      <View style={[styles.rule, { backgroundColor: tone.rule }]} />
      {/* The last line: "Operated by …" on the left, "Feedback ↗" on the right (opens the form below it). */}
      <FooterFeedback tone={tone}
        leading={<AgText variant="hint" color={tone.soft} testID="footer-entity">{entity}</AgText>} />
    </View>
  );
}

const styles = StyleSheet.create({
  // A rounded box inside the page's padding, in the accent colour (white in dark mode).
  foot: { marginTop: 20, marginBottom: 8, padding: 20, gap: 14, borderRadius: 24, overflow: 'hidden' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  // Shrinks to its widest row (About aangan + the two icons) so the feedback button matches it.
  actions: { alignSelf: 'flex-start', gap: 10 },
  // Links sit close; hitSlop keeps each one easy to tap.
  links: { flexDirection: 'row', columnGap: 16 },
  col: { flex: 1, rowGap: 2 },
  link: { minHeight: 32, justifyContent: 'center' },
  rule: { height: StyleSheet.hairlineWidth },
});
