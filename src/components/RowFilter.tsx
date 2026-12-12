import { type MouseEvent, useEffect, useId, useRef, useState } from 'react'
import { getNotoriousMonstersInLocation, NOTORIOUS_MONSTERS, type NotoriousMonster } from '../nms/index.ts'
import { LOCATION_SHORT_LABELS, type Location } from '../weather/index.ts'

interface RowFilterProps {
  hiddenNms: readonly NotoriousMonster[]
  onSetHidden: (nms: readonly NotoriousMonster[], hidden: boolean) => void
  onShowAll: () => void
}

/** Zones that have tracked NMs, in the order they're unlocked (lowest NM level first). */
const ZONES: Location[] = [
  ...new Set(
    (Object.keys(NOTORIOUS_MONSTERS).map(Number) as NotoriousMonster[])
      .sort((a, b) => NOTORIOUS_MONSTERS[a].level - NOTORIOUS_MONSTERS[b].level)
      .map((nm) => NOTORIOUS_MONSTERS[nm].location),
  ),
]

/** A button that opens a dialog for choosing which zones and NMs appear in the tracker. */
export function RowFilter({ hiddenNms, onSetHidden, onShowAll }: RowFilterProps) {
  const [open, setOpen] = useState(false)
  const hiddenCount = hiddenNms.length

  return (
    <>
      <button
        type="button"
        className={`btn btn-filter ${hiddenCount > 0 ? 'is-filtering' : ''}`}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        Show / hide
        {hiddenCount > 0 && <span className="filter-count">{hiddenCount} hidden</span>}
      </button>
      {open && (
        <FilterDialog
          hiddenNms={hiddenNms}
          onSetHidden={onSetHidden}
          onShowAll={onShowAll}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}

interface FilterDialogProps extends RowFilterProps {
  onClose: () => void
}

/**
 * Checkboxes for each zone and the NMs in it: ticked means shown. A zone's box shows or hides all
 * of its NMs, and is partly ticked while only some are shown. Closes on Escape, Done or a click
 * outside.
 */
function FilterDialog({ hiddenNms, onSetHidden, onShowAll, onClose }: FilterDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const hidden = new Set(hiddenNms)

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])

  const closeOnBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === dialogRef.current) {
      onClose()
    }
  }

  return (
    <dialog ref={dialogRef} className="filter-dialog" aria-labelledby={titleId} onClose={onClose} onClick={closeOnBackdrop}>
      <div className="filter-body">
        <h2 id={titleId} className="filter-title">
          Show / hide NMs
        </h2>
        <p className="filter-hint">Hidden NMs are left out of the table. Their timers keep running.</p>

        {ZONES.map((location) => {
          const nms = getNotoriousMonstersInLocation(location)
          const shownCount = nms.filter((nm) => !hidden.has(nm)).length
          const allShown = shownCount === nms.length
          return (
            <fieldset key={location} className="filter-zone">
              <legend className="filter-zone-legend">
                <label className="filter-option filter-zone-option">
                  <input
                    type="checkbox"
                    checked={allShown}
                    ref={(input) => {
                      if (input !== null) {
                        input.indeterminate = shownCount > 0 && !allShown
                      }
                    }}
                    onChange={() => onSetHidden(nms, allShown)}
                  />
                  <span className="filter-zone-name">{LOCATION_SHORT_LABELS[location]}</span>
                  <span className="filter-zone-count">
                    {shownCount}/{nms.length} shown
                  </span>
                </label>
              </legend>
              <ul className="filter-nms">
                {nms.map((nm) => {
                  const info = NOTORIOUS_MONSTERS[nm]
                  return (
                    <li key={nm}>
                      <label className="filter-option">
                        <input type="checkbox" checked={!hidden.has(nm)} onChange={() => onSetHidden([nm], !hidden.has(nm))} />
                        <span className="filter-nm-name">{info.shortName}</span>
                        <span className="filter-nm-meta">
                          {info.shortName !== info.name && `${info.name} · `}
                          {info.rareDrops.join(', ')}
                        </span>
                      </label>
                    </li>
                  )
                })}
              </ul>
            </fieldset>
          )
        })}

        <div className="filter-actions">
          <button type="button" className="btn" disabled={hiddenNms.length === 0} onClick={onShowAll}>
            Show all
          </button>
          <button type="button" className="btn btn-pop" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </dialog>
  )
}
