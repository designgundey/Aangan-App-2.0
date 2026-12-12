import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Share, StyleSheet, View } from 'react-native';

import { AgText, FONT, Icon, IconButton, Press, useAg, useAgStyles, type Ag } from '@/ag';
import { useToast } from '@/components/Toast';
import { useI18n } from '@/i18n';
import { WEB_BASE } from '@/lib/legal';

/** The track is served by the website, so the app does not carry the file. */
const SRC = `${WEB_BASE}/media/aangan-title.mp3`;

/**
 * expo-audio is a native module: an app binary built before it was added has no player, and a
 * plain import would crash the Feed there. Required once, so such a build shows the card and says
 * the track cannot play instead.
 */
let audio: typeof import('expo-audio') | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  audio = require('expo-audio') as typeof import('expo-audio');
} catch {
  audio = null;
}

const fmt = (s: number) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00');

/**
 * The aangan title track at the top of the Feed (website components/feed/TitleTrack.tsx): play /
 * pause, how far along it is, and a share button that sends a link to the Feed, never the file.
 */
export function TitleTrack() {
  // The player (and its download of the track) is made on the first tap of play, not on every visit
  // to the Feed: most visits never play it.
  const [armed, setArmed] = useState(false);
  if (!audio) return <TitleTrackCard playing={false} at={0} len={NaN} onToggle={null} />;
  if (!armed) return <TitleTrackCard playing={false} at={0} len={NaN} onToggle={() => setArmed(true)} />;
  return <TitleTrackPlayer lib={audio} />;
}

function TitleTrackPlayer({ lib }: { lib: typeof import('expo-audio') }) {
  const player = lib.useAudioPlayer(SRC);
  const status = lib.useAudioPlayerStatus(player);
  const toast = useToast();
  const { t } = useI18n();
  // Made by a tap of play: start playing at once.
  useEffect(() => {
    try { player.play(); } catch { toast.error(t('fdTtFailed')); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player]);
  // Stops when the Feed closes, like the website's pause on unmount.
  useEffect(() => () => { try { player.pause(); } catch { /* already released */ } }, [player]);
  useEffect(() => {
    if (status.didJustFinish) {
      player.pause();
      void player.seekTo(0);
    }
  }, [status.didJustFinish, player]);
  const toggle = () => {
    try {
      if (status.playing) player.pause();
      else player.play();
    } catch {
      toast.error(t('fdTtFailed'));
    }
  };
  return <TitleTrackCard playing={status.playing} at={status.currentTime} len={status.duration || NaN} onToggle={toggle} />;
}

function TitleTrackCard({ playing, at, len, onToggle }: { playing: boolean; at: number; len: number; onToggle: (() => void) | null }) {
  const styles = useAgStyles(makeStyles);
  const ag = useAg();
  const { c } = ag;
  const { t } = useI18n();
  const toast = useToast();
  const pct = Number.isFinite(len) && len > 0 ? Math.min(100, (at / len) * 100) : 0;

  const share = () => {
    const url = `${WEB_BASE}/feed#title-track`;
    void Share.share({ title: 'aangan', message: `${t('fdTtMsg')} ${url}` }).catch(() => {});
  };

  return (
    <View style={[styles.card, { borderColor: c.blush2, boxShadow: ag.shadow.warm }]} testID="feed-title-track">
      <LinearGradient colors={[c.blush, c.creme]} start={{ x: 0, y: 0.2 }} end={{ x: 1, y: 0.8 }} style={[StyleSheet.absoluteFill, { borderRadius: ag.shape.card }]} />
      <Press accessibilityRole="button" accessibilityLabel={playing ? t('fdTtPause') : t('fdTtPlay')} accessibilityState={{ selected: playing }}
        onPress={onToggle ?? (() => toast.error(t('fdTtFailed')))} style={[styles.play, { backgroundColor: c.r }]} testID="feed-title-track-play">
        {playing ? <Bars color={c.onR} /> : <View style={{ marginLeft: 3 }}><Icon name="play" size={22} color={c.onR} /></View>}
      </Press>
      <View style={styles.body}>
        <AgText style={{ fontFamily: FONT[500], fontSize: 15, lineHeight: 20 }} color={c.ink7}>{t('fdTtTitle')}</AgText>
        <AgText variant="small">
          {t('fdTtSub')} · {fmt(at)} / {Number.isFinite(len) ? fmt(len) : '0:50'}
        </AgText>
        <View style={[styles.bar, { backgroundColor: c.hairline }]} accessibilityRole="progressbar" accessibilityLabel={t('fdTtTitle')}
          accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}>
          <View style={{ width: `${pct}%`, height: '100%', backgroundColor: c.r }} />
        </View>
      </View>
      <IconButton label={t('fdTtShare')} icon={<Icon name="share" size={22} color={c.r} />} onPress={share} testID="feed-title-track-share" />
    </View>
  );
}

/** Three bouncing bars while the track plays (the website's .ag-feed-ttbars). */
function Bars({ color }: { color: string }) {
  const vals = useRef([0, 1, 2].map(() => new Animated.Value(0.35))).current;
  useEffect(() => {
    const loops = vals.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 200),
          Animated.timing(v, { toValue: 1, duration: 450, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(v, { toValue: 0.35, duration: 450, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [vals]);
  return (
    <View style={{ flexDirection: 'row', gap: 3, alignItems: 'flex-end', height: 18 }} importantForAccessibility="no-hide-descendants">
      {vals.map((v, i) => (
        <Animated.View key={i} style={{ width: 4, height: 18, borderRadius: 2, backgroundColor: color, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [9, 0] }) }, { scaleY: v }] }} />
      ))}
    </View>
  );
}

const makeStyles = (_: Ag) =>
  StyleSheet.create({
    card: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 22, borderWidth: 1 },
    play: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
    body: { flex: 1, minWidth: 0, gap: 4 },
    bar: { height: 4, borderRadius: 2, overflow: 'hidden' },
  });
