import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AgText, Box, Icon, PageHead, useAg } from '@/ag';
import { Body, Screen, ScreenHeader } from '@/components';
import { PageFoot } from '@/components/pages/PageFoot';
import { brand, RESPONSIBLE } from '@/content/pages';

/**
 * Travel responsibly: the website's /responsible (pages/Responsible.tsx). A short intro, then the
 * six promises as a checked list in one box, then the site footer.
 */
export default function ResponsibleScreen() {
  const { c } = useAg();
  return (
    <Screen>
      <ScreenHeader />
      <Body bottomPad={0} contentContainerStyle={{ gap: 16, paddingTop: 8 }} testID="responsible-page">
        <PageHead eyebrow={RESPONSIBLE.eyebrow} title={RESPONSIBLE.title} />
        <AgText variant="body" style={{ fontSize: 16, lineHeight: 26 }} testID="responsible-intro">{brand(RESPONSIBLE.intro)}</AgText>
        <Box style={styles.list}>
          {RESPONSIBLE.promises.map((p, i) => (
            <View key={p.b} style={styles.row} testID={`responsible-promise-${i}`}>
              <View style={[styles.dot, { borderColor: c.r }]}>
                <Icon name="check" size={13} color={c.r} />
              </View>
              <AgText variant="body" style={styles.text}>
                <AgText variant="body" color={c.inkStrong} style={[styles.text, { fontFamily: 'NotoSans_500Medium' }]}>{p.b}</AgText>{' '}
                {p.t}
              </AgText>
            </View>
          ))}
        </Box>
        <PageFoot />
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // .ag-host-track li.done: an accent-ringed dot with a tick, the line beside it.
  list: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  text: { flex: 1, fontSize: 15, lineHeight: 22 },
});
