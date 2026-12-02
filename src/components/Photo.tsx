import React, { useState } from 'react';
import { Image, StyleSheet, View, type ViewStyle } from 'react-native';

import { useAg } from '@/ag/ThemeProvider';

import { Placeholder } from './Placeholder';

/**
 * A listing photo. Renders the real image when the backend supplied a URL and
 * falls back to the design's striped placeholder otherwise — including when the
 * URL is there but fails to load, so a dead CDN link never leaves a blank box.
 */
/**
 * Asks Cloudinary for an image sized for a phone.
 *
 * The catalogue stores full-resolution originals, so a listing tile was pulling a multi-megabyte
 * asset to paint a 74pt box — six of them took about fifteen seconds to appear on an emulator on
 * a good connection, and Darjeeling is not a good connection. Cloudinary resizes on delivery, so
 * the fix is three parameters in the URL and no change to what is stored.
 *
 *   w_800   cap the width; every box in this app is far narrower than the originals
 *   q_auto  let Cloudinary pick the quality that still looks right
 *   f_auto  serve WebP/AVIF to clients that accept them
 *
 * Deliberately narrow. It rewrites only `/image/upload/` URLs on res.cloudinary.com that carry
 * no transformation of their own, so a hand-tuned URL is left exactly as written, and anything
 * from another host — MinIO, Unsplash, Pexels — is passed through untouched.
 */
const CLOUDINARY_UPLOAD = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(v\d+\/.+)$/;

export function sizedForPhone(uri?: string): string | undefined {
  if (!uri) return uri;
  const m = CLOUDINARY_UPLOAD.exec(uri);
  if (!m) return uri;
  return `${m[1]}w_800,q_auto,f_auto/${m[2]}`;
}

export function Photo({
  uri,
  label,
  height,
  width,
  radius = 0,
  style,
}: {
  uri?: string;
  /** Describes the shot; also the placeholder caption when there's no image. */
  label?: string;
  height: number;
  width?: number | `${number}%`;
  radius?: number;
  style?: ViewStyle;
}) {
  const [failed, setFailed] = useState(false);
  const { c } = useAg();

  if (!uri || failed) {
    return (
      <Placeholder label={label} height={height} width={width} radius={radius} style={style} />
    );
  }

  return (
    <View
      style={[
        styles.frame,
        { backgroundColor: c.soft, height, borderRadius: radius },
        width != null ? { width } : { alignSelf: 'stretch' },
        style,
      ]}
    >
      <Image
        source={{ uri: sizedForPhone(uri) }}
        accessibilityLabel={label}
        resizeMode="cover"
        onError={() => setFailed(true)}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden' },
});
