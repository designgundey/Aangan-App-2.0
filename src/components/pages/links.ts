import { router } from 'expo-router';

import { openLegal, type LegalDocId } from '@/lib/legal';

/**
 * A website link on the About / FAQ / Policies pages and their footer, opened the app's way: the
 * pages the app has as screens open here; the policy documents (privacy, terms, refunds, data
 * deletion) open the website's page inside the app (app/policy/[doc].tsx).
 */
const APP_ROUTES: Record<string, string> = {
  '/about': '/about',
  '/explore': '/explore',
  '/provider/onboard': '/provider/join',
  '/responsible': '/responsible',
  '/faq': '/faq',
  '/contact': '/contact',
  '/policies': '/legal',
};

const WEB_DOCS: Record<string, LegalDocId> = {
  '/privacy': 'privacy',
  '/terms': 'terms',
  '/refunds': 'refunds',
  '/delete-account': 'delete-account',
};

export function openWebPath(to: string, failureMessage: string): void {
  const doc = WEB_DOCS[to];
  if (doc) {
    void openLegal(doc, failureMessage);
    return;
  }
  router.push((APP_ROUTES[to] ?? to) as never);
}
