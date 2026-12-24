import { formatLocalTime } from '../format.ts'
import type { MissedWindow as MissedWindowInfo } from '../nms/index.ts'

const END_INSET_PX = 4

interface MissedWindowProps {
  window: MissedWindowInfo
  /** The spawn condition's name, e.g. `Blizzards`. */
  condition: string
}

/**
 * A spawn-condition window that came and went while the respawn timer was running, drawn as a
 * half-height bracket over its part of the progress bar; hovering shows when it was.
 */
export function MissedWindow({ window, condition }: MissedWindowProps) {
  const text = `${condition} ${formatLocalTime(window.start)} – ${formatLocalTime(window.end)}, during the respawn timer`
  // Kept clear of the bar's rounded ends.
  const startInset = window.from === 0 ? END_INSET_PX : 0
  const endInset = window.to === 1 ? END_INSET_PX : 0
  return (
    <span
      className="missed-window"
      style={{
        left: `calc(${window.from * 100}% + ${startInset}px)`,
        width: `calc(${(window.to - window.from) * 100}% - ${startInset + endInset}px)`,
      }}
      role="img"
      aria-label={text}
    >
      <span className="hover-tooltip" aria-hidden="true">
        {text}
      </span>
    </span>
  )
}
