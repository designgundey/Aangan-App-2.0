/**
 * Repairs the image URLs the backend hands out for files it stored itself.
 *
 * The server builds them as `${MINIO_PUBLIC_URL}/<bucket>/<key>`, and production's
 * MINIO_PUBLIC_URL is a comma-separated list of origins, so a fresh upload comes back as
 * `https://1darjeeling.in,https://aaganerp.in/one-darjeeling/<id>.jpg` — not a loadable address.
 * The image never renders, which looks like a photo that "uploads forever" and never appears.
 *
 * The first origin is the one that serves the bucket, so keep it and drop the rest. Anything
 * that is not that shape passes through untouched, so this is safe to run over every image URL.
 */
export function fixMediaUrl<T extends string | null | undefined>(url: T): T {
  if (typeof url !== 'string' || !url.includes(',')) return url;
  const match = /^(https?:\/\/[^,/\s]+),https?:\/\/[^/\s]+(\/.*)$/i.exec(url);
  return (match ? `${match[1]}${match[2]}` : url) as T;
}
