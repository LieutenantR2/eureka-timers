import { useId } from 'react'
import { formatDuration, formatLocalDateTime, formatLocalTime } from '../format.ts'
import { getConditionBlocker, getConditionLabel, NM_RESPAWN_IN_SECONDS, type NmStatus } from '../nms/index.ts'
import { parseBoolean, useStoredState } from '../useStoredState.ts'
import { WEATHER_LABELS } from '../weather/index.ts'
import { ConditionTimeline } from './ConditionTimeline.tsx'
import { PopControl } from './PopControl.tsx'
import { MissedWindow } from './MissedWindow.tsx'
import { PoppedMark } from './PoppedMark.tsx'
import { RespawnMark } from './RespawnMark.tsx'

interface NmRowProps {
  status: NmStatus
  now: number
  onPop: (poppedAt: number) => void
  onReset: () => void
}

/** Whether the respawn timer will end before the spawn condition is met, so there's a further wait. */
function isConditionPendingAfterRespawn({ window, respawnAt }: NmStatus): boolean {
  return window !== null && respawnAt !== null && window.start > respawnAt
}

/** What the progress bar shows, for screen readers; on screen its colour says it. */
function getBarLabel(status: NmStatus): string {
  const { info, isOpen, window, blockedBy } = status
  if (isOpen) {
    return window?.end === Infinity ? 'Up' : 'Open'
  }
  const weather = info.spawnWeather === null ? null : WEATHER_LABELS[info.spawnWeather]
  switch (blockedBy) {
    case 'respawn':
      return isConditionPendingAfterRespawn(status) ? `Respawning, then waiting for ${weather ?? 'night'}` : 'Respawning'
    case 'weather':
      return `Waiting for ${weather}`
    case 'night':
      return 'Waiting for night'
    default:
      return ''
  }
}

/** The colour of the bar: open, respawning, or waiting on a spawn condition. */
function getBarTone({ isOpen, window, blockedBy }: NmStatus): string {
  if (isOpen) {
    return window?.end === Infinity ? 'tone-up' : 'tone-open'
  }
  return blockedBy === 'respawn' ? 'tone-respawn' : 'tone-waiting'
}

export function NmRow({ status, now, onPop, onReset }: NmRowProps) {
  const { info, isOpen, window, respawnAt, poppedAt, progress, respawnMark, missedWindows } = status
  const [expanded, setExpanded] = useStoredState(`eureka-timers.expanded.${status.nm}`, false, parseBoolean)
  const timelineId = useId()
  const percent = Math.floor(progress * 100)
  const isUpIndefinitely = isOpen && window?.end === Infinity
  const conditionLabel = getConditionLabel(info)
  const conditionActive = conditionLabel !== null && getConditionBlocker(info, now) === null
  // Only weather windows get a timeline: nights are always less than 2h apart, so it'd say the same thing every time.
  const hasTimeline = info.spawnWeather !== null

  return (
    <div className={`nm-row ${isOpen ? 'is-open' : 'is-closed'}`}>
      <div className="nm-name">
        <div className="nm-title">
          <span className="nm-short">{info.shortName}</span>
          {info.shortName !== info.name && <span className="nm-full">{info.name}</span>}
        </div>
        <div className="nm-meta">
          Lv {info.level}
          {info.rareDrops.length > 0 && ` · ${info.rareDrops.join(', ')}`}
        </div>
      </div>

      <div className="nm-conditions">
        {conditionLabel === null ? (
          <span className="chip chip-none">Any</span>
        ) : hasTimeline ? (
          <button
            type="button"
            className={`chip chip-toggle ${conditionActive ? 'chip-active' : ''}`}
            aria-expanded={expanded}
            aria-controls={timelineId}
            title={`Spawns only in ${conditionLabel}. Click for recent and upcoming ${conditionLabel}.`}
            onClick={() => setExpanded((value) => !value)}
          >
            {info.triggerMob.nightOnly && '☾ '}
            {info.spawnWeather === null ? conditionLabel : WEATHER_LABELS[info.spawnWeather]}
            <span className="chip-chevron" aria-hidden="true">
              {expanded ? '▴' : '▾'}
            </span>
          </button>
        ) : (
          <span
            className={`chip ${conditionActive ? 'chip-active' : ''}`}
            title={`${info.triggerMob.name} only appears at night (ET 19:00-06:00)`}
          >
            ☾ {conditionLabel}
          </span>
        )}
      </div>

      <div className="nm-timer">
        {window === null ? (
          <span className="timer-main">—</span>
        ) : isOpen ? (
          <>
            <span className="timer-main">{isUpIndefinitely ? 'Open' : `For ${formatDuration(window.end - now)}`}</span>
            {!isUpIndefinitely ? (
              <span className="timer-sub">until {formatLocalTime(window.end)}</span>
            ) : (
              // How long it's been up, when that's known: since the respawn timer ended.
              Number.isFinite(window.start) && (
                <span className="timer-sub" title={`Since ${formatLocalDateTime(window.start)}`}>
                  for {formatDuration(now - window.start)}
                </span>
              )
            )}
          </>
        ) : (
          <>
            <span className="timer-main">In {formatDuration(window.start - now)}</span>
            <span className="timer-sub">at {formatLocalTime(window.start)}</span>
          </>
        )}
      </div>

      <div className="nm-bar">
        <div
          className={`bar ${getBarTone(status)}`}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-label={`${info.name} window`}
          aria-valuetext={isUpIndefinitely ? getBarLabel(status) : `${getBarLabel(status)}, ${percent}%`}
        >
          {respawnMark !== null && (
            <span className="bar-respawn-part" style={{ width: `${respawnMark * 100}%` }} aria-hidden="true" />
          )}
          <div className="bar-fill" style={{ width: `${progress * 100}%` }} />
          {!isUpIndefinitely && <span className="bar-percent">{percent}%</span>}
        </div>
        {conditionLabel !== null &&
          missedWindows.map((missed) => <MissedWindow key={missed.start} window={missed} condition={conditionLabel} />)}
        {poppedAt !== null && <PoppedMark poppedAt={poppedAt} now={now} />}
        {respawnMark !== null && poppedAt !== null && (
          <RespawnMark respawnEnd={poppedAt + NM_RESPAWN_IN_SECONDS} position={respawnMark} now={now} />
        )}
        {respawnAt !== null && isConditionPendingAfterRespawn(status) && (
          <div className="respawn-note">Respawn timer ends in {formatDuration(respawnAt - now)}</div>
        )}
      </div>

      <div className="nm-actions">
        <PopControl
          name={info.shortName}
          isRespawning={respawnAt !== null}
          now={now}
          onPop={onPop}
          onReset={onReset}
        />
      </div>

      {hasTimeline && expanded && (
        <ConditionTimeline id={timelineId} nm={status.nm} info={info} poppedAt={status.poppedAt} now={now} />
      )}
    </div>
  )
}
