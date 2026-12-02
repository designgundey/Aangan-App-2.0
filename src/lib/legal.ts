import { Alert, Linking } from 'react-native';

/**
 * The policy documents.
 *
 * These are published on the website and rendered there from one set of locale files. Mirroring
 * their text into the app would fork them: a policy that says something different on the phone
 * than on the site is worse than no policy in the app at all, and these are documents that get
 * revised. So the app links to the canonical copy.
 *
 * That also satisfies what the stores require. Google Play needs a reachable privacy policy for
 * any app that handles personal data — this one handles a phone number, a name and KYC
 * documents — and Apple needs the same link in App Store Connect plus a way to reach it from
 * inside the app. Both are answered by `PRIVACY_URL`.
 */

/** Overridable so a staging build points at a staging site rather than the live policies. */
export const WEB_BASE = (process.env.EXPO_PUBLIC_WEB_URL?.trim() || 'https://aanganerp.in').replace(
  /\/+$/,
  ''
);

export type LegalDocId =
  | 'policies'
  | 'terms'
  | 'privacy'
  | 'refunds'
  | 'responsible'
  | 'about'
  | 'contact'
  /** Google Play's open-web page on deleting an account (the in-app button is in Account). */
  | 'delete-account';

/**
 * The documents the app now draws itself (app/about.tsx, app/responsible.tsx, app/contact.tsx), as
 * app routes. The website stays canonical for the rest: privacy, terms, refunds and data deletion.
 */
export const IN_APP_DOCS: Partial<Record<LegalDocId, string>> = {
  responsible: '/responsible',
  about: '/about',
  contact: '/contact',
};

/** Route paths as they exist in `frontend/src/App.tsx`. */
const PATHS: Record<LegalDocId, string> = {
  /** The index page that lists every document below. */
  policies: '/policies',
  terms: '/terms',
  privacy: '/privacy',
  refunds: '/refunds',
  responsible: '/responsible',
  about: '/about',
  contact: '/contact',
  'delete-account': '/delete-account',
};

export function legalUrl(doc: LegalDocId): string {
  return `${WEB_BASE}${PATHS[doc]}`;
}

/** A URL as people read it: `aanganerp.in/policies`, without the scheme. */
export function legalDisplayUrl(doc: LegalDocId): string {
  return legalUrl(doc).replace(/^https?:\/\//, '');
}

/** The one the stores ask for by name. */
export const PRIVACY_URL = legalUrl('privacy');

export async function openLegal(doc: LegalDocId, failureMessage: string): Promise<void> {
  const inApp = IN_APP_DOCS[doc];
  if (inApp) {
    // Required here rather than at the top: this module is imported by screens and tests that
    // never navigate, and only these three documents need the router.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { router } = require('expo-router') as typeof import('expo-router');
    router.push(inApp as never);
    return;
  }
  try {
    await Linking.openURL(legalUrl(doc));
  } catch {
    // Showing the address means someone without a working browser handler can still get there.
    Alert.alert(failureMessage, legalUrl(doc));
  }
}
