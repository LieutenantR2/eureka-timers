import { useCallback } from 'react'
import { type StoredStateParser, useStoredState } from '../useStoredState.ts'
import { NotoriousMonster } from './NotoriousMonster.ts'

const STORAGE_KEY = 'eureka-timers.hiddenNms'
const NONE_HIDDEN: readonly NotoriousMonster[] = []
const ALL_NMS = Object.values(NotoriousMonster) as NotoriousMonster[]
const KNOWN_NMS = new Set<number>(ALL_NMS)

/** Keeps only known NM ids. */
const parseHiddenNms: StoredStateParser<readonly NotoriousMonster[]> = (value) =>
  Array.isArray(value)
    ? value.filter((nm): nm is NotoriousMonster => typeof nm === 'number' && KNOWN_NMS.has(nm))
    : undefined

/**
 * NMs hidden from the tracker, e.g. once their rare drop is no longer needed. Saved in
 * localStorage; hiding doesn't touch their timers.
 */
export function useHiddenNms() {
  const [hiddenNms, setHiddenNms] = useStoredState(STORAGE_KEY, NONE_HIDDEN, parseHiddenNms)

  /** Hides or shows every NM in `nms`. */
  const setHidden = useCallback(
    (nms: readonly NotoriousMonster[], hidden: boolean) =>
      setHiddenNms((previous) => {
        const next = new Set(previous)
        for (const nm of nms) {
          if (hidden) {
            next.add(nm)
          } else {
            next.delete(nm)
          }
        }
        return ALL_NMS.filter((nm) => next.has(nm))
      }),
    [setHiddenNms],
  )

  const showAll = useCallback(() => setHiddenNms(NONE_HIDDEN), [setHiddenNms])

  return { hiddenNms, setHidden, showAll }
}
