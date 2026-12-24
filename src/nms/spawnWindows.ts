/**
 * Spawn windows: when each NM can next spawn, given its respawn timer and spawn conditions.
 *
 * All timestamps are Unix time in **seconds** (not milliseconds).
 */
import {
  EZT_DAY_IN_SECONDS,
  EZT_HOUR_IN_SECONDS,
  getEztTimeFromSeconds,
  getLocationWeather,
  WEATHER_PERIOD_IN_SECONDS,
} from '../weather/index.ts'
import { NotoriousMonster } from './NotoriousMonster.ts'
import { NM_RESPAWN_IN_SECONDS, NOTORIOUS_MONSTERS, type NotoriousMonsterInfo } from './notoriousMonsters.ts'

/** Night in Eureka runs from ET 19:00 to 06:00. */
export const NIGHT_START_EZT_HOUR = 19
export const NIGHT_END_EZT_HOUR = 6

/** How far ahead or back to look for a spawn window before giving up: 30 days. */
const SEARCH_LIMIT_IN_SECONDS = 30 * 24 * 60 * 60

export const ALL_NOTORIOUS_MONSTERS = Object.values(NotoriousMonster) as NotoriousMonster[]

/** A real-time range in Unix seconds. `end` is `Infinity` for an NM that is up indefinitely. */
export interface TimeWindow {
  start: number
  end: number
}

/** Why an NM can't spawn right now. */
export type SpawnBlocker = 'respawn' | 'weather' | 'night'

export interface NmStatus {
  nm: NotoriousMonster
  info: NotoriousMonsterInfo
  /** Whether the NM can spawn right now. */
  isOpen: boolean
  /** The window open now if `isOpen`, otherwise the next one. `null` if none within 30 days. */
  window: TimeWindow | null
  /** When the 2h respawn timer ends, while it's running. */
  respawnAt: number | null
  /** When the NM was last marked as popped, if it has been. */
  poppedAt: number | null
  /** Why the window is closed; `null` while open. */
  blockedBy: SpawnBlocker | null
  /**
   * 0-1, how far through the current phase the NM is; 1 means the phase is over. While closed: how
   * far along the wait for the next window is. While open: how much of the window has passed
   * (always 1 for a window with no end). A wait that began with a pop runs from the pop to the
   * window, through the respawn timer and any wait for the conditions after it.
   */
  progress: number
  /**
   * 0-1, where in `progress` the respawn timer ends, when the wait shown is the timer followed by a
   * wait for the conditions. `null` otherwise.
   */
  respawnMark: number | null
  /** Spawn-condition windows that open and close during the respawn timer, within the wait shown. */
  missedWindows: MissedWindow[]
}

/** A condition window the respawn timer covers, and where it falls along the progress bar. */
export interface MissedWindow {
  /** Unix seconds; the start is no earlier than the pop. */
  start: number
  end: number
  /** 0-1, where along `progress` it starts and ends. */
  from: number
  to: number
}

export function isNight(timestamp: number): boolean {
  const { hour } = getEztTimeFromSeconds(timestamp)
  return hour >= NIGHT_START_EZT_HOUR || hour < NIGHT_END_EZT_HOUR
}

/** Unix seconds of the next nightfall or daybreak after `timestamp`. */
export function getNextDayNightChange(timestamp: number): number {
  return Math.min(
    nextOccurrence(timestamp, EZT_DAY_IN_SECONDS, NIGHT_START_EZT_HOUR * EZT_HOUR_IN_SECONDS),
    nextOccurrence(timestamp, EZT_DAY_IN_SECONDS, NIGHT_END_EZT_HOUR * EZT_HOUR_IN_SECONDS),
  )
}

/** Which spawn condition (weather or night) isn't met at `timestamp`, if any. Ignores respawn. */
export function getConditionBlocker(info: NotoriousMonsterInfo, timestamp: number): SpawnBlocker | null {
  if (info.spawnWeather !== null && getLocationWeather(info.location, timestamp) !== info.spawnWeather) {
    return 'weather'
  }
  if (info.triggerMob.nightOnly && !isNight(timestamp)) {
    return 'night'
  }
  return null
}

/** Whether the NM needs a particular weather or night to spawn. */
export function hasSpawnConditions(info: NotoriousMonsterInfo): boolean {
  return info.spawnWeather !== null || info.triggerMob.nightOnly
}

function areConditionsMet(info: NotoriousMonsterInfo, timestamp: number): boolean {
  return getConditionBlocker(info, timestamp) === null
}

/** The first `offset + k * period` strictly after `t`. */
function nextOccurrence(t: number, period: number, offset: number): number {
  return (Math.floor((t - offset) / period) + 1) * period + offset
}

/** The last `offset + k * period` strictly before `t`. */
function previousOccurrence(t: number, period: number, offset: number): number {
  return (Math.ceil((t - offset) / period) - 1) * period + offset
}

/** Next time after `t` that the weather or day/night can change; conditions are constant until then. */
function nextBoundary(t: number): number {
  return Math.min(nextOccurrence(t, WEATHER_PERIOD_IN_SECONDS, 0), getNextDayNightChange(t))
}

/** Last time before `t` that the weather or day/night could have changed. */
function previousBoundary(t: number): number {
  return Math.max(
    previousOccurrence(t, WEATHER_PERIOD_IN_SECONDS, 0),
    previousOccurrence(t, EZT_DAY_IN_SECONDS, NIGHT_START_EZT_HOUR * EZT_HOUR_IN_SECONDS),
    previousOccurrence(t, EZT_DAY_IN_SECONDS, NIGHT_END_EZT_HOUR * EZT_HOUR_IN_SECONDS),
  )
}

/**
 * The first window at or after `from` in which the NM's spawn conditions are met (respawn timer
 * not considered). Starts at `from` itself if the conditions are already met.
 */
export function findNextConditionWindow(info: NotoriousMonsterInfo, from: number): TimeWindow | null {
  if (!hasSpawnConditions(info)) {
    return { start: from, end: Infinity }
  }
  const limit = from + SEARCH_LIMIT_IN_SECONDS

  let start = from
  while (!areConditionsMet(info, start)) {
    start = nextBoundary(start)
    if (start > limit) {
      return null
    }
  }

  let end = nextBoundary(start)
  while (end <= limit && areConditionsMet(info, end)) {
    end = nextBoundary(end)
  }
  return { start, end }
}

/**
 * When the current run of met (or unmet) conditions began: the start of the current window if the
 * conditions are met at `t`, otherwise the end of the previous one.
 */
function findConditionRunStart(info: NotoriousMonsterInfo, t: number): number {
  const met = areConditionsMet(info, t)
  const limit = t - SEARCH_LIMIT_IN_SECONDS
  let start = t
  for (;;) {
    const previous = previousBoundary(start)
    if (previous < limit || areConditionsMet(info, previous) !== met) {
      return start
    }
    start = previous
  }
}

/** An NM's recent and upcoming condition windows (e.g. Blizzards), around a point in time. */
export interface ConditionTimeline {
  /** Most recent last. */
  past: TimeWindow[]
  /** The window in progress, if the condition is met right now. */
  current: TimeWindow | null
  /** Soonest first. */
  upcoming: TimeWindow[]
}

/**
 * Up to `count` condition windows that ended at or before `before`, oldest first. `before` must
 * be either in an unmet stretch or at the start of a window.
 */
function findPreviousConditionWindows(info: NotoriousMonsterInfo, before: number, count: number): TimeWindow[] {
  const windows: TimeWindow[] = []
  const limit = before - SEARCH_LIMIT_IN_SECONDS
  let windowEnd: number | null = null
  let t = before
  // Walk back one constant-condition stretch at a time; each is [previous, t).
  while (windows.length < count && t > limit) {
    const previous = previousBoundary(t)
    const met = areConditionsMet(info, previous)
    if (met && windowEnd === null) {
      windowEnd = t
    } else if (!met && windowEnd !== null) {
      windows.push({ start: t, end: windowEnd })
      windowEnd = null
    }
    t = previous
  }
  return windows.reverse()
}

/**
 * The `pastCount` most recent condition windows, the current one, and the next `upcomingCount`,
 * ignoring any respawn timer. `null` for an NM with no spawn conditions.
 */
export function getConditionTimeline(
  info: NotoriousMonsterInfo,
  now: number,
  pastCount = 1,
  upcomingCount = 3,
): ConditionTimeline | null {
  if (!hasSpawnConditions(info)) {
    return null
  }

  const current = areConditionsMet(info, now)
    ? { start: findConditionRunStart(info, now), end: findNextConditionWindow(info, now)?.end ?? Infinity }
    : null
  const past = findPreviousConditionWindows(info, current?.start ?? now, pastCount)

  const upcoming: TimeWindow[] = []
  let from = current?.end ?? now
  while (upcoming.length < upcomingCount && from !== Infinity) {
    const next = findNextConditionWindow(info, from)
    if (next === null) {
      break
    }
    upcoming.push(next)
    from = next.end
  }

  return { past, current, upcoming }
}

/**
 * Whether the NM can spawn in `window` if it popped during the window before it:
 * - `clear`: the previous window ended at least 2h earlier, so it's back regardless.
 * - `partial`: depending on when in the previous window it popped, it's back partway through.
 * - `blocked`: even a pop at the very start of the previous window keeps it on respawn until
 *   after this window ends.
 */
export type RespawnRisk = 'clear' | 'partial' | 'blocked'

export interface RespawnRiskInfo {
  risk: RespawnRisk
  /** The earliest the NM can be back: if it popped at the very start of the previous window. */
  earliestBack: number
  /** When the NM is back for certain, even if it popped at the very end of the previous window. */
  certainFrom: number
}

export function getRespawnRisk(window: TimeWindow, previous: TimeWindow): RespawnRiskInfo {
  const certainFrom = previous.end + NM_RESPAWN_IN_SECONDS
  const earliestBack = previous.start + NM_RESPAWN_IN_SECONDS
  const risk = certainFrom <= window.start ? 'clear' : earliestBack >= window.end ? 'blocked' : 'partial'
  return { risk, earliestBack, certainFrom }
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

/**
 * Where an NM stands at `now`: open or closed, its current or next window, and progress.
 *
 * @param poppedAt When the NM was last marked as popped, or `null` if it never was.
 */
export function getNmStatus(nm: NotoriousMonster, now: number, poppedAt: number | null): NmStatus {
  const info = NOTORIOUS_MONSTERS[nm]
  const respawnEnd = poppedAt === null ? null : poppedAt + NM_RESPAWN_IN_SECONDS
  const respawnAt = respawnEnd !== null && respawnEnd > now ? respawnEnd : null
  const conditionWindow = findNextConditionWindow(info, respawnAt ?? now)
  const conditional = hasSpawnConditions(info)

  if (conditionWindow !== null && conditionWindow.start <= now) {
    // Open: the window started when both the respawn timer and the conditions allowed it.
    const start = Math.max(conditional ? findConditionRunStart(info, now) : -Infinity, respawnEnd ?? -Infinity)
    const { end } = conditionWindow
    return {
      nm,
      info,
      isOpen: true,
      window: { start, end },
      respawnAt: null,
      poppedAt,
      blockedBy: null,
      progress: end === Infinity ? 1 : clamp01((now - start) / (end - start)),
      respawnMark: null,
      missedWindows: [],
    }
  }

  // The wait began with the pop if the NM hasn't been able to spawn since: the respawn timer is
  // still running, or the conditions haven't been met since it ended.
  const waitingSincePop =
    poppedAt !== null &&
    respawnEnd !== null &&
    (respawnAt !== null || (findNextConditionWindow(info, respawnEnd)?.start ?? Infinity) > now)
  // Otherwise closed since the later of the pop and the end of the last condition window.
  const conditionsClosedSince = conditional && !areConditionsMet(info, now) ? findConditionRunStart(info, now) : null
  const closedSince = waitingSincePop
    ? poppedAt
    : Math.max(poppedAt ?? -Infinity, conditionsClosedSince ?? -Infinity)
  const fractionOfWait = (t: number) =>
    conditionWindow === null || closedSince === -Infinity
      ? 0
      : clamp01((t - closedSince) / (conditionWindow.start - closedSince))
  const respawnMark =
    waitingSincePop && conditionWindow !== null && respawnEnd < conditionWindow.start ? fractionOfWait(respawnEnd) : null

  // Condition windows from the pop until the respawn timer ends (or the next window it can spawn in).
  const missedWindows: MissedWindow[] = []
  if (waitingSincePop && conditional && conditionWindow !== null) {
    const until = Math.min(respawnEnd, conditionWindow.start)
    let from = poppedAt
    while (from < until) {
      const next = findNextConditionWindow(info, from)
      if (next === null || next.start >= until) {
        break
      }
      const start = Math.max(next.start, poppedAt)
      const end = Math.min(next.end, until)
      missedWindows.push({ start, end, from: fractionOfWait(start), to: fractionOfWait(end) })
      from = next.end
    }
  }

  return {
    nm,
    info,
    isOpen: false,
    window: conditionWindow,
    respawnAt,
    poppedAt,
    blockedBy: respawnAt !== null ? 'respawn' : getConditionBlocker(info, now),
    progress: fractionOfWait(now),
    respawnMark,
    missedWindows,
  }
}

/**
 * Sort order for the tracker: open NMs first, closing soonest first (open-ended ones last); then
 * closed NMs, opening soonest first. Ties go to the lower-level NM.
 */
export function compareNmStatus(a: NmStatus, b: NmStatus): number {
  if (a.isOpen !== b.isOpen) {
    return a.isOpen ? -1 : 1
  }
  const aTime = a.window === null ? Infinity : a.isOpen ? a.window.end : a.window.start
  const bTime = b.window === null ? Infinity : b.isOpen ? b.window.end : b.window.start
  if (aTime !== bTime) {
    return aTime < bTime ? -1 : 1
  }
  return a.info.level - b.info.level
}
