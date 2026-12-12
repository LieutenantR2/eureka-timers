/** Zones with a weather forecast. Values are stable numeric ids. */
export const Location = {
  EUREKA_ANEMOS: 1,
  EUREKA_PAGOS: 2,
  EUREKA_PYROS: 3,
  EUREKA_HYDATOS: 4,
} as const

export type Location = (typeof Location)[keyof typeof Location]

const locationNames = new Map<Location, keyof typeof Location>(
  Object.entries(Location).map(([key, value]) => [value, key as keyof typeof Location]),
)

/** Returns the key of a location value, e.g. `EUREKA_ANEMOS` - handy for logging and debugging. */
export function getLocationName(value: Location): keyof typeof Location {
  return locationNames.get(value)!
}

/** Display names for each zone. */
export const LOCATION_LABELS: Record<Location, string> = {
  [Location.EUREKA_ANEMOS]: 'Eureka Anemos',
  [Location.EUREKA_PAGOS]: 'Eureka Pagos',
  [Location.EUREKA_PYROS]: 'Eureka Pyros',
  [Location.EUREKA_HYDATOS]: 'Eureka Hydatos',
}

/** Short zone names without the shared "Eureka", for places where it goes without saying. */
export const LOCATION_SHORT_LABELS: Record<Location, string> = {
  [Location.EUREKA_ANEMOS]: 'Anemos',
  [Location.EUREKA_PAGOS]: 'Pagos',
  [Location.EUREKA_PYROS]: 'Pyros',
  [Location.EUREKA_HYDATOS]: 'Hydatos',
}
