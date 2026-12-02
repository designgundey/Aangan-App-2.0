/**
 * The public host page's rules, the same as the website's frontend/src/pages/HostPage.tsx and
 * components/provider/HostMiniSite.tsx: where Direction goes, which listing Ask to book opens,
 * the price unit and the type of each service, and how dates read.
 */
import type { StringKey } from '@/i18n';

type Place = { type: string; name: string; location?: string; latitude?: number | null; longitude?: number | null };

/**
 * Direction only for a homestay (people travel to it; a driver or guide comes to them), and only
 * for travellers: the host does not need directions to their own place. The map pin when there is
 * one, else a search for the name and place, else none.
 */
export function directionUrl(page: Place, ownerView: boolean): string | null {
  if (page.type !== 'homestay' || ownerView) return null;
  if (typeof page.latitude === 'number' && typeof page.longitude === 'number' && page.latitude && page.longitude) {
    return `https://www.google.com/maps/dir/?api=1&destination=${page.latitude},${page.longitude}`;
  }
  if (page.location) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${page.name} ${page.location}`)}`;
  return null;
}

/** Ask to book and Save go to the listing the host picked (Customise your page), else the first. */
export function featuredListing<T extends { id: string }>(listings: T[], featured?: string | null): T | undefined {
  return listings.find((l) => l.id === featured) ?? listings[0];
}

/** A service's price unit: a night for a homestay, a day for a driver or guide, none otherwise. */
export function serviceUnitKey(type: string): StringKey | null {
  if (type === 'homestay') return 'hostPerNight';
  if (type === 'driver' || type === 'guide') return 'hostPerDay';
  return null;
}

/** What a service is, as the website's ob.wz.t_<type>; an unknown type reads as itself. */
export const SERVICE_TYPE: Record<string, StringKey> = {
  homestay: 'hpTypeHomestay', driver: 'hpTypeDriver', guide: 'hpTypeGuide', cafe: 'hpTypeCafe', shop: 'hpTypeShop',
};

/** The type's icon, as the dashboard draws it. */
export const SERVICE_ICON = { homestay: 'home', driver: 'car', guide: 'trek', cafe: 'cup', shop: 'bag' } as const;
export const serviceIcon = (type: string) => SERVICE_ICON[type as keyof typeof SERVICE_ICON] ?? 'home';

/** The page's type in the plural, as the website's categories.<type>. */
export const PAGE_TYPE: Record<string, StringKey> = {
  homestay: 'categoryHomestays', driver: 'categoryDriver', guide: 'categoryGuide', cafe: 'categoryCafe', shop: 'categoryShop',
};

/** "2 Dec 2026", as the website's reviews (en-IN, short month). */
export function reviewDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** "2 December 2026", as the website's joining date (en-IN, long month). */
export function joinedDate(iso?: string | null): string | null {
  return iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : null;
}

/** The services heading's count: "1 service", "3 services". */
export const servicesKey = (count: number): StringKey => (count === 1 ? 'hpServicesOne' : 'hpServicesOther');

/**
 * Where a service opens: its editor in the host's own view, else the listing (a homestay on the
 * search-aware stay screen).
 */
export function servicePath(l: { id: string; type: string }, ownerView: boolean): string {
  if (ownerView) return `/provider/listing-editor?id=${l.id}`;
  return l.type === 'homestay' ? `/stay/${l.id}` : `/listing/${l.id}`;
}

/** The photos to browse: the cover, then up to 12 of the gallery, each once. */
export function viewerPhotos(cover: string | undefined, gallery: string[]): string[] {
  return [cover, ...gallery.slice(0, 12)].filter((u, i, all): u is string => !!u && all.indexOf(u) === i);
}

/** A colour "#RRGGBB" at an alpha (0..1), for the website's rgb(var(--r-rgb)/.35) borders. */
export function withAlpha(hex: string, alpha: number): string {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  return hex + Math.round(alpha * 255).toString(16).padStart(2, '0').toUpperCase();
}
