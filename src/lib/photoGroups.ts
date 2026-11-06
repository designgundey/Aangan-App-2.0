import { fixMediaUrl } from './mediaUrl';

/** What a homestay photo shows, as the host labels it (server lib/hostProfile.ts PHOTO_KINDS). */
export const PHOTO_KINDS = ['front', 'outside', 'room', 'other'] as const;
export type PhotoKind = (typeof PHOTO_KINDS)[number];

/**
 * The host's labels from `extras.photo_kinds`, keyed by photo URL. Anything that is not a known
 * label is dropped, and the keys go through the same URL fix as the photos so they still match.
 */
export function photoKindsFrom(raw: unknown, fixUrls = true): Record<string, PhotoKind> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, PhotoKind> = {};
  for (const [url, kind] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof kind === 'string' && (PHOTO_KINDS as readonly string[]).includes(kind)) {
      out[fixUrls ? fixMediaUrl(url) : url] = kind as PhotoKind;
    }
  }
  return out;
}

/**
 * A homestay's photos grouped by what they show, the same as the website's lib/photoGroups.ts:
 * groups in the order front, outside, rooms, other; unlabelled photos go under "other"; empty
 * groups are left out; inside a group the gallery order is kept.
 */
export function groupPhotos(images: string[], kinds?: Record<string, string> | null) {
  const groups = new Map<PhotoKind, string[]>(PHOTO_KINDS.map((k) => [k, []]));
  for (const url of images) {
    const kind = kinds?.[url] as PhotoKind | undefined;
    (groups.get(kind && groups.has(kind) ? kind : 'other') as string[]).push(url);
  }
  return [...groups].filter(([, urls]) => urls.length > 0).map(([kind, urls]) => ({ kind, urls }));
}
