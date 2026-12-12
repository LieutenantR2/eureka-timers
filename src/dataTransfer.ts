/** Every key the app saves in localStorage starts with this. */
const STORAGE_PREFIX = 'eureka-timers.'
const FORMAT = 'eureka-timers'
const VERSION = 1

/** Everything the app has saved, keyed without the storage prefix (e.g. `popTimes`). */
export interface DataBundle {
  /** Unix seconds. */
  exportedAt: number
  data: Record<string, unknown>
}

export type ParseResult = { ok: true; bundle: DataBundle } | { ok: false; error: string }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function getStoredKeys(): string[] {
  const keys: string[] = []
  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index)
    if (key?.startsWith(STORAGE_PREFIX)) {
      keys.push(key)
    }
  }
  return keys
}

/** Everything the app has saved (POP times, marks, hidden NMs, preferences) as one line of text. */
export function exportData(): string {
  const data: Record<string, unknown> = {}
  for (const key of getStoredKeys()) {
    try {
      data[key.slice(STORAGE_PREFIX.length)] = JSON.parse(localStorage.getItem(key) ?? 'null')
    } catch {
      // Not valid JSON, so the app couldn't read it either: leave it out.
    }
  }
  return JSON.stringify({ app: FORMAT, version: VERSION, exportedAt: Math.floor(Date.now() / 1000), data })
}

/** Checks pasted text is an export from this app. */
export function parseData(text: string): ParseResult {
  let value: unknown
  try {
    value = JSON.parse(text.trim())
  } catch {
    return { ok: false, error: "That isn't exported data. Copy it again with Copy to clipboard." }
  }
  if (!isRecord(value) || value.app !== FORMAT || !isRecord(value.data)) {
    return { ok: false, error: "That isn't data exported from this app." }
  }
  if (typeof value.version !== 'number' || value.version > VERSION) {
    return { ok: false, error: 'That was exported from a newer version of this app. Reload this page and try again.' }
  }
  const exportedAt = typeof value.exportedAt === 'number' ? value.exportedAt : 0
  return { ok: true, bundle: { exportedAt, data: value.data } }
}

/** What an export holds, in numbers, so the user can tell what they're about to load. */
export function summarizeData({ data }: DataBundle): { popTimes: number; hiddenNms: number; notPoppedMarks: number } {
  const countOf = (value: unknown) => (Array.isArray(value) ? value.length : isRecord(value) ? Object.keys(value).length : 0)
  return {
    popTimes: countOf(data.popTimes),
    hiddenNms: countOf(data.hiddenNms),
    notPoppedMarks: Object.entries(data)
      .filter(([key]) => key.startsWith('notPopped.'))
      .reduce((total, [, value]) => total + countOf(value), 0),
  }
}

/**
 * Replaces everything the app has saved with `bundle`, and tells the open page so it updates
 * straight away. Values are checked as each part of the app reads them, so anything invalid falls
 * back to its default.
 */
export function importData({ data }: DataBundle): void {
  const previousKeys = getStoredKeys()
  for (const key of previousKeys) {
    localStorage.removeItem(key)
  }
  const importedKeys = Object.entries(data).map(([name, value]) => {
    const key = STORAGE_PREFIX + name
    localStorage.setItem(key, JSON.stringify(value))
    return key
  })
  // Storage events normally only reach other tabs; sending them here makes this page re-read too.
  for (const key of new Set([...previousKeys, ...importedKeys])) {
    window.dispatchEvent(new StorageEvent('storage', { key, newValue: localStorage.getItem(key), storageArea: localStorage }))
  }
}
