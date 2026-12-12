import { useCallback } from 'react'
import { type StoredStateParser, useStoredState } from '../useStoredState.ts'
import { nowInSeconds } from '../weather/index.ts'
import type { NotoriousMonster } from './NotoriousMonster.ts'

/** Marks older than this are dropped the next time the list changes: 1 day. */
const KEEP_MARKS_FOR_SECONDS = 24 * 60 * 60

const NO_MARKS: readonly number[] = []

const parseTimestamps: StoredStateParser<readonly number[]> = (value) =>
  Array.isArray(value) ? value.filter((item): item is number => typeof item === 'number' && Number.isFinite(item)) : undefined

/**
 * Spawn-weather windows of `nm` that you've marked as "not popped", by window start time. Saved in
 * localStorage. A marked window is skipped when judging whether later windows can spawn the NM.
 */
export function useNotPoppedWindows(nm: NotoriousMonster) {
  const [notPoppedStarts, setNotPoppedStarts] = useStoredState(`eureka-timers.notPopped.${nm}`, NO_MARKS, parseTimestamps)

  /** Marks the window starting at `windowStart` as not popped, or clears the mark. */
  const toggleNotPopped = useCallback(
    (windowStart: number) =>
      setNotPoppedStarts((previous) => {
        const recent = previous.filter((start) => start > nowInSeconds() - KEEP_MARKS_FOR_SECONDS)
        return recent.includes(windowStart) ? recent.filter((start) => start !== windowStart) : [...recent, windowStart]
      }),
    [setNotPoppedStarts],
  )

  return { notPoppedStarts, toggleNotPopped }
}
