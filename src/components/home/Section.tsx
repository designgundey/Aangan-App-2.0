import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useAg } from '@/ag';
import { useI18n } from '@/i18n';
import { touch } from '@/theme';

import { Txt } from '../Txt';

/**
 * The site's section header: a red eyebrow over a heavy title, with a "See all"
 * link pushed to the right.
 */
export function SectionHead({
  eyebrow,
  title,
  seeAll,
}: {
  /** The small red line above the title; omitted for a plain heading (website: "From our hosts"). */
  eyebrow?: string;
  title: string;
  /** Route for the "See all" link. Omitted, the link is not rendered. */
  seeAll?: string;
}) {
  const { c } = useAg();
  const { t } = useI18n();

  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        {eyebrow ? (
          <Txt font="displayBlack" size={11} color={c.fail} style={styles.eyebrow}>
            {eyebrow.toUpperCase()}
          </Txt>
        ) : null}
        <Txt font="displayBlack" size={26} color={c.inkStrong} style={{ marginTop: 2 }}>
          {title}
        </Txt>
      </View>
      {seeAll ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(seeAll as never)}
          // 44px tall to tap (it was the 18px line of text); the words stay on the title's
          // bottom line because the row aligns to the bottom.
          style={({ pressed }) => [styles.seeAll, pressed ? { opacity: 0.6 } : null]}
        >
          <Txt font="bodyBold" size={14} color={c.r}>
            {t('homeSeeAll')} →
          </Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginBottom: 16 },
  eyebrow: { letterSpacing: 1.6 },
  seeAll: { minHeight: touch, minWidth: touch, justifyContent: 'flex-end', paddingLeft: 8 },
});
