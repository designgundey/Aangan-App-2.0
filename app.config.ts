const fs = require('fs');
const path = require('path');
const app = require('./app.json');

/**
 * Android push needs Firebase: without google-services.json in the build, Expo cannot issue a push
 * token on Android and phones get no alerts (in-app notifications still work). The file comes from
 * the Firebase console for io.aangan.app. Put it at the repo root, or point GOOGLE_SERVICES_JSON at
 * it (EAS: a file secret). It is gitignored; it identifies the Firebase project, so it stays out of
 * the history rather than being treated as public.
 */
function googleServicesFile() {
  const fromEnv = process.env.GOOGLE_SERVICES_JSON?.trim();
  if (fromEnv) return fromEnv;
  const local = path.join(process.cwd(), 'google-services.json');
  return fs.existsSync(local) ? './google-services.json' : undefined;
}

/**
 * Expo needs the EAS project id in the compiled native app before it can issue an Expo push token.
 * It is deliberately injected at build time instead of committed: each EAS project has its own id,
 * while the repository can still be built for local development without one.
 */
export default () => {
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID?.trim() ?? app.expo.extra?.eas?.projectId;

  const googleServices = googleServicesFile();

  return {
    ...app.expo,
    android: {
      ...app.expo.android,
      ...(googleServices ? { googleServicesFile: googleServices } : {}),
    },
    extra: {
      ...app.expo.extra,
      // Keep the linked project written by `eas init` visible even when a local .env is absent.
      // An environment value is useful for a fork or a separately owned build project.
      eas: {
        ...app.expo.extra?.eas,
        ...(projectId ? { projectId } : {}),
      },
    },
  };
};
