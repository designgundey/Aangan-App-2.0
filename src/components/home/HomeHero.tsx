import { Asset } from 'expo-asset';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  ImageBackground,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors, gutter } from '@/theme';

import { Txt } from '../Txt';
import { Wordmark } from '../Wordmark';
import { LoginModal } from '../LoginModal';
import { HeroSearch } from './HeroSearch';

const HERO_VIDEO = require('../../../assets/video/hero.mp4');
const HERO_POSTER = 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=1200&q=80';

export function HomeHero({
  height,
  children,
  onExplore,
}: {
  height: number;
  children?: React.ReactNode;
  /** What "Explore ↓" does: the home screen scrolls down to its Explore Darjeeling feed. */
  onExplore?: () => void;
}) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { state, signOut, usingApi } = useStore();
  // Signed out means a guest, whatever onboarding they once finished: `onboarded` survives signing
  // out, so keying on it left a signed-out user looking at "My Trips". On the no-server demo there
  // is no account to sign into, so onboarding is all there is to go on.
  const isGuest = usingApi ? !state.signedIn : !state.user.onboarded;

  const [stillOnly, setStillOnly] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);

  // Animations
  const drawerAnim = useRef(new Animated.Value(340)).current;
  const arrowAnim = useRef(new Animated.Value(0)).current;
  const borderPulse = useRef(new Animated.Value(0.7)).current;

  const openDrawer = () => {
    setMenuOpen(true);
    Animated.timing(drawerAnim, {
      toValue: 0,
      duration: 260,
      useNativeDriver: true,
    }).start();
  };

  const closeDrawer = () => {
    Animated.timing(drawerAnim, {
      toValue: 340,
      duration: 220,
      useNativeDriver: true,
    }).start(() => setMenuOpen(false));
  };

  // Up and down bouncing animation for arrow
  useEffect(() => {
    if (stillOnly) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(arrowAnim, {
          toValue: 6,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(arrowAnim, {
          toValue: 0,
          duration: 900,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [stillOnly, arrowAnim]);

  // CTA border gradient pulse
  useEffect(() => {
    if (stillOnly) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(borderPulse, {
          toValue: 1,
          duration: 1400,
          useNativeDriver: true,
        }),
        Animated.timing(borderPulse, {
          toValue: 0.65,
          duration: 1400,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [stillOnly, borderPulse]);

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
          onPress={() => router.push('/refer' as never)}
          style={({ pressed }) => [{ opacity: pressed ? 0.65 : 1 }]}
        >
          <Txt font="bodyBold" size={14} color="rgba(255,255,255,0.85)">
            Refer ↗
          </Txt>
        </Pressable>

        {/* Hamburger — right, opens nav drawer (smaller footprint) */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open menu"
          onPress={openDrawer}
          style={styles.menuBtn}
        >
          <View style={styles.menuLine} />
          <View style={[styles.menuLine, { width: 14 }]} />
          <View style={styles.menuLine} />
        </Pressable>
      </View>

      {/* ── SLIDE-IN NAV DRAWER (From Right) ── */}
      <Modal
        visible={menuOpen}
        transparent
        animationType="fade"
        onRequestClose={closeDrawer}
        statusBarTranslucent
      >
        <Pressable style={styles.drawerBackdrop} onPress={closeDrawer} />
        <Animated.View
          style={[
            styles.drawer,
            {
              paddingTop: insets.top + 16,
              paddingBottom: insets.bottom + 24,
              transform: [{ translateX: drawerAnim }],
            },
          ]}
        >
          {/* Close row */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close menu"
            onPress={closeDrawer}
            style={styles.drawerClose}
          >
            <Txt size={22} color="rgba(255,255,255,0.7)">✕</Txt>
          </Pressable>

          {/* Wordmark in drawer */}
          <View style={{ marginBottom: 32, marginLeft: 4 }}>
            <Wordmark height={32} color="#FFFFFF" />
          </View>

          {/* Nav links (Home removed, Discover triggers explore scroll) */}
          {[
            {
              label: 'Discover',
              action: () => {
                closeDrawer();
                if (onExplore) onExplore();
                else router.push('/category/all' as never);
              },
            },
            {
              label: 'My Trips',
              action: () => {
                closeDrawer();
                router.push('/trips' as never);
              },
            },
            {
              label: 'Saved',
              action: () => {
                closeDrawer();
                router.push('/saved' as never);
              },
            },
            {
              label: 'Refer & Earn',
              action: () => {
                closeDrawer();
                router.push('/refer' as never);
              },
            },
            {
              label: 'Profile',
              action: () => {
                closeDrawer();
                router.push('/profile' as never);
              },
            },
          ].map(({ label, action }) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              onPress={action}
              style={({ pressed }) => [styles.drawerItem, pressed && { opacity: 0.65 }]}
            >
              <Txt font="displayBlack" size={24} color="#FFFFFF">
                {label}
              </Txt>
            </Pressable>
          ))}

          <View style={styles.drawerDivider} />

          {/* Login option when guest (Log Out removed from drawer per requirements) */}
          {isGuest ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                closeDrawer();
                setLoginModalOpen(true);
              }}
              style={({ pressed }) => [styles.drawerItem, pressed && { opacity: 0.65 }]}
            >
              <Txt font="displayBold" size={20} color="#34D399">
                Log In
              </Txt>
            </Pressable>
          ) : null}

          {/* Join as provider */}
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              closeDrawer();
              router.push('/provider/join' as never);
            }}
            style={({ pressed }) => [styles.drawerItem, pressed && { opacity: 0.65 }]}
          >
            <Txt size={14} color="rgba(255,255,255,0.55)" style={{ textDecorationLine: 'underline' }}>
              Join as a Service Provider
            </Txt>
          </Pressable>
        </Animated.View>
      </Modal>

      {/* ── UNIFIED HERO BODY (Both Guest and Logged-In) ── */}
      <View style={styles.body}>
        {/* ── Centre: Wordmark + Search (Logo 15px bigger & 10px up) ── */}
        <View style={styles.heroCentre}>
          <Wordmark height={61} color="#FFFFFF" />
          {children ?? <HeroSearch />}
        </View>

        {/* ── Bottom: CTAs + Provider link ── */}
        <View style={[styles.heroBottom, { paddingBottom: insets.bottom + 115 }]}>
          <View style={styles.ctaRow}>
            {/* Login or My Trips — Forest Emerald gradient fill */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isGuest ? 'Log in' : 'My Trips'}
              onPress={() => {
                if (isGuest) setLoginModalOpen(true);
                else router.push('/trips');
              }}
              style={({ pressed }) => [styles.ctaLoginWrap, pressed && { opacity: 0.85 }]}
            >
              <LinearGradient
                colors={['#1F8F6A', '#34D399']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.ctaLoginGradient}
              >
                <Txt font="bodyBold" size={14} color="#0D2010">
                  {isGuest ? 'Log in →' : 'My Trips →'}
                </Txt>
              </LinearGradient>
            </Pressable>

            {/* Explore — animated gradient border + 80% opacity fill */}
            <Animated.View style={[styles.ctaExploreBorder, { opacity: borderPulse }]}>
              <LinearGradient
                colors={['#1F8F6A', '#34D399']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={StyleSheet.absoluteFill}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Explore"
                onPress={onExplore ?? (() => router.push('/category/all' as never))}
                style={({ pressed }) => [styles.ctaExploreInner, pressed && { opacity: 0.85 }]}
              >
                <Txt font="bodyBold" size={14} color="#FFFFFF">
                  Explore ↓
                </Txt>
              </Pressable>
            </Animated.View>
          </View>

          {/* Provider link with breathing room */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Join as a Service Provider"
            onPress={() => router.push('/provider/join' as never)}
            style={styles.providerLink}
          >
            <Txt size={13} color="rgba(255,255,255,0.65)" style={styles.providerText}>
              Join as a Service Provider
            </Txt>
          </Pressable>
        </View>
      </View>

      {/* Scroll-down indicator with vertical bouncing animation */}
      <Animated.View
        style={[
          styles.scrollArrow,
          {
            paddingBottom: Math.max(insets.bottom + 6, 14),
            transform: [{ translateY: arrowAnim }],
          },
        ]}
      >
        <Txt font="bodyBold" size={24} color="#FFFFFF">↓</Txt>
      </Animated.View>

      {/* Login Popup Modal (Directly on Homescreen) */}
      <LoginModal visible={loginModalOpen} onClose={() => setLoginModalOpen(false)} />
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
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'flex-end',
    gap: 3.5,
  },
  menuLine: {
    width: 20,
    height: 1.5,
    borderRadius: 1,
    backgroundColor: 'rgba(255,255,255,0.85)',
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
    paddingTop: 50, // shifted 10px up
  },
  heroBottom: {
    gap: 24, // breathing space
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
    backgroundColor: 'rgba(8,26,14,0.80)', // 80% opacity
    alignItems: 'center',
    justifyContent: 'center',
  },

  providerLink: {
    alignSelf: 'flex-start',
    paddingVertical: 6,
    marginTop: 4,
  },
  providerText: {
    textDecorationLine: 'underline',
    textDecorationColor: 'rgba(255,255,255,0.35)',
  },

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
