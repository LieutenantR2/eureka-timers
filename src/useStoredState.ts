import { type Dispatch, type SetStateAction, useEffect, useState } from 'react'

/** Turns a parsed JSON value back into state, or returns `undefined` if it isn't valid. */
export type StoredStateParser<T> = (value: unknown) => T | undefined

function readStoredValue<T>(key: string, fallback: T, parse: StoredStateParser<T>): T {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? fallback : (parse(JSON.parse(raw)) ?? fallback)
  } catch {
    return fallback
  }
}

/**
 * Like `useState`, but saved to localStorage under `key`: it survives reloads and stays in sync
 * across open tabs. Saved values that `parse` rejects (corrupt, or from an older version) are
 * replaced by `fallback`. If localStorage is unavailable, it behaves like plain `useState`.
 *
 * `fallback` and `parse` should be stable (module-level constants or primitives).
 */
export function useStoredState<T>(
  key: string,
  fallback: T,
  parse: StoredStateParser<T>,
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState(() => readStoredValue(key, fallback, parse))

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Storage full or blocked: keep working in memory.
    }
  }, [key, value])

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === key) {
        setValue(readStoredValue(key, fallback, parse))
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [key, fallback, parse])

  return [value, setValue]
}

/** Accepts only `true` or `false`. */
export const parseBoolean: StoredStateParser<boolean> = (value) => (typeof value === 'boolean' ? value : undefined)
