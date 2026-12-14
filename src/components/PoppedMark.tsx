import { formatLocalDateTime, formatTimeAgo } from '../format.ts'

interface PoppedMarkProps {
  poppedAt: number
  now: number
}

/** A skull at the start of the progress bar for an NM marked as popped; hovering shows when. */
export function PoppedMark({ poppedAt, now }: PoppedMarkProps) {
  const text = `Popped ${formatTimeAgo(now - poppedAt)}, ${formatLocalDateTime(poppedAt)}`
  return (
    <span className="popped-mark" role="img" aria-label={text}>
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <path
          fillRule="evenodd"
          d="M8 1.5C4.4 1.5 2 4 2 7c0 1.9.9 3.2 2 4v2.2c0 .5.4.8.8.8h6.4c.4 0 .8-.3.8-.8V11c1.1-.8 2-2.1 2-4 0-3-2.4-5.5-6-5.5zM4.1 7.3a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0zM8.9 7.3a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0zM8 9.4l-.9 1.5h1.8zM6.2 12.4h.7V14h-.7zM7.65 12.4h.7V14h-.7zM9.1 12.4h.7V14h-.7z"
        />
      </svg>
      <span className="hover-tooltip" aria-hidden="true">
        {text}
      </span>
    </span>
  )
}
