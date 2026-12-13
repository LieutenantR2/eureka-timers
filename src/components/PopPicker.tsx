import {
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import { formatDuration, formatLocalTime } from '../format.ts'
import { NM_FIGHT_DURATION_IN_SECONDS, NM_RESPAWN_IN_SECONDS } from '../nms/index.ts'
import { nowInSeconds } from '../weather/index.ts'

/** How long a ▲ / ▼ button is held before it starts repeating, and how often it repeats after that. */
const HOLD_DELAY_IN_MS = 400
const HOLD_REPEAT_IN_MS = 80

/** The fight timer's length in whole minutes (30). */
const MAX_MINUTES_LEFT = NM_FIGHT_DURATION_IN_SECONDS / 60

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
 * Pointer handlers for a step button: one step on press, then, if it's still held after a short
 * delay, a step every `HOLD_REPEAT_IN_MS` until it's released or the pointer leaves it. Keyboard or
 * assistive-technology activation (a click with no pointer press) steps once.
 */
function useHoldToRepeat(onStep: (direction: 1 | -1) => void) {
  // The latest `onStep`, so repeats build on the value the previous step rendered.
  const onStepRef = useRef(onStep)
  useEffect(() => {
    onStepRef.current = onStep
  })

  const timer = useRef<number | null>(null)
  const stop = () => {
    if (timer.current !== null) {
      clearTimeout(timer.current)
      clearInterval(timer.current)
      timer.current = null
    }
  }
  useEffect(() => stop, [])

  return (direction: 1 | -1) => ({
    onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0) {
        return
      }
      stop()
      onStepRef.current(direction)
      timer.current = window.setTimeout(() => {
        timer.current = window.setInterval(() => onStepRef.current(direction), HOLD_REPEAT_IN_MS)
      }, HOLD_DELAY_IN_MS)
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onClick: (event: ReactMouseEvent<HTMLButtonElement>) => {
      if (event.detail === 0) {
        onStepRef.current(direction)
      }
    },
    onContextMenu: (event: ReactMouseEvent<HTMLButtonElement>) => event.preventDefault(),
  })
}

interface TimeFieldProps {
  id: string
  /** For screen readers, e.g. "Minutes left". */
  label: string
  /** Shown under the field, e.g. "min". */
  unit: string
  /** What one step is, for the ▲ / ▼ buttons' labels, e.g. "1 minute". */
  stepName: string
  /** Which side of the box the ▲ / ▼ buttons go on: outside the `XX : XX`, so the time reads as one. */
  stepperSide: 'left' | 'right'
  value: string
  invalid: boolean
  autoFocus?: boolean
  inputRef?: RefObject<HTMLInputElement | null>
  /** Typing ":" here moves to this field, as when typing a time like 25:30. */
  nextField?: RefObject<HTMLInputElement | null>
  onChange: (text: string) => void
  onStep: (direction: 1 | -1) => void
  onConfirm: () => void
}

/**
 * A two-digit number box with its unit underneath, and ▲ / ▼ buttons stacked on one side that
 * keep stepping while held. The buttons are left out of the Tab order so Tab goes straight from
 * one field to the next; ↑ / ↓ step from the keyboard.
 */
function TimeField({
  id,
  label,
  unit,
  stepName,
  stepperSide,
  value,
  invalid,
  autoFocus = false,
  inputRef,
  nextField,
  onChange,
  onStep,
  onConfirm,
}: TimeFieldProps) {
  const holdToStep = useHoldToRepeat(onStep)
  const steppers = (
    <div className="time-steppers">
      <button
        type="button"
        className="btn btn-step"
        tabIndex={-1}
        {...holdToStep(1)}
        aria-label={`${stepName} more`}
      >
        ▲
      </button>
      <button
        type="button"
        className="btn btn-step"
        tabIndex={-1}
        {...holdToStep(-1)}
        aria-label={`${stepName} less`}
      >
        ▼
      </button>
    </div>
  )

  return (
    <div className="time-field">
      {stepperSide === 'left' && steppers}
      <div className="time-field-value">
        <input
          id={id}
          ref={inputRef}
          className="pop-picker-input time-field-input"
          value={value}
          inputMode="numeric"
          maxLength={2}
          autoComplete="off"
          spellCheck={false}
          aria-label={label}
          aria-invalid={invalid}
          autoFocus={autoFocus}
          onFocus={(event) => event.target.select()}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === ':' && nextField?.current) {
              event.preventDefault()
              nextField.current.focus()
              return
            }
            handleFieldKeys(event, onConfirm, onStep)
          }}
        />
        <span className="time-field-unit" aria-hidden="true">
          {unit}
        </span>
      </div>
      {stepperSide === 'right' && steppers}
    </div>
  )
}

/**
 * Asks when the NM popped, in one of two ways: the time left on its 30-minute fight timer (what
 * the game shows), as minutes and seconds with ▲ / ▼ beside each; or how long ago in hours and
 * minutes (handy when you heard it from someone else). Always opens on the time-left tab.
 */
export function PopPicker({ name, now, onConfirm, onClose }: PopPickerProps) {
  const [tab, setTab] = useState<PickerTab>('timeLeft')
  const [minutesLeftText, setMinutesLeftText] = useState(String(MAX_MINUTES_LEFT))
  const [secondsLeftText, setSecondsLeftText] = useState('00')
  const secondsLeftRef = useRef<HTMLInputElement>(null)
  const [hoursText, setHoursText] = useState('0')
  const [minutesText, setMinutesText] = useState('0')
  const containerRef = useRef<HTMLDivElement>(null)
  const idPrefix = useId()

  const minutesLeft = parseWholeNumber(minutesLeftText, MAX_MINUTES_LEFT)
  const secondsLeft = parseWholeNumber(secondsLeftText, 59)
  const typedTimeLeft = minutesLeft === null || secondsLeft === null ? null : minutesLeft * 60 + secondsLeft
  const timeLeft = typedTimeLeft !== null && typedTimeLeft <= NM_FIGHT_DURATION_IN_SECONDS ? typedTimeLeft : null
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

  /** Changes the time left by `delta` seconds, carrying between minutes and seconds (25:00 − 1s = 24:59). */
  const adjustTimeLeft = (delta: number) => {
    const current = (minutesLeft ?? 0) * 60 + (secondsLeft ?? 0)
    const next = clampTimeLeft(current + delta)
    setMinutesLeftText(String(Math.floor(next / 60)))
    setSecondsLeftText(String(next % 60).padStart(2, '0'))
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
      ? 'Minutes 0-30 and seconds 0-59, up to 30:00'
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
            <div className="pop-picker-title">Time left on {name}</div>
            <div className="pop-picker-time">
              <TimeField
                id={`${idPrefix}-minutes-left`}
                label="Minutes left"
                unit="min"
                stepName="1 minute"
                stepperSide="left"
                value={minutesLeftText}
                invalid={minutesLeft === null || timeLeft === null}
                autoFocus
                nextField={secondsLeftRef}
                onChange={setMinutesLeftText}
                onStep={(direction) => adjustTimeLeft(direction * 60)}
                onConfirm={confirm}
              />
              <span className="pop-picker-colon" aria-hidden="true">
                :
              </span>
              <TimeField
                id={`${idPrefix}-seconds-left`}
                label="Seconds left"
                unit="sec"
                stepName="1 second"
                stepperSide="right"
                value={secondsLeftText}
                invalid={secondsLeft === null || timeLeft === null}
                inputRef={secondsLeftRef}
                onChange={setSecondsLeftText}
                onStep={adjustTimeLeft}
                onConfirm={confirm}
              />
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
