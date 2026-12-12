import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { WebView as WebViewBase, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';

// react-native-webview 14.0.1 (SDK 58's version) declares its props in a way React 19.3's types read as
// "never"; it works at runtime. This typed alias keeps the checks until the library catches up.
const WebView = WebViewBase as unknown as React.ComponentType<WebViewProps & { ref?: React.Ref<WebViewBase> }>;

import { useAg, useAgStyles, type Ag } from '@/ag';
import { LocationCard } from '@/components';
import { useI18n } from '@/i18n';
import { WEB_BASE } from '@/lib/legal';
import { radius } from '@/theme';

import { pinMapHtml, readPinMapMessage, setPinScript } from './pinMapHtml';

/** The map's height, the website's h-56. */
const MAP_HEIGHT = 224;
/** How long the page has to draw before the static map takes its place. */
const READY_TIMEOUT_MS = 12000;

/**
 * The host's exact spot on a map, as the website's onboarding PinMap: drag the pin or tap the map
 * to move it; a GPS fix also shows its accuracy as a faint circle, so a weak fix is obvious. A
 * Leaflet page in a WebView (pinMapHtml.ts). When the page cannot load (offline, the CDN or the
 * tiles blocked), the static map card is shown instead, as before.
 *
 * A pick made another way (search, My location, a Google Maps link) moves the pin and flies the
 * view there; a move made on the map itself only moves the pin.
 */
export function PinMap({
  latitude,
  longitude,
  accuracy,
  label,
  verified,
  onMove,
  testID = 'wz-pin-map',
}: {
  latitude: number;
  longitude: number;
  accuracy?: number;
  /** The place's name, for the fallback card and screen readers. */
  label: string;
  verified?: boolean;
  onMove: (latitude: number, longitude: number) => void;
  testID?: string;
}) {
  const { c } = useAg();
  const { t } = useI18n();
  const styles = useAgStyles(makeStyles);
  const web = useRef<WebViewBase>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  // Where the map itself last put the pin: echoing that back must not move the view.
  const fromMap = useRef<{ lat: number; lng: number } | null>(null);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  // Built once per theme: a new page would reload the map. Later picks go in through agSet.
  const html = useMemo(
    () =>
      pinMapHtml({ lat: latitude, lng: longitude, accuracy, accent: c.r, onAccent: c.onR, background: c.creme2, label }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [c.r, c.onR, c.creme2]
  );

  useEffect(() => {
    if (ready || failed) return undefined;
    const timer = setTimeout(() => setFailed(true), READY_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [ready, failed, html]);

  useEffect(() => {
    if (!ready || failed) return;
    const own = fromMap.current;
    const same = own !== null && Math.abs(own.lat - latitude) < 1e-9 && Math.abs(own.lng - longitude) < 1e-9;
    web.current?.injectJavaScript(setPinScript(latitude, longitude, same ? undefined : accuracy, !same));
  }, [latitude, longitude, accuracy, ready, failed]);

  const onMessage = (e: WebViewMessageEvent) => {
    const m = readPinMapMessage(e.nativeEvent.data);
    if (!m) return;
    if (m.type === 'ready') setReady(true);
    else if (m.type === 'error') setFailed(true);
    else {
      fromMap.current = { lat: m.lat, lng: m.lng };
      onMoveRef.current(m.lat, m.lng);
    }
  };

  if (failed) {
    return <LocationCard latitude={latitude} longitude={longitude} label={label} verified={verified} />;
  }

  return (
    <View style={styles.frame} accessibilityLabel={t('hxMapHint')} testID={testID}>
      <WebView
        ref={web}
        originWhitelist={['*']}
        // The website's address as the page's origin, so the tile servers see where the map is from.
        source={{ html, baseUrl: WEB_BASE }}
        onMessage={onMessage}
        // A tapped link (the OpenStreetMap credit) opens in the browser, never inside the map.
        onShouldStartLoadWithRequest={(req: { url: string }) => {
          if (/^https?:/i.test(req.url) && !req.url.startsWith(WEB_BASE)) {
            void Linking.openURL(req.url).catch(() => {});
            return false;
          }
          return true;
        }}
        onError={() => setFailed(true)}
        onRenderProcessGone={() => setFailed(true)}
        onContentProcessDidTerminate={() => setFailed(true)}
        javaScriptEnabled
        domStorageEnabled
        nestedScrollEnabled
        scrollEnabled={false}
        setSupportMultipleWindows={false}
        overScrollMode="never"
        style={styles.web}
      />
    </View>
  );
}

const makeStyles = ({ c }: Ag) =>
  StyleSheet.create({
    frame: {
      height: MAP_HEIGHT,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: c.hairline,
      overflow: 'hidden',
      backgroundColor: c.creme2,
    },
    web: { flex: 1, backgroundColor: c.creme2 },
  });
