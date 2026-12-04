/**
 * Voice search, as the website's components/CategoryFilterBar.tsx (useVoice, VoicePanel) does it with
 * the browser's speech recognition, here through expo-speech-recognition: the mic button, the
 * recording pop-up with its wave and the words as they come, and the line that says why a recording
 * ended without words. Language en-IN, as the website uses for English.
 *
 * Where the phone cannot listen (Expo Go has no native module, or no recognition service) the mic is
 * not drawn at all: `voiceAvailable()` is false.
 */
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';

import { useI18n } from '@/i18n';

import { Press } from './Press';
import { AgSheet, AgText, Button, Icon } from './primitives';
import { useAg } from './ThemeProvider';

type Listener = { remove: () => void };
type SpeechModule = {
  isRecognitionAvailable: () => boolean;
  requestPermissionsAsync: () => Promise<{ granted: boolean; canAskAgain?: boolean }>;
  start: (o: Record<string, unknown>) => void;
  stop: () => void;
  abort: () => void;
  addListener: (event: string, fn: (ev: any) => void) => Listener;
};

let mod: SpeechModule | null | undefined;
/** The native module, or null where there is none (Expo Go, a build without it). Never throws. */
function speech(): SpeechModule | null {
  if (mod !== undefined) return mod;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = (require('expo-speech-recognition') as { ExpoSpeechRecognitionModule: SpeechModule }).ExpoSpeechRecognitionModule ?? null;
  } catch {
    mod = null;
  }
  return mod;
}

/** Whether this phone can turn speech into a search. */
export function voiceAvailable(): boolean {
  const m = speech();
  if (!m) return false;
  try {
    return !!m.isRecognitionAvailable();
  } catch {
    return false;
  }
}

/** Why a voice search ended without words. */
export type VoiceError = 'unsupported' | 'blocked' | 'nomic' | 'nospeech' | 'network';

/** The engine's error code as the website's reasons. */
export function voiceErrorOf(code: string | undefined): VoiceError | null {
  if (!code || code === 'aborted') return null;
  if (code === 'not-allowed' || code === 'service-not-allowed') return 'blocked';
  if (code === 'audio-capture') return 'nomic';
  if (code === 'network') return 'network';
  if (code === 'language-not-supported') return 'unsupported';
  return 'nospeech';
}

/** Quiet after the last word this long: the search is taken as finished and the pop-up closes. */
const VOICE_PAUSE_MS = 1200;
/** The last words came in as final: search after this short beat. */
const VOICE_FINAL_MS = 250;
/** Asked to stop but the engine never says it ended: search with the words so far. */
const VOICE_END_GRACE_MS = 1200;
/** Nothing heard at all this long: stop. */
const VOICE_IDLE_MS = 8000;

/**
 * One recording at a time. `onText` gets the words when it ends with some; `onDone` gets the final
 * words ('' when nothing was heard, null when cancelled).
 */
export function useVoice(onText: (text: string) => void, onDone?: (text: string | null) => void, onStart?: () => void) {
  const [listening, setListening] = useState(false);
  const [hearing, setHearing] = useState(false);
  const [heard, setHeard] = useState('');
  const [error, setError] = useState<VoiceError | null>(null);
  /** The voice's loudness 0–1 for the wave (the engine's volume events). */
  const level = useRef(new Animated.Value(0)).current;
  const run = useRef<{ end: (search: boolean) => void; finishNow: () => void } | null>(null);
  const cbs = useRef({ onText, onDone, onStart });
  cbs.current = { onText, onDone, onStart };

  // Leaving the screen mid-recording: stop quietly, nothing after unmount.
  useEffect(() => () => run.current?.end(false), []);

  const start = async () => {
    setError(null);
    const m = speech();
    if (!m || !voiceAvailable()) {
      setError('unsupported');
      return;
    }
    if (run.current) return;
    let perm: { granted: boolean };
    try {
      perm = await m.requestPermissionsAsync();
    } catch {
      perm = { granted: false };
    }
    if (!perm.granted) {
      setError('blocked');
      return;
    }
    cbs.current.onStart?.();

    let words = '';
    let failed: VoiceError | null = null;
    let done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const subs: Listener[] = [];
    const clear = () => {
      if (timer) clearTimeout(timer);
      timer = undefined;
    };
    // The one way a recording ends: the pop-up closes and (with words) the search runs.
    const finish = (search = true) => {
      if (done) return;
      done = true;
      clear();
      subs.forEach((s) => s.remove());
      run.current = null;
      level.setValue(0);
      setListening(false);
      setHearing(false);
      if (!search) {
        try {
          m.abort();
        } catch {
          /* already stopped */
        }
        setHeard('');
        cbs.current.onDone?.(null);
        return;
      }
      if (failed && !words) setError(failed);
      else if (!words) setError('nospeech');
      if (words) cbs.current.onText(words);
      cbs.current.onDone?.(words);
    };
    // Ask the engine to stop; if it never says it ended, finish anyway.
    const stopThenFinish = () => {
      clear();
      try {
        m.stop();
      } catch {
        /* already stopped */
      }
      timer = setTimeout(() => finish(), VOICE_END_GRACE_MS);
    };
    const stopAfter = (ms: number) => {
      clear();
      timer = setTimeout(stopThenFinish, ms);
    };
    const hear = () => setHearing(true);

    subs.push(m.addListener('soundstart', hear));
    subs.push(m.addListener('speechstart', hear));
    subs.push(m.addListener('volumechange', (ev: { value?: number }) => {
      // -2 … 10; anything under 0 is silence.
      const v = Math.max(0, Math.min(1, (Number(ev?.value) || 0) / 10));
      level.setValue(v);
    }));
    subs.push(m.addListener('result', (ev: { isFinal?: boolean; results?: { transcript?: string }[] }) => {
      words = String(ev?.results?.[0]?.transcript || '').trim();
      setHeard(words);
      hear();
      if (ev?.isFinal) {
        // Final words: nothing more is coming, search now rather than wait for the engine to end.
        clear();
        timer = setTimeout(() => {
          try {
            m.abort();
          } catch {
            /* ignore */
          }
          finish();
        }, VOICE_FINAL_MS);
      } else stopAfter(VOICE_PAUSE_MS);
    }));
    subs.push(m.addListener('error', (ev: { error?: string }) => {
      failed = voiceErrorOf(ev?.error) ?? failed;
    }));
    subs.push(m.addListener('end', () => finish()));

    run.current = {
      end: (search) => finish(search),
      finishNow: () => {
        if (!words) {
          stopThenFinish();
          return;
        }
        try {
          m.abort();
        } catch {
          /* ignore */
        }
        finish();
      },
    };
    setHeard('');
    setHearing(false);
    setListening(true);
    try {
      m.start({ lang: 'en-IN', interimResults: true, maxAlternatives: 1, continuous: false, volumeChangeEventOptions: { enabled: true, intervalMillis: 100 } });
      stopAfter(VOICE_IDLE_MS);
    } catch {
      failed = 'nospeech';
      finish();
    }
  };

  /** Stop and search with what was said so far. */
  const stop = () => run.current?.finishNow();
  /** Stop and throw the words away. */
  const cancel = () => run.current?.end(false);
  const toggle = () => (run.current ? stop() : void start());
  return { listening, hearing, heard, error, level, clearError: () => setError(null), start: () => void start(), stop, cancel, toggle };
}

export type Voice = ReturnType<typeof useVoice>;

/** The round mic beside a search pill (.vbtn), filled while it listens. */
export function MicButton({ voice, testID, light }: { voice: Voice; testID?: string; light?: boolean }) {
  const { t } = useI18n();
  const { c } = useAg();
  const on = voice.listening;
  return (
    <Press accessibilityRole="button" accessibilityLabel={t('dxVoice')} accessibilityState={{ selected: on }} onPress={voice.toggle}
      style={[s.round, light
        ? { backgroundColor: on ? c.rPress : c.r, borderColor: on ? c.onR : c.r }
        : { borderColor: on ? c.r : c.outline, backgroundColor: on ? c.r : c.surface }]}
      testID={testID}>
      <Icon name="mic" size={24} color={light || on ? c.onR : c.inkStrong} />
    </Press>
  );
}

function useReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);
  return reduce;
}

const WAVE_BARS = 25;

/** The recording's wave: bars that rise and fall with the voice, tallest in the middle. Still when motion is reduced. */
function VoiceWave({ level, hearing }: { level: Animated.Value; hearing: boolean }) {
  const { c } = useAg();
  const still = useReducedMotion();
  const sway = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) return undefined;
    const loop = Animated.loop(Animated.timing(sway, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [still, sway]);
  const mid = (WAVE_BARS - 1) / 2;
  return (
    <View style={s.wave} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="voice-wave">
      {Array.from({ length: WAVE_BARS }, (_, i) => {
        const shape = 0.3 + 0.7 * Math.cos(((i - mid) / mid) * (Math.PI / 2));
        const ripple = sway.interpolate({ inputRange: [0, 0.5, 1], outputRange: i % 2 ? [0.55, 1, 0.55] : [1, 0.55, 1] });
        const base = Animated.add(level, hearing ? 0.35 : 0.05);
        const scale = still ? 0.15 + 0.3 * shape : Animated.multiply(Animated.multiply(base, ripple), shape).interpolate({
          inputRange: [0, 1], outputRange: [0.08, 1], extrapolate: 'clamp',
        });
        return <Animated.View key={i} style={[s.bar, { backgroundColor: c.r, transform: [{ scaleY: scale as never }] }]} />;
      })}
    </View>
  );
}

/**
 * The recording pop-up while the mic is on, and the line that says why it stopped without words.
 * The back button, the dim area and the close button cancel, as Cancel does; it closes by itself once
 * the traveller stops speaking, and the search then runs.
 */
export function VoicePanel({ voice }: { voice: Voice }) {
  const { t } = useI18n();
  const { c } = useAg();
  const errText: Record<VoiceError, string> = {
    unsupported: t('dxVoiceUnsupported'),
    blocked: t('dxVoiceBlocked'),
    nomic: t('dxVoiceNomic'),
    nospeech: t('dxVoiceNospeech'),
    network: t('dxVoiceNetwork'),
  };
  return (
    <>
      <AgSheet visible={voice.listening} onClose={voice.cancel} title={t('dxVoice')} testID="voice-modal">
        <View style={s.rec} testID="voice-recording">
          <View style={[s.recMic, { backgroundColor: voice.hearing ? c.r : c.rTint }]}>
            <Icon name="mic" size={28} color={voice.hearing ? c.onR : c.r} />
          </View>
          <VoiceWave level={voice.level} hearing={voice.hearing} />
          <AgText variant="lead" style={{ textAlign: 'center' }} testID="voice-heard">
            {voice.heard ? `“${voice.heard}”` : t('dxVoiceReady')}
          </AgText>
          <AgText variant="small" accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>{t('dxListening')}</AgText>
          <View style={s.recAct}>
            <Button variant="text" label={t('dxCancel')} onPress={voice.cancel} testID="voice-cancel" />
            <Button variant="primary" icon={voice.heard ? 'search' : undefined} label={voice.heard ? t('agSearch') : t('dxVoiceStop')}
              onPress={voice.stop} testID="voice-stop" />
          </View>
        </View>
      </AgSheet>
      {!voice.listening && voice.error ? (
        <View style={s.err} testID="voice-error">
          <AgText variant="error" accessibilityRole="alert" style={{ flex: 1 }}>{errText[voice.error]}</AgText>
          {voice.error !== 'unsupported' && voice.error !== 'nomic' ? (
            <Button variant="text" icon="mic" label={t('dxRetry')} onPress={voice.start} testID="voice-retry" />
          ) : null}
          <Press accessibilityRole="button" accessibilityLabel={t('agClose')} onPress={voice.clearError} hitSlop={8} style={s.errClose}>
            <Icon name="close" size={18} color={c.inkMuted} />
          </Press>
        </View>
      ) : null}
    </>
  );
}

const s = StyleSheet.create({
  round: { width: 56, height: 56, borderRadius: 28, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  rec: { alignItems: 'center', gap: 14, paddingVertical: 8 },
  recMic: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  wave: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, height: 48 },
  bar: { width: 4, height: 48, borderRadius: 2 },
  recAct: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 4 },
  err: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  errClose: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
});
