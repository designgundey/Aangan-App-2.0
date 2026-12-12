import React from 'react';
import { StyleSheet } from 'react-native';

import { Body, Screen, ScreenHeader } from '@/components';
import { ExploreContent } from '@/components/explore/ExploreContent';

/**
 * Explore as a page of its own, for links that open it (Saved, Trips, the footer). The header's
 * Search shows the same content as a popup over the current screen instead (SearchPopup).
 */
export default function ExploreScreen() {
  return (
    <Screen>
      <ScreenHeader />
      <Body padded={false} contentContainerStyle={styles.page} testID="explore-page">
        <ExploreContent />
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: 16, paddingTop: 16, paddingBottom: 24, paddingHorizontal: 16 },
});
