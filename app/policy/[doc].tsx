import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { AgText, Box, Button, useAg, useAgStyles, useAgTheme, type Ag } from '@/ag';
import { Screen, ScreenHeader } from '@/components';
import { useI18n } from '@/i18n';
import { isInAppPolicy, legalUrl, WEB_BASE } from '@/lib/legal';
import { appPathForWebUrl } from '@/lib/notificationLink';
import { useStore } from '@/state/store';


/**
 * The website's chrome (header, crumbs, footer, tab bar) hidden, the app's colour and mode set
 * before the page's scripts read them (website lib/theme.ts keys), and no splash.
 */
const pageScript = (theme: string, dark: boolean) => `
try {
  localStorage.setItem('aangan-theme', ${JSON.stringify(theme)});
  ${dark ? "localStorage.setItem('aangan-mode', 'dark');" : "localStorage.removeItem('aangan-mode');"}
  sessionStorage.setItem('aangan-splash-seen', '1');
} catch (e) {}
(function () {
  var css = '.ag-header,.ag-foot,.ag-tabbar,.ag-crumbs,#app-splash,[data-testid="skip-to-content"]{display:none!important}main{padding-bottom:24px!important}';
  var add = function () {
    if (document.getElementById('aangan-app-css')) return;
    var s = document.createElement('style'); s.id = 'aangan-app-css'; s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  };
  add(); document.addEventListener('DOMContentLoaded', add);
})();
true;`;

/**
 * Terms, Privacy Policy, Refund Policy and Deleting your account, inside the app. The text is the
 * website's own page (pages/Terms.tsx and the rest, drawn from the website's locale files, which
 * are bundled into the website and not served to the app), so there is one copy of each policy:
 * the binding one on aanganerp.in. A link on the page to another of the app's screens opens that
 * screen; any other link opens in the browser.
 */
export default function PolicyScreen() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const router = useRouter();
  const { theme, mode } = useAgTheme();
  const { state } = useStore();
  const { doc: raw } = useLocalSearchParams<{ doc?: string | string[] }>();
  const doc = Array.isArray(raw) ? raw[0] : raw;
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const script = useMemo(() => pageScript(theme, mode === 'dark'), [theme, mode]);

  if (!isInAppPolicy(doc)) return <Redirect href={'/legal' as never} />;
  const url = legalUrl(doc);
  // The page itself (and a redirect to it, a trailing slash or a #section) stays in the view.
  const samePage = (u: string) => u.replace(/[?#].*$/, '').replace(/\/+$/, '') === url;
  const ctx = { bookings: state.bookings, isHost: !!state.provider, businessSide: state.mode === 'provider' };

  return (
    <Screen>
      <ScreenHeader />
      {failed ? (
        <View style={styles.pad}>
          <Box style={{ gap: 12 }} testID="policy-error">
            <AgText variant="body">{t('a3PolicyFailed')}</AgText>
            <Button variant="primary" label={t('retry')} onPress={() => { setFailed(false); setLoading(true); setAttempt((n) => n + 1); }} testID="policy-retry" />
            <Button variant="text" label={t('a3OpenInBrowser')} onPress={() => void Linking.openURL(url).catch(() => {})} testID="policy-browser" />
          </Box>
        </View>
      ) : (
        <View style={styles.frame} testID={`policy-${doc}`}>
          <WebView
            key={attempt}
            source={{ uri: url }}
            injectedJavaScriptBeforeContentLoaded={script}
            injectedJavaScript={script}
            onLoadEnd={() => setLoading(false)}
            onError={() => setFailed(true)}
            onHttpError={(e) => { if (e.nativeEvent.statusCode >= 500) setFailed(true); }}
            onShouldStartLoadWithRequest={(req) => {
              if (samePage(req.url)) return true;
              if (!/^https?:/i.test(req.url)) {
                // mailto:, tel: and the like: the phone's own app.
                void Linking.openURL(req.url).catch(() => {});
                return false;
              }
              const own = req.url.startsWith(WEB_BASE) ? appPathForWebUrl(req.url, ctx) : null;
              if (own) router.push(own as never);
              else void Linking.openURL(req.url).catch(() => {});
              return false;
            }}
            javaScriptEnabled
            domStorageEnabled
            setSupportMultipleWindows={false}
            style={{ flex: 1, backgroundColor: c.page }}
          />
          {loading ? (
            <View style={styles.loading} pointerEvents="none">
              <ActivityIndicator color={c.r} />
            </View>
          ) : null}
        </View>
      )}
    </Screen>
  );
}

const makeStyles = ({ c }: Ag) =>
  StyleSheet.create({
    frame: { flex: 1, backgroundColor: c.page },
    pad: { padding: 16 },
    loading: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: c.page },
  });
