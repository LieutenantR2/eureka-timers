/** Weather types that occur in Eureka. Values are stable numeric ids. */
export const Weather = {
  FAIRSKIES: 2,
  FOG: 4,
  GALES: 6,
  SHOWERS: 8,
  THUNDER: 9,
  THUNDERSTORMS: 10,
  HEATWAVES: 14,
  SNOW: 15,
  BLIZZARDS: 16,
  GLOOM: 17,
  UMBRALWIND: 49,
} as const

export type Weather = (typeof Weather)[keyof typeof Weather]

const weatherNames = new Map<Weather, keyof typeof Weather>(
  Object.entries(Weather).map(([key, value]) => [value, key as keyof typeof Weather]),
)

/** Returns the key of a weather value, e.g. `FAIRSKIES` - handy for logging and debugging. */
export function getWeatherName(value: Weather): keyof typeof Weather {
  return weatherNames.get(value)!
}

/** Display names for each weather. */
export const WEATHER_LABELS: Record<Weather, string> = {
  [Weather.FAIRSKIES]: 'Fair Skies',
  [Weather.FOG]: 'Fog',
  [Weather.GALES]: 'Gales',
  [Weather.SHOWERS]: 'Showers',
  [Weather.THUNDER]: 'Thunder',
  [Weather.THUNDERSTORMS]: 'Thunderstorms',
  [Weather.HEATWAVES]: 'Heat Waves',
  [Weather.SNOW]: 'Snow',
  [Weather.BLIZZARDS]: 'Blizzards',
  [Weather.GLOOM]: 'Gloom',
  [Weather.UMBRALWIND]: 'Umbral Wind',
}
