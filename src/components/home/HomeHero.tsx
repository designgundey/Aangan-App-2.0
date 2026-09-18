import { Asset } from 'expo-asset';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import React, { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  ImageBackground,
  Modal,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors, gutter } from '@/theme';

import { Txt } from '../Txt';
import { Wordmark } from '../Wordmark';

const HERO_VIDEO = require('../../../assets/video/hero.mp4');
const HERO_POSTER = 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=1200&q=80';

/** Cycling placeholder labels for the search field */
const SEARCH_HINTS = ['Home Stays', 'Local Drivers', 'Cafés & Food', 'Experiences'];

export function HomeHero({ height, children }: { height: number; children?: React.ReactNode }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { state } = useStore();
  const isGuest = !state.user.onboarded;

  const [stillOnly, setStillOnly] = useState(true);
  const [hintIndex, setHintIndex] = useState(0);
  const [searchText, setSearchText] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  // Honour reduce-motion preference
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

  // Cycle placeholder hints every 2.2 s
  useEffect(() => {
    if (!isGuest) return;
    const timer = setInterval(() => {
      setHintIndex((i) => (i + 1) % SEARCH_HINTS.length);
    }, 2200);
    return () => clearInterval(timer);
  }, [isGuest]);

  // Resolve video URI via expo-asset so Metro dev URLs work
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

  return (
    <View style={[styles.hero, { height }]}>
      {/* Background: silent looping video over poster */}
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

      {/* Gradient overlay — deep at top/bottom, lighter mid */}
      <LinearGradient
        colors={['rgba(8,38,18,0.92)', 'rgba(12,52,24,0.55)', 'rgba(8,38,18,0.90)']}
        locations={[0, 0.44, 1]}
        style={StyleSheet.absoluteFill as never}
      />

      {/* ── TOP BAR ── */}
      <View style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
        {/* Refer link — left */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refer someone"
          onPress={() => router.push('/(onboarding)/login')}
          style={({ pressed }) => [{ opacity: pressed ? 0.65 : 1 }]}
        >
          <Txt font="bodyBold" size={14} color="rgba(255,255,255,0.85)">
            Refer ↗
          </Txt>
        </Pressable>

        {/* Hamburger — right, opens nav drawer */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open menu"
          onPress={() => setMenuOpen(true)}
          style={styles.menuBtn}
        >
          <View style={styles.menuLine} />
          <View style={[styles.menuLine, { width: 20 }]} />
          <View style={styles.menuLine} />
        </Pressable>
      </View>

      {/* ── SLIDE-IN NAV DRAWER ── */}
      <Modal
        visible={menuOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setMenuOpen(false)}
        statusBarTranslucent
      >
        <Pressable style={styles.drawerBackdrop} onPress={() => setMenuOpen(false)} />
        <View style={[styles.drawer, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 }]}>
          {/* Close row */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close menu"
            onPress={() => setMenuOpen(false)}
            style={styles.drawerClose}
          >
            <Txt size={22} color="rgba(255,255,255,0.7)">✕</Txt>
          </Pressable>

          <View style={{ marginBottom: 32, marginLeft: 4 }}>
            <Wordmark height={32} color="#FFFFFF" />
          </View>

          {/* Nav links */}
          {([
            { label: 'Home', route: '/(tourist)/home' as const },
            { label: 'Discover', route: '/category/homestay' as const },
            { label: 'My Trips', route: '/trips' as const },
            { label: 'Profile', route: '/profile' as const },
          ] as const).map(({ label, route }) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              onPress={() => {
                setMenuOpen(false);
                router.push(route as never);
              }}
              style={({ pressed }) => [styles.drawerItem, pressed && { opacity: 0.65 }]}
            >
              <Txt font="displayBlack" size={24} color="#FFFFFF">
                {label}
              </Txt>
            </Pressable>
          ))}

          <View style={styles.drawerDivider} />

          {/* Join as provider */}
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setMenuOpen(false);
              router.push('/(onboarding)/login' as never);
            }}
            style={({ pressed }) => [styles.drawerItem, pressed && { opacity: 0.65 }]}
          >
            <Txt size={14} color="rgba(255,255,255,0.55)" style={{ textDecorationLine: 'underline' }}>
              Join as a Service Provider
            </Txt>
          </Pressable>
        </View>
      </Modal>

      {isGuest ? (
        /* ── GUEST HERO ── */
        <View style={styles.body}>
          {/* ── Centre: Wordmark + Search ── */}
          <View style={styles.heroCentre}>
            <Wordmark height={46} color="#FFFFFF" />

            {/* Search bar with gradient border */}
            <LinearGradient
              colors={['#00D6AF', '#9CFF85']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.searchBorderWrap}
            >
              <View style={styles.searchWrap}>
                <Txt font="bodySemi" size={15} color="rgba(255,255,255,0.72)">
                  Explore{' '}
                </Txt>
                <TextInput
                  value={searchText}
                  onChangeText={setSearchText}
                  placeholder={SEARCH_HINTS[hintIndex]}
                  placeholderTextColor="#5EAF7A"
                  style={styles.searchInput}
                  returnKeyType="search"
                  onSubmitEditing={() => {
                    const q = searchText.trim();
                    if (q) router.push(`/category/homestay?q=${encodeURIComponent(q)}` as never);
                  }}
                />
                {/* Gradient circle submit button */}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Search"
                  onPress={() => {
                    const q = searchText.trim();
                    router.push((q ? `/category/homestay?q=${encodeURIComponent(q)}` : '/category/homestay') as never);
                  }}
                  style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1 }]}
                >
                  <LinearGradient
                    colors={['#00D6AF', '#9CFF85']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.searchBtn}
                  >
                    <Txt font="bodyBold" size={16} color="#0D2010">↗</Txt>
                  </LinearGradient>
                </Pressable>
              </View>
            </LinearGradient>
          </View>

          {/* ── Bottom: CTAs + Provider link ── */}
          <View style={[styles.heroBottom, { paddingBottom: insets.bottom + 115 }]}>
            <View style={styles.ctaRow}>
              {/* Login — gradient fill */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Log in"
                onPress={() => router.push('/(onboarding)/login')}
                style={({ pressed }) => [styles.ctaLoginWrap, pressed && { opacity: 0.85 }]}
              >
                <LinearGradient
                  colors={['#00D6AF', '#9CFF85']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.ctaLoginGradient}
                >
                  <Txt font="bodyBold" size={14} color="#0D1F14">
                    Login →
                  </Txt>
                </LinearGradient>
              </Pressable>

              {/* Explore — gradient border */}
              <LinearGradient
                colors={['#00D6AF', '#9CFF85']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.ctaExploreBorder}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Explore"
                  onPress={() => router.push('/category/homestay' as never)}
                  style={({ pressed }) => [styles.ctaExploreInner, pressed && { opacity: 0.85 }]}
                >
                  <Txt font="bodyBold" size={14} color="#FFFFFF">
                    Explore ↓
                  </Txt>
                </Pressable>
              </LinearGradient>
            </View>

            {/* Provider link */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Join as a Service Provider"
              onPress={() => router.push('/(onboarding)/login')}
              style={styles.providerLink}
            >
              <Txt size={13} color="rgba(255,255,255,0.55)" style={styles.providerText}>
                Join as a Service Provider
              </Txt>
            </Pressable>
          </View>
        </View>
      ) : (
        /* ── LOGGED-IN HERO: original title + injected search widget ── */
        <View style={[styles.bodyAuth, { paddingTop: insets.top + 56 }]}>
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
      )}

      {/* Scroll-down indicator */}
      <View style={[styles.scrollArrow, { paddingBottom: Math.max(insets.bottom + 6, 14) }]}>
        <Txt size={20} color="rgba(255,255,255,0.45)">↓</Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { justifyContent: 'flex-end', overflow: 'hidden' },

  // ── Top bar ──
  topBar: {
    position: 'absolute',
    top: 0,
    right: gutter,
    left: gutter,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  menuBtn: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'flex-end',
    gap: 5,
  },
  menuLine: {
    width: 26,
    height: 2,
    borderRadius: 1,
    backgroundColor: 'rgba(255,255,255,0.85)',
    marginVertical: 2,
  },

  // ── Guest body ──
  body: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: gutter,
  },
  heroCentre: {
    flex: 1,
    justifyContent: 'center',
    gap: 22,
    paddingTop: 60, // clear the top bar
  },
  heroBottom: {
    gap: 20,
  },

  // Search bar: gradient shell → dark inner
  searchBorderWrap: {
    borderRadius: 34,
    padding: 1.5,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 32,
    paddingHorizontal: 16,
    paddingVertical: 11,
    backgroundColor: 'rgba(5,20,10,0.82)',
  },
  searchInput: {
    flex: 1,
    fontFamily: 'DMSans_500Medium',
    fontSize: 15,
    color: '#FFFFFF',
    padding: 0,
  },
  searchBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },

  ctaRow: {
    flexDirection: 'row',
    gap: 10,
  },
  ctaLoginWrap: {
    borderRadius: 34,
    overflow: 'hidden',
  },
  ctaLoginGradient: {
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Gradient-border Explore button
  ctaExploreBorder: {
    flex: 1,
    borderRadius: 34,
    padding: 1.5,
  },
  ctaExploreInner: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 32,
    backgroundColor: 'rgba(5,20,10,0.82)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  providerLink: {
    alignSelf: 'flex-start',
    paddingVertical: 2,
  },
  providerText: {
    textDecorationLine: 'underline',
    textDecorationColor: 'rgba(255,255,255,0.35)',
  },

  // ── Logged-in body ──
  bodyAuth: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: gutter,
    paddingBottom: 34,
  },
  title: { letterSpacing: -0.8 },
  sub: { marginTop: 14, maxWidth: 420 },
  panel: { marginTop: 26 },

  // ── Scroll arrow ──
  scrollArrow: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
  },

  // ── Hamburger drawer ──
  drawerBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  drawer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: '75%',
    backgroundColor: '#0B2414',
    paddingHorizontal: 28,
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(255,255,255,0.08)',
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 24,
    shadowOffset: { width: -8, height: 0 },
    elevation: 20,
  },
  drawerClose: {
    alignSelf: 'flex-end',
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  drawerItem: {
    paddingVertical: 14,
  },
  drawerDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.10)',
    marginVertical: 16,
  },
});
