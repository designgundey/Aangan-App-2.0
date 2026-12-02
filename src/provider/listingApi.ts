import { api } from '@/api/client';
import type { ProviderDTO } from '@/api/types';

/**
 * Saves one listing's own fields (its offers, photos and its kind's details) through
 * PATCH /api/providers/me with `listing_id`: the server checks them by that listing's kind and puts
 * them on that listing only (backend routes/providers.ts, lib/hostProfile.ts listingFieldsOf).
 * Kept here rather than in src/api/endpoints.ts, whose saveBusinessProfile has no `listing_id`.
 */
export async function saveListingProfile(listingId: string, profile: Record<string, unknown>): Promise<ProviderDTO> {
  const res = await api.patch<{ provider: ProviderDTO }>('/api/providers/me', { listing_id: listingId, profile }, { auth: true });
  return res.provider;
}

/** An item of the server's `profile_missing`, with the listing it is missing on (newer servers). */
export type MissingItem = { key: string; label: string; min?: number; have?: number; listing_id?: string; listing_title?: string };
