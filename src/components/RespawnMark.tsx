import { formatDurationMinutes, formatLocalDateTime, formatTimeAgo } from '../format.ts'

interface RespawnMarkProps {
  /** When the respawn timer ends. */
  respawnEnd: number
  /** 0-1, where along the bar it ends. */
  position: number
  now: number
}

/**
 * An arrow on the bottom edge of the progress bar where the respawn timer ends, for a wait that
 * continues for the spawn conditions after it; hovering shows when.
 */
export function RespawnMark({ respawnEnd, position, now }: RespawnMarkProps) {
  const when =
    respawnEnd > now ? `ends in ${formatDurationMinutes(respawnEnd - now)}` : `ended ${formatTimeAgo(now - respawnEnd)}`
  const text = `Respawn timer ${when}, ${formatLocalDateTime(respawnEnd)}`
  return (
    <span className="respawn-mark" style={{ left: `${position * 100}%` }} role="img" aria-label={text}>
      <svg viewBox="0 0 12 9" width="12" height="9" aria-hidden="true">
        <path d="M6 1L11 8H1z" />
      </svg>
      <span className="hover-tooltip" aria-hidden="true">
        {text}
      </span>
    </span>
  )
}
