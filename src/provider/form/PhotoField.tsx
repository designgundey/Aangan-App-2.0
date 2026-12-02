import React from 'react';
import { StyleSheet, View } from 'react-native';

import { useAg } from '@/ag';
import { Photo, Slab, Touch, Txt } from '@/components';
import { useI18n } from '@/i18n';
import { radius } from '@/theme';

/**
 * The listing photo: a tile that always answers a tap (it is only held while a photo is being
 * read or uploaded), with a note under it and any error in plain words.
 */
export function PhotoField({
  label,
  uri,
  busy,
  error,
  note,
  onPress,
}: {
  label: string;
  uri: string;
  busy: boolean;
  error: string | null;
  note?: string;
  onPress: () => void;
}) {
  const { t } = useI18n();
  const { c } = useAg();
  return (
    <>
      <Slab style={{ marginTop: 16 }}>{label}</Slab>
      <Touch
        accessibilityRole="button"
        accessibilityLabel={uri ? t('changePhoto') : t('addPhoto')}
        onPress={onPress}
        disabled={busy}
        style={{ marginTop: 8 }}
      >
        <View>
          <Photo uri={uri} height={160} radius={radius.card} />
          <View style={styles.overlay}>
            <Txt font="bodyBold" size={12} color={c.onR}>
              {busy ? t('uploadingPhoto') : uri ? t('changePhoto') : t('addPhoto')}
            </Txt>
          </View>
        </View>
      </Touch>
      {note ? (
        <Txt size={11.5} lineHeight={17} color={c.inkFaint} style={{ marginTop: 7 }}>
          {note}
        </Txt>
      ) : null}
      {error ? (
        <Txt size={12} lineHeight={17} color={c.fail} style={{ marginTop: 6 }}>
          {error}
        </Txt>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    backgroundColor: 'rgba(11,10,8,0.78)', // a dark scrim over the photo
    borderRadius: radius.chip,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
});
