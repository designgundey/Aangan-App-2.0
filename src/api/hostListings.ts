import type { LocationCheck } from '@/lib/setupForm';

import { api } from './client';
import { createListing, deleteListing } from './endpoints';

/*
 * A host's own listings beyond the first: adding another listing to a business that is already
 * live, confirming that listing's own place, and removing one. As the website's add-listing path
 * (frontend/src/components/provider/onboard/wizard/useHostWizard.ts `adding`) and its listing
 * page's Delete (pages/ProviderListingEdit.tsx). Kept apart from endpoints.ts.
 */

/** POST /listings: a new listing under the caller's business (the server finds the business). */
export const addListing = createListing;

/** DELETE /listings/:id. Refused while guests have open or upcoming bookings on it. */
export const removeListing = deleteListing;

/**
 * POST /listings/:id/location/verify with the link and/or the phone's reading: confirms this one
 * listing's place (it never takes another listing's pin).
 */
export async function verifyAddedListingLocation(listingId: string, check: LocationCheck): Promise<void> {
  await api.post(`/api/listings/${encodeURIComponent(listingId)}/location/verify`, check, { auth: true });
}
