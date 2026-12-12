import { Headphones } from 'phosphor-react-native/src/icons/Headphones';
import { Pause } from 'phosphor-react-native/src/icons/Pause';
import { Play } from 'phosphor-react-native/src/icons/Play';
import { SpeakerHigh } from 'phosphor-react-native/src/icons/SpeakerHigh';
import { SpeakerSlash } from 'phosphor-react-native/src/icons/SpeakerSlash';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { useI18n } from '@/i18n';
import { radius, touch } from '@/theme';
import { Touch } from './ui';
import { Txt } from './Txt';
import { useAgStyles, useAg, type Ag } from '@/ag';

/**
 * "Audio story & narration" on a listing: reads the listing's About text aloud with the phone's
 * own voice, as the website's AudioGuide does with the browser's.
 *
 * expo-speech is a native module. It is loaded here, inside try, so an app build made before it
 * was added (a dev client, or an older store build running new JS) shows no player rather than
 * crashing the listing page.
 */
type SpeechModule = typeof import('expo-speech');
let Speech: SpeechModule | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  Speech = require('expo-speech') as SpeechModule;
} catch {
  Speech = null;
}

/** `compact`: only the round play/pause button, to sit beside the listing's name. */
export function AudioGuide({ title, about, compact }: { title: string; about?: string; compact?: boolean }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const voice = useRef<string | undefined>(undefined);
  // Each start gets a number, so the end of an older reading cannot switch off a newer one.
  const run = useRef(0);

  const text = about?.trim() || `Welcome to ${title}, an authentic destination in the Darjeeling hills.`;

  // An Indian English voice when the phone has one, then any English voice (website: getBestVoice).
  useEffect(() => {
    if (!Speech) return;
    Speech.getAvailableVoicesAsync()
      .then((voices) => {
        const en = voices.find((v) => v.language?.toLowerCase().replace('_', '-') === 'en-in')
          ?? voices.find((v) => v.language?.toLowerCase().startsWith('en'));
        voice.current = en?.identifier;
      })
      .catch(() => {});
  }, []);

  const stop = useCallback(() => {
    run.current += 1;
    void Speech?.stop();
    setPlaying(false);
  }, []);

  // Stop talking when the listing closes.
  useEffect(() => () => { run.current += 1; void Speech?.stop(); }, []);

  const start = useCallback((silent: boolean) => {
    if (!Speech) return;
    const mine = ++run.current;
    void Speech.stop();
    const done = () => { if (run.current === mine) setPlaying(false); };
    Speech.speak(text, {
      language: 'en-IN',
      voice: voice.current,
      rate: 0.9,
      pitch: 1.0,
      // Volume is honoured on the web build; a phone has no per-utterance volume, so muting there
      // pauses the reading instead (see toggleMute).
      volume: silent ? 0 : 1,
      onDone: done,
      onStopped: done,
      onError: done,
    });
    setPlaying(true);
  }, [text]);

  if (!Speech) return null;

  const togglePlay = () => (playing ? stop() : start(muted));
  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (!playing) return;
    if (Platform.OS === 'web') start(next);
    else if (next) stop();
  };

  const status = playing ? (muted ? t('audioPlayingMuted') : t('audioPlaying')) : t('audioListen');

  if (compact) {
    return (
      <Touch
        accessibilityRole="button"
        accessibilityLabel={playing ? t('audioPause') : `${t('audioPlay')}: ${t('audioTitle')}`}
        onPress={togglePlay}
        style={styles.play}
        testID="audio-play-toggle"
      >
        {playing ? <Pause size={18} color={c.onR} weight="fill" /> : <Play size={18} color={c.onR} weight="fill" />}
      </Touch>
    );
  }

  return (
    <View style={styles.box} testID="audio-guide-player">
      <View style={styles.head}>
        <View style={styles.headIcon}>
          <Headphones size={14} color={c.onR} />
        </View>
        <Txt font="bodyBold" size={11.5} color={c.r} letterSpacing={0.8}>
          {t('audioTitle').toUpperCase()}
        </Txt>
      </View>
      <View style={styles.row}>
        <Touch
          accessibilityRole="button"
          accessibilityLabel={playing ? t('audioPause') : t('audioPlay')}
          onPress={togglePlay}
          style={styles.play}
          testID="audio-play-toggle"
        >
          {playing ? <Pause size={16} color={c.onR} weight="fill" /> : <Play size={16} color={c.onR} weight="fill" />}
        </Touch>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt font="bodySemi" size={11.5} color={c.inkMuted}>
            {status}
          </Txt>
          <View style={styles.track}>
            <View style={[styles.fill, { width: playing ? '75%' : '0%' }]} />
          </View>
        </View>
        <Touch
          accessibilityRole="button"
          accessibilityLabel={muted ? t('audioUnmute') : t('audioMute')}
          onPress={toggleMute}
          hitSlop={8}
          style={styles.mute}
          testID="audio-mute-toggle"
        >
          {muted ? <SpeakerSlash size={18} color={c.fail} /> : <SpeakerHigh size={18} color={c.inkMuted} />}
        </Touch>
      </View>
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  box: { marginTop: 24, borderRadius: radius.card, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.soft, padding: 14 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: c.hairline },
  headIcon: { width: 26, height: 26, borderRadius: 13, backgroundColor: c.r, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 },
  play: { width: touch, height: touch, borderRadius: touch / 2, backgroundColor: c.r, alignItems: 'center', justifyContent: 'center' },
  track: { height: 6, borderRadius: 3, backgroundColor: c.hairline, overflow: 'hidden', marginTop: 5 },
  fill: { height: 6, borderRadius: 3, backgroundColor: c.r },
  mute: { width: touch, height: touch, alignItems: 'center', justifyContent: 'center' },
});
