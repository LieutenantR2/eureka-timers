import type { NmStatus } from '../nms/index.ts'
import { LOCATION_LABELS, LOCATION_SHORT_LABELS, type Location } from '../weather/index.ts'
import { ConfirmButton } from './ConfirmButton.tsx'

interface ZoneResetBarProps {
  statuses: NmStatus[]
  onResetZone: (location: Location) => void
}

/** Zones that have tracked NMs, in the order they're unlocked (lowest NM level first). */
function getZones(statuses: NmStatus[]): Location[] {
  const byLevel = [...statuses].sort((a, b) => a.info.level - b.info.level)
  return [...new Set(byLevel.map((status) => status.info.location))]
}

/**
 * One button per zone that clears every NM timer in it, e.g. after the instance resets. Each asks
 * for confirmation, and is disabled while the zone has no running timers. Only zones with NMs shown
 * get a button.
 */
export function ZoneResetBar({ statuses, onResetZone }: ZoneResetBarProps) {
  const zones = getZones(statuses)
  if (zones.length === 0) {
    return null
  }

  return (
    <div className="zone-reset-bar">
      <span className="zone-reset-label">Reset zone timers</span>
      {zones.map((location) => {
        const label = LOCATION_SHORT_LABELS[location]
        const running = statuses.filter((status) => status.info.location === location && status.respawnAt !== null)
        return (
          <ConfirmButton
            key={location}
            className="btn-zone-reset"
            disabled={running.length === 0}
            prompt={`Reset all ${LOCATION_LABELS[location]} timers?`}
            confirmLabel={`Reset ${label}`}
            onConfirm={() => onResetZone(location)}
          >
            {label}
            {running.length > 0 && <span className="zone-reset-count">{running.length}</span>}
          </ConfirmButton>
        )
      })}
    </div>
  )
}
