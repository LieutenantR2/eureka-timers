import { useCallback } from 'react'
import { type StoredStateParser, useStoredState } from '../useStoredState.ts'
import { nowInSeconds } from '../weather/index.ts'
import { NotoriousMonster } from './NotoriousMonster.ts'

/** When each NM was last marked as popped, in Unix seconds. */
export type PopTimes = Partial<Record<NotoriousMonster, number>>

const STORAGE_KEY = 'eureka-timers.popTimes'
const NO_POP_TIMES: PopTimes = {}
const KNOWN_NMS = new Set<number>(Object.values(NotoriousMonster))

/** Keeps only entries for known NMs with a valid timestamp, dropping anything else. */
const parsePopTimes: StoredStateParser<PopTimes> = (value) => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return undefined
  }
  const popTimes: PopTimes = {}
  for (const [key, time] of Object.entries(value)) {
    const nm = Number(key)
    if (KNOWN_NMS.has(nm) && typeof time === 'number' && Number.isFinite(time)) {
      popTimes[nm as NotoriousMonster] = time
    }
  }
  return popTimes
}

/** Pop times, saved in localStorage so they survive reloads and stay in sync across open tabs. */
export function usePopTimes() {
  const [popTimes, setPopTimes] = useStoredState(STORAGE_KEY, NO_POP_TIMES, parsePopTimes)

  /** Marks `nm` as popped at `poppedAt` (defaults to now), starting its respawn timer from then. */
  const pop = useCallback(
    (nm: NotoriousMonster, poppedAt: number = nowInSeconds()) =>
      setPopTimes((previous) => ({ ...previous, [nm]: poppedAt })),
    [setPopTimes],
  )

  /** Clears the pop times of `nms`, cancelling their respawn timers. */
  const resetMany = useCallback(
    (nms: readonly NotoriousMonster[]) =>
      setPopTimes((previous) => {
        const next = { ...previous }
        for (const nm of nms) {
          delete next[nm]
        }
        return next
      }),
    [setPopTimes],
  )

  /** Clears `nm`'s pop time, cancelling its respawn timer. */
  const reset = useCallback((nm: NotoriousMonster) => resetMany([nm]), [resetMany])

  return { popTimes, pop, reset, resetMany }
}
