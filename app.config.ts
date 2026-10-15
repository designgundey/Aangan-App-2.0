const app = require('./app.json');

/**
 * Expo needs the EAS project id in the compiled native app before it can issue an Expo push token.
 * It is deliberately injected at build time instead of committed: each EAS project has its own id,
 * while the repository can still be built for local development without one.
 */
export default () => {
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID?.trim() ?? app.expo.extra?.eas?.projectId;

  return {
    ...app.expo,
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
