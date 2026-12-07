import { Alert, Linking } from 'react-native';

/**
 * The policy documents.
 *
 * These are published on the website and rendered there from one set of locale files. Mirroring
 * their text into the app would fork them: a policy that says something different on the phone
 * than on the site is worse than no policy in the app at all, and these are documents that get
 * revised. So the app shows the canonical copy: the website's own page, inside the app
 * (app/policy/[doc].tsx). The website's locale files are bundled into the website, not served,
 * so there is no text for the app to draw natively without copying it.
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
 * The policies shown inside the app as the website's own page (app/policy/[doc].tsx), so there is
 * one copy of each: the binding one on the website.
 */
export const IN_APP_POLICIES = ['terms', 'privacy', 'refunds', 'delete-account'] as const;
export type InAppPolicy = (typeof IN_APP_POLICIES)[number];
export const isInAppPolicy = (v: unknown): v is InAppPolicy =>
  typeof v === 'string' && (IN_APP_POLICIES as readonly string[]).includes(v);

/**
 * Every document as an app route: About, Responsible tourism and Contact are drawn by the app
 * (app/about.tsx, app/responsible.tsx, app/contact.tsx); the policies open the website's page
 * inside the app (app/policy/[doc].tsx); the index is app/legal.tsx.
 */
export const IN_APP_DOCS: Record<LegalDocId, string> = {
  policies: '/legal',
  responsible: '/responsible',
  about: '/about',
  contact: '/contact',
  terms: '/policy/terms',
  privacy: '/policy/privacy',
  refunds: '/policy/refunds',
  'delete-account': '/policy/delete-account',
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

/**
 * Opens a document inside the app. `failureMessage` is kept for callers; the in-app screens show
 * their own error (with Open in browser) when the page cannot load.
 */
export async function openLegal(doc: LegalDocId, failureMessage?: string): Promise<void> {
  try {
    // Required here rather than at the top: this module is imported by screens and tests that
    // never navigate.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { router } = require('expo-router') as typeof import('expo-router');
    router.push(IN_APP_DOCS[doc] as never);
  } catch {
    // Showing the address means someone can still get there.
    if (failureMessage) Alert.alert(failureMessage, legalUrl(doc));
    else void Linking.openURL(legalUrl(doc)).catch(() => {});
  }
}
