import type { NmStatus, NotoriousMonster } from '../nms/index.ts'
import { NmRow } from './NmRow.tsx'

interface NmSectionProps {
  title: string
  statuses: NmStatus[]
  now: number
  onPop: (nm: NotoriousMonster, poppedAt: number) => void
  onReset: (nm: NotoriousMonster) => void
}

/** A titled group of NM rows with column headers, e.g. "Open" or "Closed". */
export function NmSection({ title, statuses, now, onPop, onReset }: NmSectionProps) {
  if (statuses.length === 0) {
    return null
  }

  return (
    <section className="nm-section">
      <h2 className="section-title">{title}</h2>
      <div className="nm-header" aria-hidden="true">
        <span>Name</span>
        <span>Condition</span>
        <span>{title === 'Open' ? 'Open' : 'Opens'}</span>
        <span>Window</span>
        <span>Zone</span>
        <span />
      </div>
      <div className="nm-rows">
        {statuses.map((status) => (
          <NmRow
            key={status.nm}
            status={status}
            now={now}
            onPop={(poppedAt) => onPop(status.nm, poppedAt)}
            onReset={() => onReset(status.nm)}
          />
        ))}
      </div>
    </section>
  )
}
