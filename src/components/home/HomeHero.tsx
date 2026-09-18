import { Asset } from 'expo-asset';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, ImageBackground, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/i18n';
import { gutter } from '@/theme';

import { Txt } from '../Txt';
import { Wordmark } from '../Wordmark';

/**
 * The site's hero: a silent looping video over a still poster, under a
 * full-height dark gradient (frontend/src/components/HeroMedia.tsx).
 *
 * The site ships the clip as WebM, which iOS cannot play, so the app bundles an
 * H.264 MP4 transcoded from the same source. The poster is painted underneath
 * and stays visible while the video opens, and is all that shows when motion is
 * turned off.
 */
const HERO_VIDEO = require('../../../assets/video/hero.mp4');
/** The site's poster frame (frontend/src/pages/Discover.tsx `HERO_POSTER`). */
const HERO_POSTER = 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=1200&q=80';

export function HomeHero({ height, children }: { height: number; children?: React.ReactNode }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  // The site skips the video for anyone who asked for less motion; honour the
  // same preference here.
  const [stillOnly, setStillOnly] = useState(true);

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => !cancelled && setStillOnly(reduce))
      .catch(() => !cancelled && setStillOnly(false));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (reduce) =>
      setStillOnly(reduce),
    );
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, []);

  /**
   * The clip is handed to the player as a local file rather than as the bundled
   * module. In development the module resolves to a Metro dev-server URL, and
   * the player's own HTTP stack times out fetching it even though the rest of
   * the app loads over that server fine. Downloading it through expo-asset uses
   * the normal fetch path and leaves a file:// URI the player just opens.
   */
  const [videoUri, setVideoUri] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Asset.fromModule(HERO_VIDEO)
      .downloadAsync()
      .then((asset) => {
        if (!cancelled) setVideoUri(asset.localUri ?? asset.uri);
      })
      .catch(() => {
        // The poster is already painted underneath, so a failure here just
        // means the hero stays still.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const player = useVideoPlayer(videoUri, (p) => {
    p.loop = true;
    p.muted = true;
  });

  useEffect(() => {
    if (stillOnly || !videoUri) player.pause();
    else player.play();
  }, [stillOnly, videoUri, player]);

  const showVideo = !stillOnly && videoUri !== null;

  return (
    <View style={[styles.hero, { height }]}>
      <ImageBackground source={{ uri: HERO_POSTER }} style={StyleSheet.absoluteFill} resizeMode="cover">
        {showVideo ? (
          <VideoView
            player={player}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            nativeControls={false}
            pointerEvents="none"
          />
        ) : null}
      </ImageBackground>

      {/* Full-height wash so the copy stays legible whatever the frame does. */}
      <LinearGradient
        colors={['rgba(0,0,0,0.8)', 'rgba(0,0,0,0.45)', 'rgba(0,0,0,0.75)']}
        style={StyleSheet.absoluteFill as never}
      />

      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Wordmark height={26} color="#FFFFFF" />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Log in"
          onPress={() => router.push('/(onboarding)/login')}
          style={({ pressed }) => [styles.loginHitArea, pressed && { opacity: 0.85 }]}
        >
          <View style={styles.loginCta}>
            <Txt font="bodyBold" size={14} color="#FFFFFF">
              Log in
            </Txt>
          </View>
        </Pressable>
      </View>

      <View style={[styles.body, { paddingTop: insets.top + 56 }]}>
        <Txt font="displayBlack" size={38} lineHeight={41} color="#FFFFFF" style={styles.title}>
          {t('heroTitle1')}
          {'\n'}
          {t('heroTitle2')}
        </Txt>
        <Txt size={15} lineHeight={22} color="rgba(255,255,255,0.9)" style={styles.sub}>
          {t('heroSubtitle')}
        </Txt>

        <View style={styles.panel}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { justifyContent: 'flex-end', overflow: 'hidden' },
  header: {
    position: 'absolute',
    top: 0,
    right: gutter,
    left: gutter,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  loginHitArea: { minWidth: 78, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  loginCta: {
    minWidth: 76,
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D92D2D',
  },
  body: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: gutter,
    paddingBottom: 34,
  },
  title: { letterSpacing: -0.8 },
  sub: { marginTop: 14, maxWidth: 420 },
  panel: { marginTop: 26 },
});
