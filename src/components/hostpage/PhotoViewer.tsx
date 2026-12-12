import type { ScrollViewInstance } from 'react-native';
import { X } from 'phosphor-react-native/src/icons/X';
import React from 'react';
import { Image, Modal, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AgText, Press } from '@/ag';
import { useI18n } from '@/i18n';

/**
 * A set of photos full screen, swiping through them (the website's PhotoViewer): the host's face
 * alone, or the cover and the photos together. `index` null keeps it closed.
 */
export function PhotoViewer({ photos, index, caption, onClose, testID }: {
  photos: string[]; index: number | null; caption: string; onClose: () => void; testID?: string;
}) {
  const { t } = useI18n();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const pager = React.useRef<ScrollViewInstance>(null);
  return (
    <Modal visible={index != null} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      {/* Black photo scrim and white controls, the same in both modes. */}
      <View style={s.wrap} testID={testID}>
        <ScrollView ref={pager} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
          onLayout={() => pager.current?.scrollTo({ x: (index ?? 0) * width, animated: false })}>
          {photos.map((uri, i) => (
            <View key={uri + i} style={{ width, height }}>
              <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="contain"
                accessibilityLabel={photos.length > 1 ? t('photoOf', { n: i + 1, total: photos.length }) : caption} />
            </View>
          ))}
        </ScrollView>
        <AgText variant="small" color="#FFFFFF" numberOfLines={1} style={[s.caption, { bottom: insets.bottom + 20 }]}>{caption}</AgText>
        <Press accessibilityRole="button" accessibilityLabel={t('agClose')} onPress={onClose} testID={testID ? `${testID}-close` : undefined}
          style={[s.close, { top: insets.top + 12 }]}>
          <X size={22} color="#FFFFFF" weight="bold" />
        </Press>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: 'rgba(0,0,0,0.94)' },
  caption: { position: 'absolute', left: 16, right: 16, textAlign: 'center' },
  close: { position: 'absolute', right: 16, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.16)' },
});
