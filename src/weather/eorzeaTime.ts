/**
 * Eorzea Time (ET) helpers.
 *
 * Eorzea Time runs 3600/175 (about 20.6) times faster than real time and is anchored to the Unix
 * epoch, so any Unix timestamp maps directly to an Eorzean time of day.
 *
 * All timestamps are Unix time in **seconds** (not milliseconds).
 */

/** Real seconds in one Eorzean hour ("bell"): 2 min 55 s. */
export const EZT_HOUR_IN_SECONDS = 2 * 60 + 55
/** Real seconds in one Eorzean day: 70 min. */
export const EZT_DAY_IN_SECONDS = EZT_HOUR_IN_SECONDS * 24

/** A real-time range as Unix seconds. */
export type TimeRange = readonly [start: number, end: number]

/** An Eorzean time of day. */
export interface EorzeaTime {
  /** 0-23 */
  hour: number
  /** 0-59 */
  minute: number
}

/** Current Unix time in seconds (fractional). */
export function nowInSeconds(): number {
  return Date.now() / 1000
}

/** Converts a duration in Eorzean hours to real seconds. */
export function getEztHoursInSeconds(hours: number): number {
  return hours * EZT_HOUR_IN_SECONDS
}

/**
 * Converts real seconds to an Eorzean time of day. Works with a Unix timestamp or with seconds
 * since an Eorzean midnight; the hour wraps at 24 either way.
 */
export function getEztTimeFromSeconds(seconds: number): EorzeaTime {
  return {
    hour: Math.floor(seconds / EZT_HOUR_IN_SECONDS) % 24,
    minute: Math.floor((seconds % EZT_HOUR_IN_SECONDS) / (EZT_HOUR_IN_SECONDS / 60)),
  }
}

/** The Eorzean time of day right now. */
export function getCurrentEztTime(): EorzeaTime {
  return getEztTimeFromSeconds(Math.floor(nowInSeconds()))
}

/**
 * Real-time start and end of the Eorzean day containing `timestamp` (defaults to now): the
 * timestamps of the preceding and following ET midnights.
 */
export function getEztDayRange(timestamp: number = nowInSeconds()): TimeRange {
  const now = Math.floor(timestamp)
  const dayStart = now - (now % EZT_DAY_IN_SECONDS)
  return [dayStart, dayStart + EZT_DAY_IN_SECONDS]
}

/**
 * Finds the part of a real-time interval (such as one weather period) that falls inside an
 * Eorzean time-of-day window.
 *
 * @param interval Real-time range in Unix seconds. Expected to be at most one Eorzean day long.
 * @param eztWindow ET hours, e.g. `[8, 16]`, or `[18, 6]` for a window that wraps past midnight.
 *   Fractional hours are allowed (`4.5` = 04:30).
 * @returns The overlapping sub-ranges in real time: none if they don't overlap, or two if a
 *   wrapping window overlaps both ends of the interval.
 */
export function intersectEztTime(
  interval: TimeRange,
  eztWindow: readonly [startHour: number, endHour: number],
): TimeRange[] {
  const [windowStartEzt] = eztWindow
  let [, windowEndEzt] = eztWindow

  // A window that wraps past midnight is handled as [0, end) plus [start, 24).
  let subIntervals: TimeRange[] = []
  if (windowEndEzt <= windowStartEzt) {
    subIntervals = intersectEztTime(interval, [0, windowEndEzt])
    windowEndEzt = 24
  }

  const [start, end] = interval
  const startEzt = Math.floor((start % EZT_DAY_IN_SECONDS) / EZT_HOUR_IN_SECONDS)
  let endEzt = Math.floor((end % EZT_DAY_IN_SECONDS) / EZT_HOUR_IN_SECONDS)
  if (endEzt <= startEzt) {
    endEzt += 24
  }

  if (Math.max(windowStartEzt, startEzt) >= Math.min(windowEndEzt, endEzt)) {
    return subIntervals
  }

  // Trim the interval at either end by however many ET hours fall outside the window.
  const startTrimSeconds = Math.floor(Math.max(0, windowStartEzt - startEzt) * EZT_HOUR_IN_SECONDS)
  const endTrimSeconds = Math.floor(Math.max(0, endEzt - windowEndEzt) * EZT_HOUR_IN_SECONDS)

  return [...subIntervals, [start + startTrimSeconds, end - endTrimSeconds]]
}
