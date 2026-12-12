import * as Location from 'expo-location';
import { LinearGradient } from 'expo-linear-gradient';
import { Drop } from 'phosphor-react-native/src/icons/Drop';
import { Sun } from 'phosphor-react-native/src/icons/Sun';
import { SunHorizon } from 'phosphor-react-native/src/icons/SunHorizon';
import { Wind } from 'phosphor-react-native/src/icons/Wind';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { AgText, FONT, Icon, Press, useAg, useAgStyles, type Ag, type IconName } from '@/ag';
import { geocodeSearch, reverseGeocode } from '@/api/endpoints';
import { useI18n, type StringKey } from '@/i18n';
import { mix } from '@/lib/businessTheme';

/**
 * The Feed's weather box (website components/WeatherForecast.tsx HillWeather): five days for each
 * hill town in one Open-Meteo call, a day picker, Kanchenjunga at sunrise from the morning cloud,
 * "Search location" through the backend's geocoder and "My location" from the phone.
 */

interface DayForecast {
  date: string;
  code: number;
  tempMax: number;
  tempMin: number;
  rain: number | null;
  sunrise: string | null;
  sunset: string | null;
  humidity: number | null;
  wind: number | null;
  uv: number | null;
  dawnCloud: number | null;
  now?: { temp: number; feels: number; humidity: number; wind: number; code: number };
}
type Peak = 'clear' | 'partly' | 'hidden';
type Kind = 'clear' | 'partly' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm';

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const DAYS = 5;
const MIN_QUERY_LEN = 3;
const ICON: Record<Kind, IconName> = { clear: 'sun', partly: 'pcloud', cloud: 'cloud', fog: 'fog', rain: 'rain', snow: 'snow', storm: 'storm' };
const CONDITION: Record<Kind, StringKey> = {
  clear: 'wxCClear', partly: 'wxCPartlyCloudy', cloud: 'wxCCloudy', fog: 'wxCFog', rain: 'wxCRain', snow: 'wxCSnow', storm: 'wxCStorm',
};

function kindOf(code: number): Kind {
  if (code === 0) return 'clear';
  if (code <= 2) return 'partly';
  if (code === 3) return 'cloud';
  if (code <= 48) return 'fog';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'storm';
  return 'rain';
}

function peakOf(d: DayForecast): Peak | null {
  if (d.dawnCloud == null) return null;
  const k = kindOf(d.code);
  if (k === 'fog' || k === 'storm' || (k === 'rain' && (d.rain ?? 0) >= 60)) return 'hidden';
  if (d.dawnCloud <= 25) return 'clear';
  if (d.dawnCloud <= 60) return 'partly';
  return 'hidden';
}

/** Where Kanchenjunga can be seen at all: the Darjeeling hills, Kalimpong and Sikkim. */
const seesPeak = (lat: number, lng: number) => lat >= 26.7 && lat <= 27.9 && lng >= 87.9 && lng <= 88.95;

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null);
const hhmm = (v: unknown) => (typeof v === 'string' ? v.slice(11, 16) : null);

async function fetchForecasts(points: Array<{ lat: number; lng: number }>): Promise<DayForecast[][]> {
  const lat = points.map((p) => p.lat).join(',');
  const lng = points.map((p) => p.lng).join(',');
  const daily = 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,relative_humidity_2m_mean,wind_speed_10m_max,uv_index_max';
  const current = 'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code';
  const res = await fetch(
    `${FORECAST_URL}?latitude=${lat}&longitude=${lng}&daily=${daily}&current=${current}&hourly=cloud_cover&timezone=Asia%2FKolkata&forecast_days=${DAYS}`,
  );
  if (!res.ok) throw new Error(`forecast ${res.status}`);
  const body = await res.json();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const list: any[] = Array.isArray(body) ? body : [body];
  return list.map((fc) => {
    const d = fc?.daily;
    if (!d?.time?.length) return [];
    const dawn: Record<string, number[]> = {};
    const ht: string[] = fc?.hourly?.time || [];
    ht.forEach((stamp, i) => {
      const hour = Number(stamp.slice(11, 13));
      const v = fc.hourly.cloud_cover?.[i];
      if (hour >= 5 && hour <= 8 && typeof v === 'number') (dawn[stamp.slice(0, 10)] ||= []).push(v);
    });
    const c = fc?.current;
    const now = c && typeof c.temperature_2m === 'number'
      ? {
        temp: Math.round(c.temperature_2m),
        feels: Math.round(c.apparent_temperature ?? c.temperature_2m),
        humidity: num(c.relative_humidity_2m) ?? 0,
        wind: num(c.wind_speed_10m) ?? 0,
        code: Number(c.weather_code ?? d.weather_code?.[0] ?? 3),
      }
      : undefined;
    return d.time.map((date: string, i: number) => {
      const cl = dawn[date];
      return {
        date,
        code: d.weather_code?.[i] ?? 3,
        tempMax: Math.round(d.temperature_2m_max[i]),
        tempMin: Math.round(d.temperature_2m_min[i]),
        rain: d.precipitation_probability_max?.[i] ?? null,
        sunrise: hhmm(d.sunrise?.[i]),
        sunset: hhmm(d.sunset?.[i]),
        humidity: num(d.relative_humidity_2m_mean?.[i]),
        wind: num(d.wind_speed_10m_max?.[i]),
        uv: num(d.uv_index_max?.[i]),
        dawnCloud: cl?.length ? Math.round(cl.reduce((a, b) => a + b, 0) / cl.length) : null,
        ...(i === 0 && now ? { now } : {}),
      } as DayForecast;
    });
  });
}

const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const dayOf = (iso: string) => new Date(`${iso}T00:00`).getDay();
/** "6:12 AM", as the website's en clock writes it. */
function clock(v: string | null) {
  if (!v) return '–';
  const [h, m] = v.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

/** The sky card: a dark-to-accent gradient with a soft glow in the corner (.ag-feed-wx). */
function Sky({ children, testID }: { children: React.ReactNode; testID?: string }) {
  const ag = useAg();
  const styles = useAgStyles(makeStyles);
  return (
    <View style={[styles.wx, { boxShadow: ag.shadow.warm }]} testID={testID}>
      <LinearGradient colors={[mix(ag.c.r, '#000000', 0.63), ag.c.r]} start={{ x: 0.3, y: 0 }} end={{ x: 0.7, y: 1 }} style={StyleSheet.absoluteFill} />
      {/* The website's corner glow: a white radial fade, 28% at the centre to nothing at 70%. */}
      <View pointerEvents="none" style={styles.glow}>
        <Svg width={220} height={220}>
          <Defs>
            <RadialGradient id="wxglow" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.28} />
              <Stop offset="0.7" stopColor="#FFFFFF" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={110} cy={110} r={110} fill="url(#wxglow)" />
        </Svg>
      </View>
      {children}
    </View>
  );
}

function ForecastView({ place, days, peak }: { place: string; days: DayForecast[]; peak: boolean }) {
  const styles = useAgStyles(makeStyles);
  const { t } = useI18n();
  const [sel, setSel] = useState(0);
  useEffect(() => { setSel(0); }, [place]);
  const day = days[Math.min(sel, days.length - 1)];
  const now = sel === 0 ? day.now : undefined;
  const k = kindOf(now?.code ?? day.code);
  const dayName = (d: DayForecast, i: number) => (i === 0 ? t('wxToday') : i === 1 ? t('wxTomorrow') : WEEKDAY[dayOf(d.date)]);
  const pk = peak ? peakOf(day) : null;
  const peakWord = (p: Peak) => ({ clear: t('wxPeakLineClear'), partly: t('wxPeakLinePartly'), hidden: t('wxPeakLineHidden') }[p]);
  const W = '#FFFFFF';
  const facts = [
    { icon: <Drop size={13} color={W} />, label: t('wxHumidity'), value: `${now?.humidity ?? day.humidity ?? '–'}%` },
    { icon: <Wind size={13} color={W} />, label: t('wxWind'), value: `${now?.wind ?? day.wind ?? '–'} km/h` },
    { icon: <Sun size={13} color={W} />, label: t('wxUv'), value: day.uv != null ? String(day.uv) : '–' },
    { icon: <SunHorizon size={13} color={W} />, label: t('wxSunrise'), value: clock(day.sunrise) },
    { icon: <SunHorizon size={13} color={W} weight="fill" />, label: t('wxSunset'), value: clock(day.sunset) },
  ];

  return (
    <Sky testID="weather-forecast">
      <View style={styles.top}>
        <View style={[styles.eye, { flexShrink: 1 }]}>
          <Icon name="pin" size={14} color={W} />
          <AgText style={styles.eyeText} numberOfLines={1}>{place}</AgText>
        </View>
        <AgText style={styles.eyeText} testID="weather-day-name">{now ? t('wxNow') : dayName(day, sel)}</AgText>
      </View>
      <View style={styles.now}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <AgText style={styles.temp}>{now ? now.temp : day.tempMax}°</AgText>
          <AgText style={styles.cond}>
            {t(CONDITION[k])}
            {now ? <AgText style={[styles.cond, { fontFamily: FONT[400], opacity: 0.8 }]}> · {t('wxFeels', { n: now.feels })}</AgText> : null}
          </AgText>
          <View style={styles.hl}>
            <AgText style={styles.hlText}>H {day.tempMax}° · L {day.tempMin}°</AgText>
            {day.rain != null ? (
              <>
                <AgText style={styles.hlText}> · </AgText>
                <Icon name="rain" size={13} color={W} />
                <AgText style={styles.hlText}> {day.rain}%</AgText>
              </>
            ) : null}
          </View>
        </View>
        <View style={{ opacity: 0.95 }}><Icon name={ICON[k]} size={88} color={W} /></View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.facts} testID="weather-facts">
        {facts.map((f) => (
          <View key={f.label} style={styles.fact}>
            <View style={styles.factHead}>{f.icon}<AgText style={styles.factLabel}>{f.label}</AgText></View>
            <AgText style={styles.factValue}>{f.value}</AgText>
          </View>
        ))}
      </ScrollView>

      {pk ? (
        <View style={styles.peak} testID="weather-peak-next">
          <View style={{ opacity: pk === 'hidden' ? 0.35 : pk === 'partly' ? 0.65 : 1 }}><Icon name="mountain" size={18} color={W} /></View>
          <AgText style={styles.peakText}>
            <AgText style={[styles.peakText, { fontFamily: FONT[600] }]}>{t('wxPeakTitle')}</AgText> · {peakWord(pk)}
          </AgText>
        </View>
      ) : null}

      <View style={styles.strip} accessibilityLabel={t('wxDays')}>
        {days.map((d, i) => {
          const dk = kindOf(d.code);
          const label = i === 0 ? t('wxToday') : WEEKDAY[dayOf(d.date)].slice(0, 3);
          const dp = peak ? peakOf(d) : null;
          return (
            <Press key={d.date} accessibilityRole="button" accessibilityState={{ selected: sel === i }} accessibilityLabel={`${label}, ${t(CONDITION[dk])}`}
              onPress={() => setSel(i)} style={[styles.col, sel === i && { backgroundColor: 'rgba(255,255,255,0.18)' }]} testID={`weather-forecast-day-${d.date}`}>
              <AgText style={styles.colLabel} numberOfLines={1}>{label}</AgText>
              <Icon name={ICON[dk]} size={22} color={W} />
              <AgText style={styles.colMax}>{d.tempMax}°</AgText>
              <AgText style={[styles.colLabel, { opacity: 0.7 }]}>{d.tempMin}°</AgText>
              {dp ? (
                <View style={{ opacity: dp === 'hidden' ? 0.35 : dp === 'partly' ? 0.65 : 1 }} testID={`weather-peak-${d.date}`}>
                  <Icon name="mountain" size={14} color={W} />
                  {dp === 'hidden' ? <View style={styles.cross} /> : null}
                </View>
              ) : null}
            </Press>
          );
        })}
      </View>
    </Sky>
  );
}

type Town = { name: string; lat: number; lng: number; custom?: boolean; place?: string };
const TOWNS: Town[] = [
  { name: 'Darjeeling', lat: 27.041, lng: 88.2663 },
  { name: 'Ghum', lat: 27.0087, lng: 88.253 },
  { name: 'Kurseong', lat: 26.88, lng: 88.279 },
  { name: 'Kalimpong', lat: 27.0594, lng: 88.4695 },
  { name: 'Mirik', lat: 26.887, lng: 88.187 },
  { name: 'Lepchajagat', lat: 27.029, lng: 88.201 },
  { name: 'Sittong', lat: 26.946, lng: 88.364 },
  { name: 'Gangtok', lat: 27.3389, lng: 88.6065 },
];
let townCache: { at: number; data: DayForecast[][] } | null = null;
const CACHE_MS = 3 * 60 * 60 * 1000;
type Hit = { name: string; lat: number; lng: number; sub?: string };

export function HillWeather() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const [towns, setTowns] = useState<Town[]>(TOWNS);
  const [data, setData] = useState<DayForecast[][] | null>(townCache && Date.now() - townCache.at < CACHE_MS ? townCache.data : null);
  const [failed, setFailed] = useState(false);
  const [sel, setSel] = useState(0);
  const [busy, setBusy] = useState('');
  const [oneFailed, setOneFailed] = useState(false);
  const [locFailed, setLocFailed] = useState(false);
  const [finding, setFinding] = useState(false);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[]>([]);
  const [searching, setSearching] = useState(false);
  const myName = t('wxMyLoc');

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const fc = await fetchForecasts(TOWNS);
      townCache = { at: Date.now(), data: fc };
      setData(fc);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => { if (!data) void load(); }, [data, load]);

  useEffect(() => {
    if (!finding) return undefined;
    const needle = q.trim();
    if (needle.length < MIN_QUERY_LEN) { setHits([]); setSearching(false); return undefined; }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await geocodeSearch(needle);
        if (cancelled) return;
        setHits(res.slice(0, 6).map((r) => {
          const parts = String(r.display_name || '').split(',').map((s) => s.trim()).filter(Boolean);
          return { name: parts[0] || needle, sub: parts.slice(1, 3).join(', '), lat: Number(r.lat), lng: Number(r.lon) };
        }).filter((h, i, all) => Number.isFinite(h.lat) && Number.isFinite(h.lng) && all.findIndex((x) => x.name === h.name && x.sub === h.sub) === i));
      } catch {
        if (!cancelled) setHits([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 450);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [q, finding]);

  const addPlace = async (place: Town, key: string) => {
    const at = towns.findIndex((x) => x.name.toLowerCase() === place.name.toLowerCase());
    if (at >= 0 && data?.[at]?.length) { setSel(at); setFinding(false); return; }
    setBusy(key);
    setOneFailed(false);
    try {
      const [fc] = await fetchForecasts([place]);
      if (!fc?.length) throw new Error('empty');
      const keep = towns.map((x, i) => [x, data?.[i] || []] as const).filter(([x]) => x.name.toLowerCase() !== place.name.toLowerCase());
      setTowns([{ ...place, custom: true }, ...keep.map(([x]) => x)]);
      setData([fc, ...keep.map(([, d]) => d)]);
      setSel(0);
      setFinding(false);
      setQ('');
    } catch {
      setOneFailed(true);
    } finally {
      setBusy('');
    }
  };

  const myLocation = async () => {
    const at = towns.findIndex((x) => x.custom && x.name === myName);
    if (at >= 0) { setSel(at); return; }
    setBusy('me');
    setLocFailed(false);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') throw new Error('denied');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setBusy('');
      const lat = +pos.coords.latitude.toFixed(3);
      const lng = +pos.coords.longitude.toFixed(3);
      await addPlace({ name: myName, lat, lng }, 'me');
      // Name the town alongside the forecast; the chip stays "My location" if that fails.
      reverseGeocode(lat, lng)
        .then((name) => {
          const town = String(name || '').split(',').map((x) => x.trim()).filter(Boolean).pop();
          if (town) setTowns((all) => all.map((x) => (x.custom && x.name === myName ? { ...x, place: town } : x)));
        })
        .catch(() => {});
    } catch {
      setBusy('');
      setLocFailed(true);
    }
  };

  const days = data?.[sel] || [];
  const needle = q.trim().toLowerCase();
  const townHits = TOWNS.filter((x) => !needle || x.name.toLowerCase().includes(needle));
  const here = towns[sel];
  const W = '#FFFFFF';

  return (
    <View testID="feed-weather" accessibilityLabel={t('fdKindWeather')}>
      {days.length > 0 && here ? (
        <ForecastView place={here.place ? `${here.name} · ${here.place}` : here.name} days={days} peak={seesPeak(here.lat, here.lng)} />
      ) : (
        <Sky testID="weather-forecast">
          <View style={styles.top}><AgText style={styles.eyeText}>{t('fdKindWeather')}</AgText></View>
          {failed ? (
            <>
              <AgText style={styles.msg}>{t('wxFailed')}</AgText>
              <Press accessibilityRole="button" onPress={() => void load()} style={styles.retry} testID="weather-retry">
                <AgText variant="buttonSmall" color={W}>{t('plRetry')}</AgText>
              </Press>
            </>
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <ActivityIndicator size="small" color={W} />
              <AgText style={styles.msg}>{t('wxLoading')}</AgText>
            </View>
          )}
        </Sky>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillsWrap} contentContainerStyle={styles.pills} accessibilityLabel={t('wxPlaces')}>
        <Press accessibilityRole="button" accessibilityState={{ selected: finding, expanded: finding }} onPress={() => { setFinding((v) => !v); setQ(''); setHits([]); }}
          style={[styles.pill, styles.pillAct, finding && { backgroundColor: c.rTint, borderStyle: 'solid' }]} testID="weather-search">
          <Icon name="search" size={16} color={c.r} />
          <AgText style={styles.pillText} color={c.r}>{t('wxSearch')}</AgText>
        </Press>
        <Press accessibilityRole="button" onPress={() => void myLocation()} disabled={busy === 'me'} style={[styles.pill, styles.pillAct]} testID="weather-my-location">
          {busy === 'me' ? <ActivityIndicator size="small" color={c.r} /> : <Icon name="locate" size={16} color={c.r} />}
          <AgText style={styles.pillText} color={c.r}>{busy === 'me' ? t('wxLoading') : myName}</AgText>
        </Press>
        {data ? towns.map((town, i) => {
          const first = data[i]?.[0];
          const on = sel === i;
          return (
            <Press key={town.name} accessibilityRole="button" accessibilityState={{ selected: on, disabled: !first }} disabled={!first} onPress={() => setSel(i)}
              style={[styles.pill, on && { backgroundColor: c.r, borderColor: c.r }, !first && { opacity: 0.6 }]} testID={`weather-place-${i}`}>
              <Icon name={first ? ICON[kindOf(first.code)] : 'cloud'} size={16} color={on ? c.onR : c.r} />
              <AgText style={styles.pillText} color={on ? c.onR : c.inkStrong}>{town.place ? `${town.name} · ${town.place}` : town.name}</AgText>
              {first ? <AgText style={[styles.pillText, { fontFamily: FONT[600] }]} color={on ? c.onR : c.inkStrong}>{first.tempMax}°</AgText> : null}
            </Press>
          );
        }) : null}
      </ScrollView>

      {finding ? (
        <View style={{ gap: 6, marginTop: 8 }} testID="weather-find">
          <View style={styles.q}>
            <Icon name="search" size={18} color={c.r} />
            <TextInput value={q} onChangeText={setQ} autoFocus autoCorrect={false} placeholder={t('wxSearchPh')} placeholderTextColor={c.inkMuted}
              accessibilityLabel={t('wxSearch')} style={styles.qInput} testID="weather-search-input" />
            {searching ? <ActivityIndicator size="small" color={c.r} /> : null}
          </View>
          <View>
            {townHits.map((x) => (
              <Press key={`t-${x.name}`} accessibilityRole="button" onPress={() => void addPlace(x, x.name)} disabled={!!busy} style={styles.opt}>
                <Icon name="pin" size={18} color={c.r} />
                <AgText variant="label" style={{ flex: 1, fontSize: 15 }}>{x.name}</AgText>
                {busy === x.name ? <ActivityIndicator size="small" color={c.r} /> : <Icon name="arrowne" size={18} color={c.inkFaint} />}
              </Press>
            ))}
            {hits.filter((h) => !townHits.some((x) => x.name.toLowerCase() === h.name.toLowerCase())).map((h, i) => {
              const key = `${h.name}|${i}`;
              return (
                <Press key={key} accessibilityRole="button" onPress={() => void addPlace(h, key)} disabled={!!busy} style={styles.opt} testID={`weather-hit-${i}`}>
                  <Icon name="pin" size={18} color={c.r} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <AgText variant="label" style={{ fontSize: 15 }}>{h.name}</AgText>
                    {h.sub ? <AgText variant="small" numberOfLines={1}>{h.sub}</AgText> : null}
                  </View>
                  {busy === key ? <ActivityIndicator size="small" color={c.r} /> : <Icon name="arrowne" size={18} color={c.inkFaint} />}
                </Press>
              );
            })}
            {!searching && townHits.length === 0 && hits.length === 0 && needle.length >= MIN_QUERY_LEN ? (
              <AgText variant="small">{t('wxSearchNone')}</AgText>
            ) : null}
          </View>
        </View>
      ) : null}
      {oneFailed || locFailed ? <AgText variant="small" style={{ marginTop: 8 }}>{locFailed ? t('wxNoLoc') : t('wxFailed')}</AgText> : null}
      <AgText style={styles.src}>
        {t('wxSource')}
        {here && seesPeak(here.lat, here.lng) ? ` · ${t('wxPeakNote')}` : ''}
      </AgText>
    </View>
  );
}

const makeStyles = ({ c }: Ag) => {
  const white = (size: number, line: number, weight: 400 | 500 | 600 = 500) => ({ fontFamily: FONT[weight], fontSize: size, lineHeight: line, color: '#FFFFFF' });
  return StyleSheet.create({
    wx: { overflow: 'hidden', gap: 10, paddingTop: 18, paddingHorizontal: 18, paddingBottom: 14, borderRadius: 24 },
    glow: { position: 'absolute', right: -60, top: -60, width: 220, height: 220 },
    top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
    eye: { flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 0 },
    eyeText: { ...white(12, 16, 600), letterSpacing: 0.8, textTransform: 'uppercase', opacity: 0.9 },
    now: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
    temp: { ...white(64, 68), letterSpacing: -0.6 },
    cond: { ...white(18, 24, 600), marginTop: 4, marginBottom: 2 },
    hl: { flexDirection: 'row', alignItems: 'center', opacity: 0.9 },
    hlText: white(13, 18, 400),
    facts: { gap: 4, marginTop: 4, marginBottom: 12, minWidth: '100%' },
    fact: { flex: 1, minWidth: 64, gap: 2 },
    factHead: { flexDirection: 'row', alignItems: 'center', gap: 4, opacity: 0.75 },
    factLabel: white(11, 14),
    factValue: white(14, 18, 600),
    peak: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
    peakText: { ...white(13, 18), flexShrink: 1 },
    strip: { flexDirection: 'row', gap: 4, paddingVertical: 10, paddingHorizontal: 6, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.14)' },
    col: { flex: 1, minWidth: 0, alignItems: 'center', gap: 4, paddingVertical: 4, borderRadius: 12 },
    colLabel: white(12, 16),
    colMax: white(15, 18),
    cross: { position: 'absolute', left: -1, right: -1, top: 6, height: 1.5, backgroundColor: '#FFFFFF', transform: [{ rotate: '-35deg' }] },
    msg: { ...white(15, 22), marginVertical: 8 },
    retry: { alignSelf: 'flex-start', height: 44, paddingHorizontal: 18, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)', justifyContent: 'center' },
    pillsWrap: { marginTop: 26, marginHorizontal: -16 },
    pills: { gap: 8, paddingHorizontal: 16, paddingVertical: 2 },
    pill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.surface },
    pillAct: { borderStyle: 'dashed', borderColor: c.r },
    pillText: { fontFamily: FONT[500], fontSize: 13, lineHeight: 18 },
    q: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: c.outline, backgroundColor: c.surface },
    qInput: { flex: 1, minWidth: 0, height: '100%', color: c.inkStrong, fontFamily: FONT[400], fontSize: 15 },
    opt: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingVertical: 6, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: c.warmline },
    src: { marginTop: 22, marginBottom: 4, fontFamily: FONT[400], fontSize: 11, lineHeight: 20, letterSpacing: 0.25, color: c.inkMuted },
  });
};
