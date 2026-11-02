import type { StringKey } from '@/i18n/strings';

/**
 * What each kind of business sees as an example and as field labels, so a driver is not shown a
 * homestay's name and address.
 */
export type RoleCopy = {
  name: StringKey;
  location: StringKey;
  description: StringKey;
  descriptionLabel: StringKey;
  priceLabel: StringKey;
  photoLabel: StringKey;
};

const ROLE_COPY: Record<string, RoleCopy> = {
  homestay: {
    name: 'setupNameHomestay',
    location: 'setupLocationHomestay',
    description: 'setupDescHomestay',
    descriptionLabel: 'fieldDescription',
    priceLabel: 'fieldStartingPriceHomestay',
    photoLabel: 'fieldPhotos',
  },
  driver: {
    name: 'setupNameDriver',
    location: 'setupLocationDriver',
    description: 'setupDescDriver',
    descriptionLabel: 'fieldDescriptionDriver',
    priceLabel: 'fieldStartingPrice',
    photoLabel: 'fieldPhotosDriver',
  },
  guide: {
    name: 'setupNameGuide',
    location: 'setupLocationGuide',
    description: 'setupDescGuide',
    descriptionLabel: 'fieldDescriptionGuide',
    priceLabel: 'fieldStartingPrice',
    photoLabel: 'fieldPhotosGuide',
  },
  cafe: {
    name: 'setupNameCafe',
    location: 'setupLocationCafe',
    description: 'setupDescCafe',
    descriptionLabel: 'fieldDescription',
    priceLabel: 'fieldStartingPrice',
    photoLabel: 'fieldPhotos',
  },
  shop: {
    name: 'setupNameShop',
    location: 'setupLocationShop',
    description: 'setupDescShop',
    descriptionLabel: 'fieldDescription',
    priceLabel: 'fieldStartingPrice',
    photoLabel: 'fieldPhotos',
  },
};

export function roleCopy(role: string | undefined | null): RoleCopy {
  return ROLE_COPY[role ?? ''] ?? ROLE_COPY.homestay;
}
