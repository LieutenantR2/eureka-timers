import { Location } from './Location.ts'
import { Weather } from './Weather.ts'

/** A weather and its chance (out of 100) of occurring in a zone. */
export type WeatherRate = readonly [weather: Weather, rate: number]

/**
 * Weather chances per zone. Each zone's rates should add up to 100; for any score at or above
 * the total, the forecast has no weather (`null`).
 * Order matters: the forecast picks the first entry whose cumulative rate exceeds the weather score.
 */
export const LOCATION_WEATHER_RATES: Record<Location, readonly WeatherRate[]> = {
  [Location.EUREKA_ANEMOS]: [
    [Weather.FAIRSKIES, 30],
    [Weather.GALES, 30],
    [Weather.SHOWERS, 30],
    [Weather.SNOW, 10],
  ],
  [Location.EUREKA_PAGOS]: [
    [Weather.FAIRSKIES, 10],
    [Weather.FOG, 18],
    [Weather.HEATWAVES, 18],
    [Weather.SNOW, 18],
    [Weather.THUNDER, 18],
    [Weather.BLIZZARDS, 18],
  ],
  [Location.EUREKA_PYROS]: [
    [Weather.FAIRSKIES, 10],
    [Weather.HEATWAVES, 18],
    [Weather.THUNDER, 18],
    [Weather.BLIZZARDS, 18],
    [Weather.UMBRALWIND, 18],
    [Weather.SNOW, 18],
  ],
  [Location.EUREKA_HYDATOS]: [
    [Weather.FAIRSKIES, 12],
    [Weather.SHOWERS, 22],
    [Weather.GLOOM, 22],
    [Weather.THUNDERSTORMS, 22],
    [Weather.SNOW, 22],
  ],
}
