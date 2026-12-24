import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react'
import type { NmStatus, NotoriousMonster } from './nms/index.ts'
import {
  type AlertSound,
  isAudioBlocked,
  playSound,
  preloadSounds,
  setVolume,
  subscribeAudio,
  unlockAudio,
} from './sound.ts'
import { parseBoolean, type StoredStateParser, useStoredState } from './useStoredState.ts'

/** How long before a window opens the chime plays. */
export const ALERT_LEAD_SECONDS = 5 * 60

/** Sound alert settings and controls, from `useSoundAlerts`. */
export interface SoundAlerts {
  enabled: boolean
  /** Sound is on but the browser hasn't allowed it to play yet. */
  blocked: boolean
  toggle: () => void
  /** 0-1. */
  volume: number
  setVolume: (volume: number) => void
  /** Plays the 5-minute warning at the current volume. */
  preview: () => void
}

/** The game's sound files are loud, so alerts start well below full volume. */
const DEFAULT_VOLUME = 0.35

const parseVolume: StoredStateParser<number> = (value) =>
  typeof value === 'number' && value >= 0 && value <= 1 ? value : undefined

/** What the alerts compare between checks. */
interface AlertState {
  /** NMs shown at the time, so an NM being un-hidden doesn't count as a change. */
  shown: ReadonlySet<NotoriousMonster>
  /** Windows opening within the lead time (`soon:`) or open right now (`open:`), by NM and start. */
  events: ReadonlySet<string>
}

function getAlertState(statuses: readonly NmStatus[], now: number): AlertState {
  const events = new Set<string>()
  for (const { nm, isOpen, window } of statuses) {
    if (window === null) {
      continue
    }
    const wait = window.start - now
    if (isOpen) {
      events.add(`open:${nm}:${window.start}`)
    } else if (wait > 0 && wait <= ALERT_LEAD_SECONDS) {
      events.add(`soon:${nm}:${window.start}`)
    }
  }
  return { shown: new Set(statuses.map(({ nm }) => nm)), events }
}

/**
 * The sound for what happened since `previous`, if anything: a shown NM's window opened, or came
 * within the lead time. An opening takes priority when both happen at once.
 */
function getNewAlert(previous: AlertState, current: AlertState): AlertSound | null {
  const fresh = [...current.events].filter((event) => {
    const nm = Number(event.split(':')[1]) as NotoriousMonster
    return previous.shown.has(nm) && !previous.events.has(event)
  })
  if (fresh.some((event) => event.startsWith('open:'))) {
    return 'open'
  }
  return fresh.length > 0 ? 'soon' : null
}

/**
 * Sound alerts, switched on and off by the user (saved in localStorage). While on, one sound plays
 * when a window of `statuses` comes within 5 minutes of opening, and another when it opens. What's
 * already the case when sound is switched on (or the page loads, or an NM is un-hidden) makes no
 * sound. Several at once play one sound. While `available` is false (e.g. on a phone), sound stays
 * off whatever the saved setting.
 */
export function useSoundAlerts(statuses: readonly NmStatus[], now: number, available = true): SoundAlerts {
  const [savedEnabled, setEnabled] = useStoredState('eureka-timers.soundAlerts', false, parseBoolean)
  const enabled = savedEnabled && available
  const [volume, setStoredVolume] = useStoredState('eureka-timers.soundVolume', DEFAULT_VOLUME, parseVolume)
  const audioBlocked = useSyncExternalStore(subscribeAudio, isAudioBlocked)
  /** The state at the last check; `null` until the first check while on. */
  const lastState = useRef<AlertState | null>(null)

  useEffect(() => {
    setVolume(volume)
  }, [volume])

  // With sound left on from before, the browser only allows audio after an interaction.
  useEffect(() => {
    if (!enabled) {
      return
    }
    unlockAudio()
    preloadSounds()
    window.addEventListener('pointerdown', unlockAudio)
    window.addEventListener('keydown', unlockAudio)
    return () => {
      window.removeEventListener('pointerdown', unlockAudio)
      window.removeEventListener('keydown', unlockAudio)
    }
  }, [enabled])

  useEffect(() => {
    if (!enabled) {
      lastState.current = null
      return
    }
    const current = getAlertState(statuses, now)
    const previous = lastState.current
    lastState.current = current
    const alert = previous === null ? null : getNewAlert(previous, current)
    if (alert !== null) {
      playSound(alert)
    }
  }, [enabled, statuses, now])

  /** Switches sound on or off; switching on plays the 5-minute warning so the user knows it works. */
  const toggle = useCallback(() => {
    if (!enabled) {
      unlockAudio()
      playSound('soon')
    }
    setEnabled(!enabled)
  }, [enabled, setEnabled])

  /** Plays the 5-minute warning at the current volume, so the user can hear what they've set. */
  const preview = useCallback(() => playSound('soon'), [])

  return { enabled, blocked: enabled && audioBlocked, toggle, volume, setVolume: setStoredVolume, preview }
}
