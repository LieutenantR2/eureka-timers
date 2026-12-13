import { useEffect, useId, useRef } from 'react'
import type { SoundAlerts } from '../useSoundAlerts.ts'

/** How long after the last volume change the preview plays, so dragging doesn't play it over and over. */
const PREVIEW_DELAY_MS = 300

/**
 * The sound alerts switch, and while sound is on, a volume slider that plays the alert at the new
 * volume once it's let go of.
 */
export function SoundControls({ sound }: { sound: SoundAlerts }) {
  const sliderId = useId()
  const previewTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(previewTimer.current), [])

  const changeVolume = (value: number) => {
    sound.setVolume(value)
    clearTimeout(previewTimer.current)
    previewTimer.current = setTimeout(sound.preview, PREVIEW_DELAY_MS)
  }

  const percent = Math.round(sound.volume * 100)

  return (
    <div className="sound-controls">
      <button
        type="button"
        className={`btn btn-sound ${sound.enabled ? 'is-on' : ''} ${sound.blocked ? 'is-blocked' : ''}`}
        aria-pressed={sound.enabled}
        title={
          sound.blocked
            ? 'Your browser is holding back sound until you click or press a key on the page'
            : 'Play a sound when a window is 5 minutes from opening, and when it opens'
        }
        onClick={sound.toggle}
      >
        {sound.enabled ? '♪ Sound on' : '♪ Sound off'}
        {sound.blocked && <span className="sound-hint">click to allow</span>}
      </button>
      {sound.enabled && (
        <span className="sound-volume">
          <label htmlFor={sliderId} className="visually-hidden">
            Alert volume
          </label>
          <input
            id={sliderId}
            type="range"
            min={0}
            max={100}
            step={5}
            value={percent}
            aria-valuetext={`${percent}%`}
            onChange={(event) => changeVolume(Number(event.target.value) / 100)}
          />
          <span className="sound-volume-value" aria-hidden="true">
            {percent}%
          </span>
        </span>
      )}
    </div>
  )
}
