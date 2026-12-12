import { type FormEvent, useId, useState } from 'react'
import { formatDurationMinutes, formatLocalTime } from '../format.ts'
import { fetchTrackerSnapshot, parseTrackerId, type TrackerSnapshot } from '../import/eurekaTracker.ts'
import { getNotoriousMonstersInLocation, NOTORIOUS_MONSTERS, type NotoriousMonster, type PopTimes } from '../nms/index.ts'
import { type StoredStateParser, useStoredState } from '../useStoredState.ts'
import { LOCATION_LABELS } from '../weather/index.ts'
import { Dialog } from './Dialog.tsx'

interface TrackerImportProps {
  popTimes: PopTimes
  now: number
  onImport: (times: PopTimes) => void
}

/** A button that opens a dialog for copying POP times from a shared ffxiv-eureka.com tracker. */
export function TrackerImport({ popTimes, now, onImport }: TrackerImportProps) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button type="button" className="btn" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        Tracker import
      </button>
      {open && <ImportDialog popTimes={popTimes} now={now} onImport={onImport} onClose={() => setOpen(false)} />}
    </>
  )
}

const parseString: StoredStateParser<string> = (value) => (typeof value === 'string' ? value : undefined)

type FetchState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'loaded'; snapshot: TrackerSnapshot }

interface ImportDialogProps extends TrackerImportProps {
  onClose: () => void
}

function describeTime(time: number | undefined, now: number): string {
  return time === undefined ? 'none' : `${formatDurationMinutes(Math.max(0, now - time))} ago, at ${formatLocalTime(time)}`
}

/**
 * Asks for a tracker ID or link, fetches the tracker, and lists the POP times it has next to the
 * ones here. Each can be ticked to import; ones newer than what's here start ticked. NMs the
 * tracker has no time for are left alone.
 */
function ImportDialog({ popTimes, now, onImport, onClose }: ImportDialogProps) {
  const inputId = useId()
  const [input, setInput] = useStoredState('eureka-timers.trackerId', '', parseString)
  const [state, setState] = useState<FetchState>({ status: 'idle' })
  const [selected, setSelected] = useState<ReadonlySet<NotoriousMonster>>(new Set())

  const trackerId = parseTrackerId(input)

  const fetchTracker = async (event: FormEvent) => {
    event.preventDefault()
    if (trackerId === null || state.status === 'loading') {
      return
    }
    setState({ status: 'loading' })
    try {
      const snapshot = await fetchTrackerSnapshot(trackerId)
      const newer = (Object.keys(snapshot.poppedAt).map(Number) as NotoriousMonster[]).filter(
        (nm) => (popTimes[nm] ?? -Infinity) < (snapshot.poppedAt[nm] ?? -Infinity),
      )
      setSelected(new Set(newer))
      setState({ status: 'loaded', snapshot })
    } catch (error) {
      setState({ status: 'error', message: error instanceof Error ? error.message : 'Something went wrong' })
    }
  }

  const toggle = (nm: NotoriousMonster) =>
    setSelected((previous) => {
      const next = new Set(previous)
      if (!next.delete(nm)) {
        next.add(nm)
      }
      return next
    })

  const importSelected = (snapshot: TrackerSnapshot) => {
    const times: PopTimes = {}
    for (const nm of selected) {
      times[nm] = snapshot.poppedAt[nm]
    }
    onImport(times)
    onClose()
  }

  const snapshot = state.status === 'loaded' ? state.snapshot : null
  const nms = snapshot?.zone == null ? [] : getNotoriousMonstersInLocation(snapshot.zone)

  return (
    <Dialog
      title="Import from Eureka Tracker"
      hint="Copies POP times from a shared tracker on ffxiv-eureka.com. Only available when running locally."
      onClose={onClose}
    >

      <form className="import-form" onSubmit={fetchTracker}>
        <label className="import-label" htmlFor={inputId}>
          Tracker ID or link
        </label>
        <div className="import-field">
          <input
            id={inputId}
            className="import-input"
            value={input}
            placeholder="NmENBd or https://ffxiv-eureka.com/NmENBd"
            spellCheck={false}
            autoComplete="off"
            aria-invalid={input.trim() !== '' && trackerId === null}
            onChange={(event) => setInput(event.target.value)}
          />
          <button type="submit" className="btn" disabled={trackerId === null || state.status === 'loading'}>
            {state.status === 'loading' ? 'Fetching…' : 'Fetch'}
          </button>
        </div>
      </form>

      {state.status === 'error' && (
        <p className="import-message is-error" role="alert">
          {state.message}
        </p>
      )}

      {snapshot !== null && (
        <div className="import-result" aria-live="polite">
          {nms.length === 0 ? (
            <p className="import-message">
              Tracker {snapshot.id} is for {snapshot.zone === null ? 'an unknown zone' : LOCATION_LABELS[snapshot.zone]},
              which has no NMs tracked here.
            </p>
          ) : (
            <>
              <p className="import-message">
                Tracker {snapshot.id} · {snapshot.zone !== null && LOCATION_LABELS[snapshot.zone]}
              </p>
              <ul className="import-list">
                {nms.map((nm) => {
                  const trackerTime = snapshot.poppedAt[nm]
                  const info = NOTORIOUS_MONSTERS[nm]
                  return (
                    <li key={nm}>
                      <label className={`import-option ${trackerTime === undefined ? 'is-empty' : ''}`}>
                        <input
                          type="checkbox"
                          checked={selected.has(nm)}
                          disabled={trackerTime === undefined}
                          onChange={() => toggle(nm)}
                        />
                        <span className="import-nm">{info.shortName}</span>
                        <span className="import-times">
                          <span>Tracker: {trackerTime === undefined ? 'no time' : describeTime(trackerTime, now)}</span>
                          <span className="import-here">Here: {describeTime(popTimes[nm], now)}</span>
                        </span>
                      </label>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </div>
      )}

      <div className="dialog-actions">
        <button type="button" className="btn" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-pop"
          disabled={snapshot === null || selected.size === 0}
          onClick={() => snapshot !== null && importSelected(snapshot)}
        >
          Import{selected.size > 0 && snapshot !== null ? ` ${selected.size}` : ''}
        </button>
      </div>
    </Dialog>
  )
}
