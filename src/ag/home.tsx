/**
 * Home's own pieces, as the website's frontend/src/pages/Discover.tsx draws them
 * (styles/screens/home.css): the photo carousel, the red search row, List your Business, and the
 * section frame with its wavy rule.
 */
import { Asset } from 'expo-asset';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Image,
  ImageBackground,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { getHostSignupInfo, type HostSignupInfo } from '@/api/endpoints';
import { isApiEnabled } from '@/api/client';
import { useI18n, type StringKey } from '@/i18n';
import { WEB_BASE } from '@/lib/legal';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { useOnScreen } from '@/lib/useOnScreen';
import { useStore } from '@/state/store';

import type { IconName } from './icons';
import { AgText, Icon } from './primitives';
import { Press } from './Press';
import { useAg } from './ThemeProvider';

const HERO_VIDEO = require('../../assets/video/hero.mp4');
const media = (path: string) => `${WEB_BASE}${path}`;

function useReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);
  return reduce;
}

/* ---------- photo carousel ---------- */

type Slide = { go: string; img: string; title: StringKey; sub: StringKey };
const SLIDES: Slide[] = [
  { go: '/category/spot', img: media('/media/spots/tiger.jpg'), title: 'agBn1', sub: 'agBn1s' },
  { go: '/category/homestay', img: media('/media/biz/homestays/1.jpg'), title: 'agBn2', sub: 'agBn2s' },
  { go: '/category/driver', img: media('/media/cars/mahindra-bolero-1.jpg'), title: 'agBn3', sub: 'agBn3s' },
  { go: '/provider/join', img: media('/media/list-business.jpg'), title: 'agBn4', sub: 'agBn4s' },
];
/** How long a photo slide stays; the video stays for its own length. */
const PHOTO_MS = 6000;

/**
 * The hill video, then four photo slides. Swipe, or tap a dot; on its own it moves on when the video
 * ends and after 6 s on each photo. The active dot fills as the slide runs.
 */
export function Banners() {
  const { t } = useI18n();
  const { state } = useStore();
  const { width } = useWindowDimensions();
  const slideW = Math.min(width, 720) - 32;
  // Business mode: a host already has a business, so "List your business" is left out.
  const slides = state.mode === 'provider' ? SLIDES.filter((s) => s.go !== '/provider/join') : SLIDES;
  const count = slides.length + 1;
  // Hidden (another screen over Home, or the app in the background): hold still like reduced motion,
  // so the slide timer, the progress bar and the video stop instead of running unseen.
  const onScreen = useOnScreen();
  const still = useReducedMotion() || !onScreen;
  const [at, setAt] = useState(0);
  const track = useRef<ScrollView>(null);
  const fill = useRef(new Animated.Value(0)).current;

  const [videoUri, setVideoUri] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    Asset.fromModule(HERO_VIDEO).downloadAsync().then((a) => alive && setVideoUri(a.localUri ?? a.uri)).catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const player = useVideoPlayer(videoUri, (p) => {
    p.loop = false;
    p.muted = true;
  });

  // The index follows every move (a scroll without animation fires no momentum event).
  const go = (k: number) => {
    setAt(k);
    track.current?.scrollTo({ x: slideW * k, animated: !still });
  };
  const next = () => go((at + 1) % count);

  // The video plays only while it is the slide on show, from the start each time.
  useEffect(() => {
    if (!videoUri) return;
    if (at === 0 && !still) {
      player.currentTime = 0;
      player.play();
    } else {
      player.pause();
    }
  }, [at, still, videoUri, player]);
  useEventListener(player, 'playToEnd', () => at === 0 && next());

  // The active dot's fill: the photo's 6 s, or the video's length.
  useEffect(() => {
    fill.setValue(0);
    if (still) return undefined;
    // The video's own length (it moves on when it ends, playToEnd); a video stuck loading or never
    // playing moves on once well past its length, as the website does (+4 s).
    const video = at === 0 && !!videoUri;
    const ms = video ? Math.max(4000, (player.duration || 20) * 1000) + 4000 : PHOTO_MS;
    // scaleX runs on the native driver: the JS thread no longer draws every frame of the bar.
    const anim = Animated.timing(fill, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: true });
    anim.start(({ finished }) => {
      if (finished) next();
    });
    return () => anim.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, still, videoUri]);

  return (
    <View style={[s.banners, { width: slideW, height: (slideW * 9) / 16 }]} accessibilityLabel={t('agBanners')} testID="home-banners"
      onTouchStart={() => fill.setValue(0)}>
      <ScrollView
        ref={track}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setAt(Math.round(e.nativeEvent.contentOffset.x / slideW))}
      >
        <View style={{ width: slideW, height: '100%' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <ImageBackground source={{ uri: media('/media/hero-poster.jpg') }} style={StyleSheet.absoluteFill} resizeMode="cover">
            {videoUri && !still ? <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} pointerEvents="none" surfaceType="textureView" /> : null}
          </ImageBackground>
        </View>
        {slides.map((sl, i) => (
          <Press key={sl.go} accessibilityRole="link" accessibilityLabel={`${t(sl.title)}. ${t(sl.sub)}`} onPress={() => router.push(sl.go as never)}
            style={{ width: slideW, height: '100%' }} testID={`home-banner-${i + 1}`}>
            <Image source={{ uri: sl.img }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.15)', 'rgba(0,0,0,0.45)', 'rgba(0,0,0,0.72)']} locations={[0.12, 0.38, 0.68, 1]} style={StyleSheet.absoluteFill} />
            <View style={s.bt}>
              <AgText variant="lead" color="#FFFFFF" style={{ fontSize: 22, lineHeight: 26, letterSpacing: -0.44 }}>{t(sl.title)}</AgText>
              <AgText variant="hint" color="rgba(255,255,255,0.9)" style={{ fontSize: 13, lineHeight: 18 }}>{t(sl.sub)}</AgText>
            </View>
          </Press>
        ))}
      </ScrollView>
      <View style={s.dots} pointerEvents="box-none">
        {Array.from({ length: count }, (_, k) => (
          <Press key={k} haptic={false} accessibilityRole="button" accessibilityLabel={t('agSlideN', { n: k + 1 })} accessibilityState={{ selected: k === at }}
            onPress={() => go(k)} hitSlop={{ top: 10, bottom: 10, left: 4, right: 4 }}
            style={[s.dot, k === at && s.dotOn]}>
            {k === at ? (
              <Animated.View style={[StyleSheet.absoluteFill, s.dotFill, still ? null : { transform: [{ scaleX: fill }], transformOrigin: 'left' }]} />
            ) : null}
          </Press>
        ))}
      </View>
    </View>
  );
}

/* ---------- search row ---------- */

const SEARCH_WORDS: StringKey[] = ['agSwStays', 'agSwDrivers', 'agSwSpots', 'agSwGuides', 'agSwCafes', 'agSwShops'];

/** The resting placeholder: the six kinds, typed and deleted letter by letter (held still for reduced motion). */
function useTypewriter(words: string[], still: boolean): string {
  const [shown, setShown] = useState(words[0]);
  useEffect(() => {
    setShown(words[0]);
    if (still) return undefined;
    let i = 0;
    let pos = words[0].length;
    let deleting = true;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const word = words[i % words.length];
      if (deleting) {
        pos -= 1;
        setShown(word.slice(0, Math.max(0, pos)));
        if (pos <= 0) {
          deleting = false;
          i += 1;
          pos = 0;
          timer = setTimeout(tick, 320);
          return;
        }
        timer = setTimeout(tick, 40);
        return;
      }
      pos += 1;
      setShown(word.slice(0, pos));
      if (pos >= word.length) {
        deleting = true;
        timer = setTimeout(tick, 1400);
        return;
      }
      timer = setTimeout(tick, 85);
    };
    timer = setTimeout(tick, 1400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words.join('|'), still]);
  return shown;
}

/**
 * The red search row (the website's BookingWidget search row, prototype v7 home): a red 56 pill with
 * the typed hint, then the round mic (only where the phone can listen, `mic`) and the round filter
 * button. Drawn here; what it searches and the panel it opens live in components/home/HomeSearch.
 */
export function SearchRow({ value, onChange, onSubmit, onFocus, onBlur, mic, panelOpen, onToggleFilters, inputRef }: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  mic?: React.ReactNode;
  panelOpen?: boolean;
  onToggleFilters: () => void;
  inputRef?: React.Ref<TextInput>;
}) {
  const { t } = useI18n();
  const { c } = useAg();
  // The typing placeholder rests while Home is hidden or the app is in the background.
  const onScreen = useOnScreen();
  const still = useReducedMotion() || !onScreen;
  const [focused, setFocused] = useState(false);
  const hint = useTypewriter(SEARCH_WORDS.map((k) => t(k)), still);
  return (
    <View style={s.searchRow} testID="home-search">
      <View style={[s.search, { backgroundColor: c.r }]}>
        <Press accessibilityRole="button" accessibilityLabel={t('agSearch')} onPress={onSubmit} style={s.qbtn} testID="home-search-go">
          <Icon name="search" size={22} color="#FFFFFF" />
        </Press>
        <View style={{ flex: 1, height: '100%', justifyContent: 'center' }}>
          <TextInput
            ref={inputRef}
            value={value}
            onChangeText={onChange}
            onSubmitEditing={onSubmit}
            onFocus={() => {
              setFocused(true);
              onFocus?.();
            }}
            onBlur={() => {
              setFocused(false);
              onBlur?.();
            }}
            returnKeyType="search"
            accessibilityLabel={t('dxDestination')}
            placeholder={focused ? t('dxDestinationPh') : ''}
            placeholderTextColor="rgba(255,255,255,0.72)"
            selectionColor="#FFFFFF"
            style={s.qinput}
            testID="home-search-input"
          />
          {!value && !focused ? (
            <View pointerEvents="none" style={s.qph}>
              <AgText variant="input" color="rgba(255,255,255,0.62)" numberOfLines={1} style={{ letterSpacing: 0.5 }} testID="search-hint">{hint}</AgText>
              {still ? null : <View style={s.caret} />}
            </View>
          ) : null}
        </View>
        {value ? (
          <Press accessibilityRole="button" accessibilityLabel={t('dxClearSearch')} onPress={() => onChange('')} style={s.qclear}>
            <Icon name="close" size={18} color="#FFFFFF" />
          </Press>
        ) : null}
        {value.trim() ? (
          <Press accessibilityRole="button" accessibilityLabel={t('agSearch')} onPress={onSubmit} style={s.qgo} testID="home-search-submit">
            <AgText variant="button" color={c.r}>{t('agSearch')}</AgText>
          </Press>
        ) : null}
      </View>
      {mic}
      <Press accessibilityRole="button" accessibilityLabel={t('agFilters')} accessibilityState={{ expanded: !!panelOpen }} onPress={onToggleFilters}
        style={({ pressed }) => [s.round, { backgroundColor: pressed || panelOpen ? c.rPress : c.r }]} testID="home-filter">
        <Icon name="filter" size={22} color="#FFFFFF" />
      </Press>
    </View>
  );
}

/* ---------- List your Business ---------- */

/** The sign-up info, read once per launch and shared by both cards on Home. */
let signupCache: Promise<HostSignupInfo> | null = null;
function useSignupInfo(enabled: boolean): HostSignupInfo | null {
  const [info, setInfo] = useState<HostSignupInfo | null>(null);
  useEffect(() => {
    if (!enabled || !isApiEnabled()) return undefined;
    let alive = true;
    signupCache ??= getHostSignupInfo();
    signupCache.then((v) => alive && setInfo(v)).catch(() => {
      signupCache = null;
    });
    return () => {
      alive = false;
    };
  }, [enabled]);
  return info;
}

/** The card's footer: a few host faces and "N are in", the free start under it. */
function HostFreeNote({ info }: { info: HostSignupInfo | null }) {
  const { t } = useI18n();
  const { c } = useAg();
  const live = info?.live_hosts ?? 0;
  const faces = (info?.recent_hosts ?? []).slice(0, 3).map((h) => fixMediaUrl(h.avatar)).filter(Boolean);
  return (
    <View style={{ alignItems: 'flex-end', gap: 2, flexShrink: 1 }}>
      {live > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} testID="host-count">
          <View style={{ flexDirection: 'row' }}>
            {faces.map((u, i) => (
              <Image key={u} source={{ uri: u }} style={[s.face, { borderColor: c.surface, marginLeft: i ? -8 : 0, backgroundColor: c.rTint }]} />
            ))}
          </View>
          <AgText variant="hint" style={{ fontSize: 13, lineHeight: 18 }}>
            <AgText variant="hint" color={c.inkStrong} style={{ fontSize: 13, fontFamily: 'NotoSans_600SemiBold' }}>{live}</AgText> {t('agAreIn')}
          </AgText>
        </View>
      ) : null}
      <AgText variant="hint" style={{ fontSize: 13, lineHeight: 18, textAlign: 'right' }} testID="host-fee-chip">
        {t('agFreeStart', { count: info?.grace_bookings ?? 2 })}
      </AgText>
    </View>
  );
}

/** "List your Business" (the website's JoinCard); not shown on the business side. */
export function JoinCard({ end }: { end?: boolean }) {
  const { t } = useI18n();
  const ag = useAg();
  const { c } = ag;
  const { state } = useStore();
  const info = useSignupInfo(state.mode !== 'provider');
  if (state.mode === 'provider') return null;
  return (
    <View style={[s.join, { borderColor: c.blush2, boxShadow: ag.shadow.warm }]} testID={end ? 'home-join-card-end' : 'home-join-card'}>
      <LinearGradient colors={[c.blushHi, c.blush]} style={StyleSheet.absoluteFill} />
      <Image source={{ uri: media(end ? '/media/list-business-2.jpg' : '/media/list-business.jpg') }} style={s.joinImg} resizeMode="cover"
        accessibilityLabel={t('agJoinTitle')} />
      <View style={s.joinBody}>
        <AgText variant="section" accessibilityRole="header">{t('agJoinTitle')}</AgText>
        <AgText variant="small">{t('agJoinSub')}</AgText>
        <View style={s.joinRow}>
          <Press accessibilityRole="link" onPress={() => router.push('/provider/join' as never)}
            style={({ pressed }) => [s.redBtn, { backgroundColor: pressed ? c.rPress : c.r }]} testID={end ? 'banner-provider-cta-end' : 'banner-provider-cta'}>
            <AgText variant="buttonSmall" color="#FFFFFF">{t('agJoinCta')}</AgText>
            <View style={s.redGo}><Icon name="arrowne" size={15} color={c.r} /></View>
          </Press>
          <HostFreeNote info={info} />
        </View>
      </View>
    </View>
  );
}

/* ---------- sections ---------- */

/** The wavy rule above each section (home.css: a 48 x 10 wave, repeated, at 45%). */
function WavyRule({ width, colour, opacity = 0.45 }: { width: number; colour: string; opacity?: number }) {
  if (width <= 0) return null;
  let d = 'M0 5';
  for (let x = 0; x < width; x += 24) d += ` Q ${x + 6} 0 ${x + 12} 5 T ${x + 24} 5`;
  return (
    <Svg width={width} height={10} style={{ position: 'absolute', top: 0, left: 0, opacity }} pointerEvents="none">
      <Path d={d} fill="none" stroke={colour} strokeWidth={1.4} strokeLinecap="round" />
    </Svg>
  );
}

/** "See all" with its circled arrow (and an icon before it for Find a ride). */
export function SeeAllLink({ label, go, icon, testID }: { label: string; go: string; icon?: IconName; testID?: string }) {
  const { c } = useAg();
  const circ = (name: IconName) => (
    <View style={[s.circ, { borderColor: c.r }]}><Icon name={name} size={16} color={c.r} /></View>
  );
  return (
    <Press accessibilityRole="link" onPress={() => router.push(go as never)} hitSlop={4} style={s.seeAll} testID={testID}>
      {icon ? circ(icon) : null}
      <AgText variant="segment" color={c.r} style={{ fontFamily: 'NotoSans_600SemiBold' }}>{label}</AgText>
      {circ('arrowne')}
    </Press>
  );
}

/**
 * One Home section: the wavy rule, an accent eyebrow, a big title, See all. `band` and `soft` are the
 * tinted ones (a blush wash; `band` is also edged in the accent).
 */
export function HomeSection({ eyebrow, title, action, tone, children, testID }: {
  eyebrow: string; title: string; action?: React.ReactNode; tone?: 'band' | 'soft'; children: React.ReactNode; testID?: string;
}) {
  const { c } = useAg();
  const [w, setW] = useState(0);
  const tinted = !!tone;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} testID={testID}
      style={[s.sec, tinted && s.secTinted, tone === 'band' && [s.secBand, { borderColor: `${c.r}99` }], tone === 'soft' && s.secSoft]}>
      {tinted ? <LinearGradient colors={[c.blush, `${c.blush}00`]} style={[StyleSheet.absoluteFill, { borderRadius: tone === 'soft' ? 24 : 0, borderBottomLeftRadius: 22, borderBottomRightRadius: 22 }]} /> : null}
      <WavyRule width={w} colour="#947C47" opacity={tone === 'band' ? 0.6 : 0.45} />
      <View style={s.secHead}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <AgText variant="eyebrow" style={{ fontSize: 11, letterSpacing: 1.54 }}>{eyebrow}</AgText>
          <AgText variant="section" accessibilityRole="header" style={{ fontSize: 28, lineHeight: 32, letterSpacing: -0.84 }}>{title}</AgText>
        </View>
        {action}
      </View>
      {children}
    </View>
  );
}

/** Lays items out in rows of `n` (the website's CSS grids), the last row padded so cards keep their width. */
export function Grid<T>({ items, n, gap, render }: { items: T[]; n: number; gap: number; render: (it: T, i: number) => React.ReactNode }) {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += n) rows.push(items.slice(i, i + n));
  return (
    <View style={{ gap }}>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: 'row', gap }}>
          {row.map((it, i) => <View key={i} style={{ flex: 1, minWidth: 0 }}>{render(it, r * n + i)}</View>)}
          {Array.from({ length: n - row.length }, (_, k) => <View key={`pad${k}`} style={{ flex: 1 }} />)}
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  banners: { alignSelf: 'center', marginTop: 4, marginBottom: 2, borderRadius: 14, overflow: 'hidden', backgroundColor: '#2d0808' },
  bt: { position: 'absolute', left: 16, right: 16, bottom: 30, gap: 2 },
  dots: { position: 'absolute', left: 0, right: 0, bottom: 10, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.55)', overflow: 'hidden' },
  dotOn: { width: 26, backgroundColor: 'rgba(255,255,255,0.4)' },
  dotFill: { backgroundColor: '#FFFFFF', borderRadius: 999 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  search: { flex: 1, minWidth: 0, height: 56, flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 6, paddingRight: 8, borderRadius: 999 },
  qbtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  qclear: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  qgo: { height: 36, paddingHorizontal: 14, marginRight: 4, borderRadius: 18, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  qinput: { height: '100%', color: '#FFFFFF', fontFamily: 'NotoSans_400Regular', fontSize: 16, letterSpacing: 0.5, paddingVertical: 0 },
  qph: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row', alignItems: 'center' },
  caret: { width: 1.5, height: 17, marginLeft: 1, backgroundColor: 'rgba(255,255,255,0.85)' },
  round: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  join: { marginTop: 12, borderRadius: 22, borderWidth: 1, overflow: 'hidden' },
  joinImg: { width: '100%', aspectRatio: 11 / 4 },
  joinBody: { gap: 10, padding: 16 },
  joinRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  face: { width: 24, height: 24, borderRadius: 12, borderWidth: 2 },
  redBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 44, paddingLeft: 16, paddingRight: 6, borderRadius: 999 },
  redGo: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  sec: { position: 'relative', paddingTop: 22, marginTop: 10 },
  secTinted: { marginHorizontal: -10, paddingHorizontal: 10, paddingBottom: 14 },
  secBand: { borderWidth: 1, borderTopWidth: 0, borderBottomLeftRadius: 22, borderBottomRightRadius: 22 },
  secSoft: { borderRadius: 24 },
  secHead: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginTop: 16, marginBottom: 10 },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  circ: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center', opacity: 0.85 },
});
