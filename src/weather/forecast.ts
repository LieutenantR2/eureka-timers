/**
 * Weather forecasting.
 *
 * Weather is deterministic: every 8 Eorzean hours a score from 0-99 is derived from the time, and
 * each zone maps that score to a weather through its weather rate table.
 *
 * All timestamps are Unix time in **seconds** (not milliseconds).
 */
import {
  type EorzeaTime,
  getEztHoursInSeconds,
  getEztTimeFromSeconds,
  nowInSeconds,
} from './eorzeaTime.ts'
import type { Location } from './Location.ts'
import type { Weather } from './Weather.ts'
import { LOCATION_WEATHER_RATES, type WeatherRate } from './weatherRates.ts'

/** Real seconds in one weather period: 8 Eorzean hours (23 min 20 s). */
export const WEATHER_PERIOD_IN_SECONDS = getEztHoursInSeconds(8)

/** A stretch of time with a single weather in one zone. */
export interface WeatherPeriod {
  /** Unix seconds when this weather starts. */
  start: number
  /** Unix seconds when this weather ends (the start of the next period). */
  end: number
  /** Eorzean time at `start`: always 00:00, 08:00 or 16:00. */
  eorzeaTime: EorzeaTime
  /** `null` only if the zone's rates add up to less than 100 and the score fell in the gap. */
  weather: Weather | null
}

export interface NextWeathersOptions {
  /** Unix seconds to forecast from. Defaults to now. */
  startTime?: number
  /** Periods to skip, counted from the one in progress at `startTime`. Defaults to 0. */
  skip?: number
  /** Periods to consider, including any dropped for starting before `startTime`. Defaults to 10. */
  count?: number
}

/** Ordered weather chances for a zone, or an empty list if the zone has none. */
export function getLocationWeatherRates(location: Location): readonly WeatherRate[] {
  return LOCATION_WEATHER_RATES[location] ?? []
}

/**
 * The weather score (0-99) for the period containing `timestamp` (defaults to now). It is the
 * same in every zone; each zone's rate table turns it into a weather.
 */
export function getWeatherScore(timestamp: number = nowInSeconds()): number {
  const periodIndex = Math.floor(timestamp / WEATHER_PERIOD_IN_SECONDS)
  const eorzeanDay = Math.floor(periodIndex / 3)
  // Which third of the day it is, as 0, 8 or 16, offset by one period.
  const hourOffset = ((periodIndex + 1) % 3) * 8
  const seed = 100 * eorzeanDay + hourOffset

  // Hash the seed with 32-bit integer math; `>>> 0` makes the result unsigned.
  const step1 = (seed << 11) ^ seed
  const step2 = ((step1 >>> 8) ^ step1) >>> 0
  return step2 % 100
}

/**
 * The weather in `location` at `timestamp` (defaults to now): the first rate entry whose running
 * total exceeds the weather score.
 */
export function getLocationWeather(location: Location, timestamp: number = nowInSeconds()): Weather | null {
  const score = getWeatherScore(timestamp)
  let cumulativeRate = 0
  for (const [weather, rate] of getLocationWeatherRates(location)) {
    cumulativeRate += rate
    if (cumulativeRate > score) {
      return weather
    }
  }
  return null
}

/** Unix seconds when the weather period containing `timestamp` (defaults to now) started. */
export function getWeatherPeriodStart(timestamp: number = nowInSeconds()): number {
  const now = Math.floor(timestamp)
  return now - (now % WEATHER_PERIOD_IN_SECONDS)
}

/** Builds the weather period for `location` that starts at `periodStart`. */
function getWeatherPeriod(location: Location, periodStart: number): WeatherPeriod {
  return {
    start: periodStart,
    end: periodStart + WEATHER_PERIOD_IN_SECONDS,
    eorzeaTime: getEztTimeFromSeconds(periodStart),
    weather: getLocationWeather(location, periodStart),
  }
}

/** The weather period in progress in `location` at `timestamp` (defaults to now). */
export function getCurrentWeather(location: Location, timestamp: number = nowInSeconds()): WeatherPeriod {
  return getWeatherPeriod(location, getWeatherPeriodStart(timestamp))
}

/**
 * The first weather period in `location` starting at or after `timestamp` (defaults to now),
 * i.e. the next weather change.
 */
export function getNextWeather(location: Location, timestamp: number = nowInSeconds()): WeatherPeriod {
  const currentStart = getWeatherPeriodStart(timestamp)
  const nextStart = currentStart < timestamp ? currentStart + WEATHER_PERIOD_IN_SECONDS : currentStart
  return getWeatherPeriod(location, nextStart)
}

/**
 * Upcoming weather periods in `location`, in order.
 *
 * Considers the `count` periods after skipping `skip` from the one in progress at `startTime`, and
 * drops any that started before `startTime`. So with `skip = 0` the period in progress is dropped
 * (unless `startTime` is exactly on a weather change) and you get `count - 1` results.
 */
export function getNextWeathers(
  location: Location,
  { startTime = nowInSeconds(), skip = 0, count = 10 }: NextWeathersOptions = {},
): WeatherPeriod[] {
  const currentStart = getWeatherPeriodStart(startTime)

  const result: WeatherPeriod[] = []
  for (let i = skip; i < skip + count; i++) {
    const periodStart = currentStart + i * WEATHER_PERIOD_IN_SECONDS
    if (periodStart < startTime) {
      continue
    }
    result.push(getWeatherPeriod(location, periodStart))
  }
  return result
}
