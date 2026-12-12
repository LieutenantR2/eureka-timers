import { useEffect, useState } from 'react'
import { nowInSeconds } from './weather/index.ts'

/** The current Unix time in seconds, updated every `intervalMs` milliseconds. */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(nowInSeconds)

  useEffect(() => {
    const id = setInterval(() => setNow(nowInSeconds()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])

  return now
}
