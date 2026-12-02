import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { AgText, Button, IconButton, Press, Status, useAg } from '@/ag';
import { Wordmark } from '@/components/Wordmark';
import { COMPANY, FACEBOOK_URL, INSTAGRAM_URL, PHONE, PHONE_TEL } from '@/content/pages';
import { useI18n, type StringKey } from '@/i18n';
import { useLayout } from '@/theme/layout';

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
  { to: '/contact', key: 'pgFootContact' },
];

/**
 * The website's footer, which closes its about, help and legal pages (and only those): the
 * wordmark with Beta, Call / Email / Instagram / Facebook, the site links, the copyright line and
 * the entity with its grievance link. It sits at the end of the scrolling body, full width.
 */
export function PageFoot() {
  const { t } = useI18n();
  const { c } = useAg();
  const { gutter } = useLayout();
  const fail = t('legalOpenFailed');
  const entity = [
    t('pgOperatedBy', { name: COMPANY.legalName }),
    COMPANY.grievanceOfficer ? t('pgGrievanceOfficer', { name: COMPANY.grievanceOfficer }) : '',
  ].filter(Boolean).join(' · ');

  return (
    <View style={[styles.foot, { borderTopColor: c.warmline, marginHorizontal: -gutter, paddingHorizontal: gutter }]} testID="site-footer">
      <LinearGradient colors={[c.creme, c.blush]} style={StyleSheet.absoluteFill} />
      <View style={styles.brand}>
        <Wordmark height={24} color={c.inkStrong} />
        <Status tone="info">{t('pgBeta')}</Status>
        <AgText variant="small">{t('pgByStudio', { name: 'studio 1947' })}</AgText>
      </View>
      <View style={styles.row}>
        <Button size="sm" variant="primary" icon="phone" label={t('pgCall')} testID="footer-phone"
          accessibilityLabel={t('pgCallUs', { phone: PHONE })} onPress={() => void Linking.openURL(PHONE_TEL)} />
        <Button size="sm" icon="mail" label={t('pgEmail')} accessibilityLabel={t('pgEmailUs', { email: COMPANY.email })}
          onPress={() => void Linking.openURL(`mailto:${COMPANY.email}`)} />
        <IconButton label={t('pgFollowInsta')} icon="insta" onPress={() => void Linking.openURL(INSTAGRAM_URL)} />
        <IconButton label={t('pgFollowFb')} icon="fb" onPress={() => void Linking.openURL(FACEBOOK_URL)} />
      </View>
      <View style={styles.links} accessibilityLabel={t('pgFootLinks')}>
        {LINKS.map(({ to, key }) => (
          <Press key={to} accessibilityRole="link" onPress={() => openWebPath(to, fail)} style={styles.link} testID={`footer-link-${to.slice(1).replace('/', '-')}`}>
            <AgText variant="small">{t(key)}</AgText>
          </Press>
        ))}
      </View>
      <AgText variant="small">{t('pgRights')}</AgText>
      <AgText variant="small" testID="footer-entity">
        {entity}
        {' · '}
        <AgText variant="small" color={c.r} style={{ fontFamily: 'NotoSans_500Medium' }} accessibilityRole="link"
          onPress={() => openWebPath('/contact', fail)}>
          {t('pgGrievances')}
        </AgText>
      </AgText>
    </View>
  );
}

const styles = StyleSheet.create({
  // .ag-foot: 24 above, a warm rule, creme fading to blush; the page gutter (Body's) is cancelled so it runs edge to edge.
  foot: { marginTop: 24, paddingVertical: 24, gap: 20, borderTopWidth: 1, overflow: 'hidden' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20 },
  link: { minHeight: 44, justifyContent: 'center' },
});
