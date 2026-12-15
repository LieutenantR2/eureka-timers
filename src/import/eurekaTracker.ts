import { NotoriousMonster } from '../nms/index.ts'
import { Location } from '../weather/index.ts'

/** Where the dev server relays ffxiv-eureka.com's socket (see `server.proxy` in vite.config.ts). */
const SOCKET_PATH = '/eureka-tracker-socket/websocket?vsn=2.0.0'
const TIMEOUT_MS = 10_000

/** ffxiv-eureka.com's ids for our NMs. */
const TRACKER_NM_IDS: Record<NotoriousMonster, string> = {
  [NotoriousMonster.KING_ARTHRO]: '30',
  [NotoriousMonster.COPYCAT_CASSIE]: '36',
  [NotoriousMonster.LAMEBRIX_STRIKEBOCKS]: '48',
  [NotoriousMonster.YING_YANG]: '52',
  [NotoriousMonster.SKOLL]: '53',
  [NotoriousMonster.MOLECH]: '57',
  [NotoriousMonster.KING_GOLDEMAR]: '61',
  [NotoriousMonster.CETO]: '64',
  [NotoriousMonster.PAZUZU]: '20',
  [NotoriousMonster.LOUHI]: '37',
  [NotoriousMonster.PENTHESILEA]: '54',
}

/** ffxiv-eureka.com's zone ids. */
const TRACKER_ZONES: Record<string, Location> = {
  '1': Location.EUREKA_ANEMOS,
  '2': Location.EUREKA_PAGOS,
  '3': Location.EUREKA_PYROS,
  '4': Location.EUREKA_HYDATOS,
}

/** What a shared tracker holds: its zone, and when each of our NMs there last started its respawn timer. */
export interface TrackerSnapshot {
  id: string
  zone: Location | null
  /** Unix seconds, for the NMs the tracker has a time for. */
  poppedAt: Partial<Record<NotoriousMonster, number>>
}

const TRACKER_ID_PATTERN = /^[A-Za-z0-9_-]{3,32}$/

/**
 * Pulls a tracker id out of what the user pasted: the id itself (`NmENBd`) or a link to it
 * (`https://ffxiv-eureka.com/NmENBd`). `null` if it doesn't look like either.
 */
export function parseTrackerId(input: string): string | null {
  const text = input.trim()
  if (TRACKER_ID_PATTERN.test(text)) {
    return text
  }
  try {
    const url = new URL(text.includes('://') ? text : `https://${text}`)
    if (!/(^|\.)ffxiv-eureka\.com$/.test(url.hostname)) {
      return null
    }
    const last = url.pathname.split('/').filter(Boolean).at(-1) ?? ''
    return TRACKER_ID_PATTERN.test(last) ? last : null
  } catch {
    return null
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * A tracker time in Unix milliseconds. Trackers store these as numbers or as strings of digits;
 * a date string is accepted too. `null` if missing or unreadable.
 */
function parseTimestampMs(value: unknown): number | null {
  const ms =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? /^\d+$/.test(value.trim())
          ? Number(value)
          : Date.parse(value)
        : NaN
  return Number.isFinite(ms) && ms > 0 ? ms : null
}

/** Reads the tracker's `initial_payload` message. Throws if it isn't shaped as expected. */
function parseSnapshot(id: string, payload: unknown): TrackerSnapshot {
  const data = isRecord(payload) ? payload.data : undefined
  const attributes = isRecord(data) ? data.attributes : undefined
  const times: unknown = isRecord(attributes) ? JSON.parse(String(attributes['notorious-monsters'] ?? '{}')) : undefined
  if (!isRecord(times)) {
    throw new Error("The tracker's data wasn't in the expected format")
  }

  const relationships = isRecord(data) ? data.relationships : undefined
  const zoneLink = isRecord(relationships) ? relationships.zone : undefined
  const zoneData = isRecord(zoneLink) ? zoneLink.data : undefined
  const zone = isRecord(zoneData) ? (TRACKER_ZONES[String(zoneData.id)] ?? null) : null

  const poppedAt: TrackerSnapshot['poppedAt'] = {}
  for (const nm of Object.values(NotoriousMonster)) {
    const ms = parseTimestampMs(times[TRACKER_NM_IDS[nm]])
    if (ms !== null) {
      poppedAt[nm] = Math.floor(ms / 1000)
    }
  }
  return { id, zone, poppedAt }
}

/**
 * Fetches a shared tracker from ffxiv-eureka.com by joining its live channel, taking the first
 * snapshot and disconnecting. Only works on the dev server, which relays the connection.
 */
export function fetchTrackerSnapshot(id: string): Promise<TrackerSnapshot> {
  return new Promise((resolve, reject) => {
    const topic = `instance:${id}`
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const socket = new WebSocket(`${protocol}//${window.location.host}${SOCKET_PATH}`)
    let settled = false

    const settle = (result: () => void) => {
      if (settled) {
        return
      }
      settled = true
      clearTimeout(timer)
      socket.close()
      result()
    }
    const fail = (message: string) => settle(() => reject(new Error(message)))
    const timer = setTimeout(() => fail('The tracker took too long to respond'), TIMEOUT_MS)

    socket.onopen = () => socket.send(JSON.stringify(['1', '1', topic, 'phx_join', {}]))
    socket.onerror = () => fail("Couldn't connect to ffxiv-eureka.com")
    socket.onclose = () => fail('The connection closed before the tracker sent its data')
    socket.onmessage = (event: MessageEvent<unknown>) => {
      let message: unknown
      try {
        message = JSON.parse(String(event.data))
      } catch {
        return
      }
      if (!Array.isArray(message) || message[2] !== topic) {
        return
      }
      const [, , , name, payload] = message as [unknown, unknown, string, unknown, unknown]
      if (name === 'phx_reply' && isRecord(payload) && payload.status === 'error') {
        fail(payload.response === 'Instance does not exist' ? `No tracker found with ID ${id}` : 'The tracker refused the request')
      } else if (name === 'initial_payload') {
        try {
          const snapshot = parseSnapshot(id, payload)
          settle(() => resolve(snapshot))
        } catch (error) {
          fail(error instanceof Error ? error.message : "Couldn't read the tracker's data")
        }
      }
    }
  })
}
