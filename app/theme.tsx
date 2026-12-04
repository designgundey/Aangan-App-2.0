import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import {
  accentOf,
  AgScope,
  AgText,
  DEFAULT_THEME,
  isThemeKey,
  PageHead,
  PALETTES,
  Press,
  Seg,
  TextField,
  useAg,
  useAgTheme,
} from '@/ag';
import { myProvider, saveBusinessProfile } from '@/api/endpoints';
import { Body, Screen, ScreenHeader } from '@/components';
import { useI18n } from '@/i18n';
import { mix } from '@/lib/businessTheme';
import { useStore } from '@/state/store';

/**
 * The four shades a palette card shows (the website's shadesOf, prototype palette.js fromOne). The
 * near-black and white here are mixing targets that preview each palette's own light look, not page colours.
 */
const shadesOf = (a: string) => ({
  d: mix(a, '#0B0A08', 0.68),
  s: mix(a, '#FFFFFF', 0.955),
  m: mix(a, '#FFFFFF', 0.86),
  c: mix(a, '#FFFFFF', 0.7),
});

type For = 'me' | 'biz';

/**
 * Account → Theme colour, as the website's pages/ThemeColour.tsx: your own colour, then the palettes
 * as cards (swatch strip, a small preview, the name); the app follows at once and remembers it on
 * this device. A host also gets "For me / For my business": the business colour is saved on the
 * server (profile.theme) and paints their public page; this screen previews it while it is picked.
 */
export default function ThemeScreen() {
  const { t } = useI18n();
  const { theme: mine, setTheme } = useAgTheme();
  const { state } = useStore();
  const isHost = !!state.provider?.id && state.user.role === 'provider';
  // `?for=business` opens on the business side, as the website's /theme?for=business (Customise your page links here).
  const params = useLocalSearchParams<{ for?: string }>();
  const [side, setSide] = useState<For>(params.for === 'business' ? 'biz' : 'me');
  const forBiz = isHost && side === 'biz';

  // The business colour: what the server has, then what the host picks (shown at once, saved after).
  const [biz, setBiz] = useState(DEFAULT_THEME);
  // Set once the host picks, so the server's answer arriving later does not undo the pick.
  const pickedBiz = useRef(false);
  useEffect(() => {
    if (!isHost) return undefined;
    let live = true;
    myProvider()
      .then((p) => {
        const th = (p?.extras as Record<string, unknown> | undefined)?.theme;
        if (live && !pickedBiz.current && isThemeKey(th)) setBiz(th);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [isHost]);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const saveBiz = (key: string, wait = 0) => {
    pickedBiz.current = true;
    setBiz(key);
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      setSaveState('saving');
      try {
        await saveBusinessProfile({ profile: { theme: key } });
        setSaveState('saved');
      } catch {
        setSaveState('error');
      }
    }, wait);
  };

  const current = forBiz ? biz : mine;
  const pick = (key: string, wait = 0) => (forBiz ? saveBiz(key, wait) : setTheme(key));

  return (
    <Screen>
      <ScreenHeader />
      <AgScope themeKey={forBiz ? biz : undefined}>
        <ThemeBody
          t={t}
          isHost={isHost}
          side={side}
          setSide={setSide}
          forBiz={forBiz}
          current={current}
          pick={pick}
          saveState={saveState}
        />
      </AgScope>
    </Screen>
  );
}

function ThemeBody({ t, isHost, side, setSide, forBiz, current, pick, saveState }: {
  t: ReturnType<typeof useI18n>['t'];
  isHost: boolean;
  side: For;
  setSide: (v: For) => void;
  forBiz: boolean;
  current: string;
  pick: (key: string, wait?: number) => void;
  saveState: 'idle' | 'saving' | 'saved' | 'error';
}) {
  const { c } = useAg();
  const own = /^#/.test(current) ? current : '';
  const [typed, setTyped] = useState(own);
  useEffect(() => setTyped(own), [own]);
  const ownValid = /^#[0-9a-f]{6}$/i.test(typed.trim());

  const rows: (typeof PALETTES)[] = [];
  for (let i = 0; i < PALETTES.length; i += 2) rows.push(PALETTES.slice(i, i + 2));

  return (
    <Body padded={false} contentContainerStyle={styles.page} testID="theme-page">
      <PageHead eyebrow={t('agYourAccount')} title={t('agThemeTitle')} sub={forBiz ? t('agThemeBizSub') : t('agThemeSub')} />

      {isHost ? (
        <Seg<For> label={t('agThemeTitle')} value={side} onChange={setSide} options={[
          { value: 'me', label: t('agThemeForMe'), icon: 'person', testID: 'theme-for-me' },
          { value: 'biz', label: t('agThemeForBiz'), icon: 'bag', testID: 'theme-for-biz' },
        ]} />
      ) : null}

      {/* Your own colour: a colour code, since a phone has no colour picker of its own. */}
      <View style={[styles.own, { borderColor: c.blush2, backgroundColor: c.cremeHi }]} testID="theme-own">
        <View style={[styles.ownSw, { backgroundColor: ownValid ? typed.trim() : accentOf(current) }]} />
        <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
          <AgText variant="lead">{t('agThemeOwn')}</AgText>
          <TextField
            value={typed}
            onChangeText={(v) => {
              setTyped(v);
              if (/^#[0-9a-f]{6}$/i.test(v.trim())) pick(v.trim().toUpperCase(), 600);
            }}
            // A sample colour code to type over (placeholder text, not a colour the page paints).
            placeholder="#947C47"
            autoCapitalize="characters"
            maxLength={7}
            accessibilityLabel={t('agThemeOwn')}
            hint={t('agThemeOwnSub')}
            testID="theme-own-input"
          />
        </View>
        <Radio on={!!own} />
      </View>

      <View style={{ gap: 12 }} accessibilityRole="radiogroup" accessibilityLabel={t('agThemeTitle')}>
        {rows.map((row, r) => (
          <View key={r} style={{ flexDirection: 'row', gap: 12 }}>
            {row.map((p) => {
              const on = current === p.key;
              const a = accentOf(p.key);
              const sh = shadesOf(a);
              return (
                <Press key={p.key} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${p.name}, ${p.en}`}
                  onPress={() => pick(p.key)} testID={`theme-${p.key}`}
                  style={[styles.card, { borderColor: on ? c.ok : c.blush2, backgroundColor: c.cremeHi, boxShadow: on ? `0 0 0 3px ${c.ok}29` : undefined }]}>
                  <View style={styles.sw}>
                    {[a, sh.d, sh.m, sh.c].map((col, i) => <View key={i} style={{ flex: 1, backgroundColor: col }} />)}
                  </View>
                  <Radio on={on} corner />
                  <View style={[styles.prev, { backgroundColor: sh.s, borderColor: sh.c }]}>
                    <View style={{ width: 64, height: 22, borderRadius: 999, backgroundColor: a }} />
                    <AgText variant="lead" color={sh.d} style={{ fontFamily: 'NotoSans_600SemiBold', fontSize: 18, lineHeight: 18 }}>Aa</AgText>
                  </View>
                  <View style={{ gap: 1 }}>
                    <AgText variant="lead" style={{ fontFamily: 'NotoSans_600SemiBold', lineHeight: 20 }}>{p.name}</AgText>
                    <AgText variant="hint" numberOfLines={1}>{p.key === DEFAULT_THEME ? t('agThemeDefault') : p.en}</AgText>
                  </View>
                </Press>
              );
            })}
            {row.length < 2 ? <View style={{ flex: 1 }} /> : null}
          </View>
        ))}
      </View>

      {forBiz && saveState !== 'idle' ? (
        <AgText variant={saveState === 'error' ? 'error' : 'small'} accessibilityLiveRegion="polite" testID="theme-biz-state">
          {saveState === 'saving' ? t('agThemeSaving') : saveState === 'saved' ? t('agThemeSaved') : t('agThemeError')}
        </AgText>
      ) : null}
    </Body>
  );
}

/** The website's palette radio: an accent ring, or an ok-green disc with a white tick when chosen. */
function Radio({ on, corner }: { on: boolean; corner?: boolean }) {
  const { c } = useAg();
  return (
    <View style={[styles.radio, corner && styles.radioCorner, on ? { backgroundColor: c.ok, borderColor: c.ok } : { borderColor: `${c.r}99`, backgroundColor: c.surface }]}>
      {on ? (
        <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={c.onR} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M5 12.5l4.5 4.5L19 7.5" />
        </Svg>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: 16, paddingTop: 4, paddingBottom: 24, paddingHorizontal: 16 },
  own: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 18, borderWidth: 1, borderStyle: 'dashed' },
  ownSw: { width: 52, height: 52, borderRadius: 26, borderWidth: 3, borderColor: 'rgba(255,255,255,0.6)' },
  card: { flex: 1, minWidth: 0, gap: 10, paddingTop: 44, paddingHorizontal: 12, paddingBottom: 12, borderRadius: 18, borderWidth: 1.5 },
  sw: { position: 'absolute', top: 12, left: 12, right: 40, height: 22, flexDirection: 'row', borderRadius: 10, overflow: 'hidden' },
  prev: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 44, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioCorner: { position: 'absolute', top: 12, right: 12 },
});
