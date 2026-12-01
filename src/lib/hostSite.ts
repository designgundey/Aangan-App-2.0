/**
 * How a host lays out their public page (Customise your page, app/provider/website.tsx), stored
 * as `profile.site` through PATCH /providers/me. Kept in step with the server's
 * backend/src/lib/hostProfile.ts (SITE_SECTIONS, siteOf, siteRule) and the website's
 * frontend/src/components/provider/HostMiniSite.tsx.
 *
 * Reviews can be moved but never hidden: travellers must always be able to read them.
 */

export const SITE_SECTIONS = ['offers', 'services', 'about', 'photos', 'reviews'] as const;
export type SiteSection = (typeof SITE_SECTIONS)[number];
export const HIDEABLE_SECTIONS: readonly SiteSection[] = ['offers', 'services', 'about', 'photos'];

/** The server's MAX_TAGLINE / MAX_NOTICE. */
export const MAX_TAGLINE = 100;
export const MAX_NOTICE = 200;

/** What the public page carries (GET /providers/page/:type/:slug → page.site). */
export type SiteLayout = {
  tagline?: string;
  notice?: string;
  order?: SiteSection[];
  hidden?: SiteSection[];
  /** The listing Ask to book opens; absent means the first. */
  featured?: string;
};

/** The editor's form: every section once, in order, with empty text for none. */
export type SiteForm = { tagline: string; notice: string; order: SiteSection[]; hidden: SiteSection[]; featured: string };

const isSection = (x: unknown): x is SiteSection => (SITE_SECTIONS as readonly unknown[]).includes(x);

/** Every known section once, in the stored order, any missing added in the default order. */
export function siteOrder(order: unknown): SiteSection[] {
  const out = [...new Set((Array.isArray(order) ? order : []).filter(isSection))];
  for (const k of SITE_SECTIONS) if (!out.includes(k)) out.push(k);
  return out;
}

/** The sections the page shows, in the host's order, without the hidden ones (reviews always). */
export function shownSections(site?: SiteLayout | null): SiteSection[] {
  const hidden = Array.isArray(site?.hidden) ? site!.hidden : [];
  return siteOrder(site?.order).filter((k) => !hidden.includes(k) || !HIDEABLE_SECTIONS.includes(k));
}

/** The editor's starting form from what is saved (provider.extras.site). */
export function siteForm(stored: unknown): SiteForm {
  const s = stored && typeof stored === 'object' && !Array.isArray(stored) ? (stored as Record<string, unknown>) : {};
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  return {
    tagline: str(s.tagline),
    notice: str(s.notice),
    order: siteOrder(s.order),
    hidden: [...new Set((Array.isArray(s.hidden) ? s.hidden : []).filter(isSection))].filter((k) => HIDEABLE_SECTIONS.includes(k)),
    featured: str(s.featured),
  };
}

/** What Save sends as `profile.site`: trimmed words, and a featured listing only when one is picked. */
export function sitePatch(form: SiteForm): Record<string, unknown> {
  return {
    tagline: form.tagline.trim(),
    notice: form.notice.trim(),
    order: form.order,
    hidden: form.hidden,
    ...(form.featured ? { featured: form.featured } : {}),
  };
}

/** Swaps a section with its neighbour; at either end the order is returned unchanged. */
export function moveSection(order: SiteSection[], k: SiteSection, by: -1 | 1): SiteSection[] {
  const i = order.indexOf(k);
  const j = i + by;
  if (i < 0 || j < 0 || j >= order.length) return order;
  const out = [...order];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}
