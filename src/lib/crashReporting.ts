import Constants from 'expo-constants';

/**
 * Crash reporting through Sentry, the same service the backend uses.
 *
 * Off unless EXPO_PUBLIC_SENTRY_DSN is set at build time, and the SDK is only loaded when it is,
 * so a build without a DSN (local runs, Expo Go) carries no reporting and no extra startup work.
 * Nothing personal is attached: no phone, name or token. Reports carry the error, the screen
 * stack and the app version.
 */
const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN?.trim();

type SentryModule = typeof import('@sentry/react-native');
let sentry: SentryModule | null = null;

export function initCrashReporting(): void {
  if (!DSN || sentry) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    sentry = require('@sentry/react-native') as SentryModule;
    sentry.init({
      dsn: DSN,
      environment: process.env.EXPO_PUBLIC_APP_ENV?.trim() || (__DEV__ ? 'development' : 'production'),
      release: `aangan@${Constants.expoConfig?.version ?? 'unknown'}`,
      sendDefaultPii: false,
      // Errors only. Performance tracing costs battery and quota for little a small team will read.
      tracesSampleRate: 0,
      enabled: !__DEV__,
    });
  } catch {
    // A reporting SDK that cannot start must never be the reason the app cannot.
    sentry = null;
  }
}

/** Reports an error the app caught itself, such as one shown on the crash screen. */
export function reportError(error: unknown): void {
  try {
    sentry?.captureException(error);
  } catch {
    // Same rule as above.
  }
}
