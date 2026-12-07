import type { StringKey } from '@/i18n';

/**
 * Display label for an option value (a driver's route), as the website's lib/optionLabel.ts.
 *
 * The stored value is data and stays canonical English; only the display is translated, through
 * the website's `options.<slug>` entries copied into strings.ts. Anything a host typed themselves
 * has no entry and shows exactly as written.
 */
export const optionSlug = (value: string): string =>
  value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

const OPTION_KEYS: Record<string, StringKey> = {
  full_day_darjeeling_sightseeing: 'b3OptFullDay',
  darjeeling_gangtok_sikkim: 'b3OptGangtok',
  darjeeling_kalimpong: 'b3OptKalimpong',
  bagdogra_airport_darjeeling: 'b3OptBagdogra',
  njp_station_darjeeling: 'b3OptNjp',
  multi_day_sikkim_hills_tours: 'b3OptMultiDay',
  airport_pickup: 'b3OptAirportPickup',
  local_sightseeing: 'b3OptLocalSightseeing',
  guided_sightseeing: 'b3OptGuidedSightseeing',
  airport_long_distance_transfers: 'b3OptAirportTransfers',
};

/** The key for a value's translation, or null when it is the host's own text. */
export function optionKey(value: string): StringKey | null {
  return value ? OPTION_KEYS[optionSlug(value)] ?? null : null;
}

export function optionLabel(t: (key: StringKey) => string, value: string): string {
  const key = optionKey(value);
  return key ? t(key) : value;
}
