import { getEztTimeFromSeconds } from './weather/index.ts'

const pad = (value: number) => String(value).padStart(2, '0')

/** A countdown such as `4:05` or `1:04:05`. Rounds up, so it reads `0:00` only once time is up. */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const secs = total % 60
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(secs)}` : `${minutes}:${pad(secs)}`
}

/** A duration to the nearest minute, such as `<1m`, `43m` or `2h 05m`. */
export function formatDurationMinutes(seconds: number): string {
  const totalMinutes = Math.round(Math.max(0, seconds) / 60)
  if (totalMinutes < 1) {
    return '<1m'
  }
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return hours > 0 ? `${hours}h ${pad(minutes)}m` : `${minutes}m`
}

/** Like `formatDurationMinutes`, but a day or more is shown in days and hours, e.g. `1d 3h` or `2d`. */
export function formatDurationDays(seconds: number): string {
  const totalHours = Math.floor(Math.max(0, seconds) / 3600)
  if (totalHours < 24) {
    return formatDurationMinutes(seconds)
  }
  const days = Math.floor(totalHours / 24)
  const hours = totalHours % 24
  return hours > 0 ? `${days}d ${hours}h` : `${days}d`
}

/** Local wall-clock time of a Unix timestamp, e.g. `14:32`. */
export function formatLocalTime(timestamp: number): string {
  return new Date(timestamp * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

/** Eorzea time of a Unix timestamp without the prefix, e.g. `19:00`. */
export function formatEorzeaClock(timestamp: number): string {
  const { hour, minute } = getEztTimeFromSeconds(timestamp)
  return `${pad(hour)}:${pad(minute)}`
}

/** Eorzea time of a Unix timestamp, e.g. `ET 19:00`. */
export function formatEorzeaTime(timestamp: number): string {
  return `ET ${formatEorzeaClock(timestamp)}`
}

/** How long ago, in the largest whole unit, e.g. `just now`, `1 minute ago` or `3 days ago`. */
export function formatTimeAgo(seconds: number): string {
  const units: [name: string, seconds: number][] = [
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ]
  for (const [name, length] of units) {
    const count = Math.floor(seconds / length)
    if (count >= 1) {
      return `${count} ${name}${count === 1 ? '' : 's'} ago`
    }
  }
  return 'just now'
}

/** Local date and time of a Unix timestamp, e.g. `12/10/2026 @ 5:59 AM`. */
export function formatLocalDateTime(timestamp: number): string {
  const date = new Date(timestamp * 1000)
  const day = date.toLocaleDateString([], { year: 'numeric', month: 'numeric', day: 'numeric' })
  const time = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  return `${day} @ ${time}`
}
