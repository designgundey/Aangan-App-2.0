import { Asset } from 'expo-asset';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { ImagesSquare } from 'phosphor-react-native';
import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Image, ImageBackground, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors } from '@/theme';

import { Txt } from '../Txt';
import { Wordmark } from '../Wordmark';
import { useLogin } from '../LoginModal';
import { HeroSearch } from './HeroSearch';

const HERO_VIDEO = require('../../../assets/video/hero.mp4');
const HERO_POSTER = 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=1200&q=80';

/**
 * The home hero, laid out as the website's (frontend/src/pages/Discover.tsx + Header.tsx): the
 * video under a black wash, the wordmark top left with the host feed and the account on the right,
 * then "aangan. Every experience.", the line under it, and the search bar.
 */
export function HomeHero({
  height,
  children,
}: {
  height: number;
  children?: React.ReactNode;
  /** Kept for callers; the website's hero has no Explore button, so nothing uses it here. */
  onExplore?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const { state, usingApi } = useStore();
  // Signed out means a guest. On the no-server demo there is no account, so onboarding decides.
  const isGuest = usingApi ? !state.signedIn : !state.user.onboarded;
  const login = useLogin();

  const [stillOnly, setStillOnly] = useState(true);

  // Honour the reduce-motion setting: the poster stands in for the video.
  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => !cancelled && setStillOnly(reduce))
      .catch(() => !cancelled && setStillOnly(false));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (reduce) => setStillOnly(reduce));
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, []);

  // Resolve the video through expo-asset so Metro dev URLs work.
  const [videoUri, setVideoUri] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    Asset.fromModule(HERO_VIDEO)
      .downloadAsync()
      .then((asset) => {
        if (!cancelled) setVideoUri(asset.localUri ?? asset.uri);
      })
      .catch(() => {});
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
  const initial = (state.user.name?.trim()[0] ?? 'A').toUpperCase();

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

      {/* The website's wash: black, heavier at the top and bottom (from-black/80 via-black/45 to-black/75). */}
      <LinearGradient
        colors={['rgba(0,0,0,0.80)', 'rgba(0,0,0,0.45)', 'rgba(0,0,0,0.75)']}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill as never}
      />

      {/* ── Header: wordmark left; host feed and account right ── */}
      <View style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
        <Wordmark height={26} color="#FFFFFF" />
        <View style={styles.topRight}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('navFeed')}
            onPress={() => router.push('/feed' as never)}
            style={({ pressed }) => [styles.feedBtn, pressed && { opacity: 0.85 }]}
          >
            <ImagesSquare size={18} color="#FFFFFF" />
          </Pressable>
          {isGuest ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('heroLogIn')}
              onPress={login.open}
              style={({ pressed }) => [styles.loginBtn, pressed && { opacity: 0.85 }]}
            >
              <Txt font="bodyBold" size={12} color="#FFFFFF">
                {t('heroLogIn')}
              </Txt>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('navProfile')}
              onPress={() => router.push('/profile' as never)}
              style={({ pressed }) => [styles.avatar, pressed && { opacity: 0.85 }]}
            >
              {state.user.avatar ? (
                <Image source={{ uri: state.user.avatar }} style={styles.avatarImg} />
              ) : (
                <Txt font="bodyBold" size={15} color="#FFFFFF">
                  {initial}
                </Txt>
              )}
            </Pressable>
          )}
        </View>
      </View>

      {/* ── Headline, line, search ── */}
      <View style={[styles.body, { paddingTop: insets.top + 60 }]}>
        <Txt font="displayBlack" size={38.4} lineHeight={41.5} color="#FFFFFF" style={styles.title}>
          {t('heroTitle1')}
          {'\n'}
          {t('heroTitle2')}
        </Txt>
        <Txt size={16} lineHeight={26} color="rgba(255,255,255,0.9)" style={{ marginTop: 16 }}>
          {t('heroSubtitle')}
        </Txt>
        <View style={{ marginTop: 28 }}>{children ?? <HeroSearch />}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { overflow: 'hidden' },
  topBar: {
    position: 'absolute',
    top: 0,
    // The website's px-4.
    right: 16,
    left: 16,
    zIndex: 2,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  // The website's header controls: a 36px feed button and a 32px Log in pill.
  feedBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginBtn: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: colors.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: colors.button,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: { width: '100%', height: '100%' },
  body: { flex: 1, justifyContent: 'center', paddingHorizontal: 16, paddingBottom: 80 },
  title: { letterSpacing: -1 },
});
