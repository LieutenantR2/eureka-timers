import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react'
import { formatDuration, formatLocalTime, parseMinutesSeconds } from '../format.ts'
import { NM_FIGHT_DURATION_IN_SECONDS, NM_RESPAWN_IN_SECONDS } from '../nms/index.ts'
import { nowInSeconds } from '../weather/index.ts'

/** How much the − / + buttons and arrow keys change the time left. */
const STEP_SECONDS = 60

/** Ways to say when the NM popped: time left on its fight timer, or how long ago. */
type PickerTab = 'timeLeft' | 'timeAgo'

const TABS: { id: PickerTab; label: string }[] = [
  { id: 'timeLeft', label: 'Time left' },
  { id: 'timeAgo', label: 'Time ago' },
]

interface PopPickerProps {
  name: string
  now: number
  onConfirm: (poppedAt: number) => void
  onClose: () => void
}

function clampTimeLeft(seconds: number): number {
  return Math.min(NM_FIGHT_DURATION_IN_SECONDS, Math.max(0, seconds))
}

/** Parses a whole number from 0 to `max`; an empty box counts as 0. `null` if invalid. */
function parseWholeNumber(text: string, max: number): number | null {
  const trimmed = text.trim()
  if (trimmed === '') {
    return 0
  }
  if (!/^\d{1,2}$/.test(trimmed)) {
    return null
  }
  const value = Number(trimmed)
  return value <= max ? value : null
}

/** Enter confirms; ↑ / ↓ step the value. */
function handleFieldKeys(event: KeyboardEvent<HTMLInputElement>, onConfirm: () => void, onStep: (direction: 1 | -1) => void) {
  if (event.key === 'Enter') {
    onConfirm()
  } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    event.preventDefault()
    onStep(event.key === 'ArrowUp' ? 1 : -1)
  }
}

/**
 * Asks when the NM popped, in one of two ways: the time left on its 30-minute fight timer (what
 * the game shows), or how long ago in hours and minutes (handy when you heard it from someone
 * else). Always opens on the time-left tab.
 */
export function PopPicker({ name, now, onConfirm, onClose }: PopPickerProps) {
  const [tab, setTab] = useState<PickerTab>('timeLeft')
  const [timeLeftText, setTimeLeftText] = useState(() => formatDuration(NM_FIGHT_DURATION_IN_SECONDS))
  const [hoursText, setHoursText] = useState('0')
  const [minutesText, setMinutesText] = useState('0')
  const containerRef = useRef<HTMLDivElement>(null)
  const idPrefix = useId()

  const parsedTimeLeft = parseMinutesSeconds(timeLeftText)
  const timeLeft =
    parsedTimeLeft !== null && parsedTimeLeft <= NM_FIGHT_DURATION_IN_SECONDS ? parsedTimeLeft : null
  const hours = parseWholeNumber(hoursText, 23)
  const minutes = parseWholeNumber(minutesText, 59)

  /** How long ago the NM popped, per the active tab; `null` while the input is invalid. */
  const secondsAgo =
    tab === 'timeLeft'
      ? timeLeft === null
        ? null
        : NM_FIGHT_DURATION_IN_SECONDS - timeLeft
      : hours === null || minutes === null
        ? null
        : hours * 3600 + minutes * 60
  const poppedAtPreview = secondsAgo === null ? null : now - secondsAgo

  // Close on Escape or a click anywhere outside the picker.
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        onClose()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [onClose])

  const adjustTimeLeft = (delta: number) => {
    setTimeLeftText(formatDuration(clampTimeLeft((timeLeft ?? NM_FIGHT_DURATION_IN_SECONDS) + delta)))
  }

  const stepNumber = (value: number | null, direction: 1 | -1, max: number) =>
    String(Math.min(max, Math.max(0, (value ?? 0) + direction)))

  const confirm = () => {
    if (secondsAgo !== null) {
      onConfirm(nowInSeconds() - secondsAgo)
    }
  }

  const invalidHint =
    tab === 'timeLeft'
      ? 'Type minutes (25) or minutes:seconds (25:30), up to 30:00'
      : 'Hours 0-23 and minutes 0-59'

  return (
    <div className="pop-picker" ref={containerRef} role="dialog" aria-label={`When did ${name} pop?`}>
      <div className="pop-picker-tabs" role="tablist" aria-label="How to enter the pop time">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`${idPrefix}-tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`${idPrefix}-panel`}
            className={`pop-picker-tab ${tab === id ? 'is-active' : ''}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`${idPrefix}-panel`} aria-labelledby={`${idPrefix}-tab-${tab}`}>
        {tab === 'timeLeft' ? (
          <>
            <label className="pop-picker-title" htmlFor={`${idPrefix}-time-left`}>
              Time left on {name}
            </label>
            <div className="pop-picker-field">
              <button
                type="button"
                className="btn btn-step"
                onClick={() => adjustTimeLeft(-STEP_SECONDS)}
                aria-label="1 minute less"
              >
                −
              </button>
              <input
                id={`${idPrefix}-time-left`}
                className="pop-picker-input"
                value={timeLeftText}
                inputMode="numeric"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={timeLeft === null}
                autoFocus
                onFocus={(event) => event.target.select()}
                onChange={(event) => setTimeLeftText(event.target.value)}
                onKeyDown={(event) => handleFieldKeys(event, confirm, (direction) => adjustTimeLeft(direction * STEP_SECONDS))}
              />
              <button
                type="button"
                className="btn btn-step"
                onClick={() => adjustTimeLeft(STEP_SECONDS)}
                aria-label="1 minute more"
              >
                +
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="pop-picker-title">How long ago {name} popped</div>
            <div className="pop-picker-field pop-picker-ago">
              <input
                id={`${idPrefix}-hours`}
                className="pop-picker-input"
                value={hoursText}
                inputMode="numeric"
                autoComplete="off"
                aria-label="Hours ago"
                aria-invalid={hours === null}
                autoFocus
                onFocus={(event) => event.target.select()}
                onChange={(event) => setHoursText(event.target.value)}
                onKeyDown={(event) => handleFieldKeys(event, confirm, (direction) => setHoursText(stepNumber(hours, direction, 23)))}
              />
              <span className="pop-picker-unit">hr</span>
              <input
                id={`${idPrefix}-minutes`}
                className="pop-picker-input"
                value={minutesText}
                inputMode="numeric"
                autoComplete="off"
                aria-label="Minutes ago"
                aria-invalid={minutes === null}
                onFocus={(event) => event.target.select()}
                onChange={(event) => setMinutesText(event.target.value)}
                onKeyDown={(event) => handleFieldKeys(event, confirm, (direction) => setMinutesText(stepNumber(minutes, direction, 59)))}
              />
              <span className="pop-picker-unit">min</span>
            </div>
          </>
        )}
      </div>

      <div className={`pop-picker-preview ${secondsAgo === null ? 'is-invalid' : ''}`} aria-live="polite">
        {poppedAtPreview === null || secondsAgo === null ? (
          invalidHint
        ) : (
          <>
            {secondsAgo === 0
              ? 'Popped just now'
              : `Popped ${formatDuration(secondsAgo)} ago, at ${formatLocalTime(poppedAtPreview)}`}
            <br />
            {secondsAgo >= NM_RESPAWN_IN_SECONDS
              ? 'Its respawn timer has already run out'
              : `Respawn timer ends ${formatLocalTime(poppedAtPreview + NM_RESPAWN_IN_SECONDS)}`}
          </>
        )}
      </div>

      <div className="pop-picker-actions">
        <button type="button" className="btn btn-cancel" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn btn-pop" disabled={secondsAgo === null} onClick={confirm}>
          Pop
        </button>
      </div>
    </div>
  )
}
