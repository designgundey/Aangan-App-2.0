import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { ArrowRight, MapTrifold } from 'phosphor-react-native';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { type Ag, useAg, useAgStyles } from '@/ag';
import { useI18n } from '@/i18n';
import { radius } from '@/theme';

import { Txt } from '../Txt';

/** Entry to the trip planner, sitting between the deals and the must-visit spots on home. */
export function PlanBanner() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('planCtaTitle')}
      onPress={() => router.push('/plan' as never)}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <LinearGradient
        colors={[c.r, c.rPress]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.banner}
      >
        <View style={styles.icon}>
          <MapTrifold size={24} color={c.rPress} weight="duotone" />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt font="displayBlack" size={18} lineHeight={22} color={c.onR}>
            {t('planCtaTitle')}
          </Txt>
          <Txt size={12.5} lineHeight={18} color="rgba(255,255,255,0.85)" style={{ marginTop: 4 }}>
            {t('planCtaBody')}
          </Txt>
          <View style={styles.cta}>
            <Txt font="bodyBold" size={12.5} color={c.rPress}>
              {t('planCtaButton')}
            </Txt>
            <ArrowRight size={14} color={c.rPress} weight="bold" />
          </View>
        </View>
      </LinearGradient>
    </Pressable>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  banner: { flexDirection: 'row', gap: 14, borderRadius: radius.panel, padding: 18 },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: c.rTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cta: {
    marginTop: 12,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: c.onR,
  },
  pressed: { opacity: 0.9 },
});
