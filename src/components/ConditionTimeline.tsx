import { useState } from 'react'
import { formatDurationDays, formatDurationMinutes, formatLocalTime } from '../format.ts'
import {
  getConditionLabel,
  getConditionTimeline,
  getRespawnRisk,
  NM_RESPAWN_IN_SECONDS,
  type NotoriousMonster,
  type NotoriousMonsterInfo,
  type RespawnRisk,
  type TimeWindow,
  useNotPoppedWindows,
} from '../nms/index.ts'

/** Past windows shown in the list. */
const VISIBLE_PAST = 2
/** Past windows loaded, so ones marked "not popped" can be skipped when comparing. */
const PAST_FOR_COMPARISON = 5
/** Upcoming windows shown at first, and how many more each "Show more" adds. */
const UPCOMING_STEP = 3
/** The most upcoming windows "Show more" goes up to. */
const UPCOMING_MAX = 15
/** How far a pop time may fall outside a window and still count as a pop in it, allowing for rough estimates. */
const POP_MATCH_TOLERANCE_IN_SECONDS = 5 * 60

interface ConditionTimelineProps {
  id: string
  nm: NotoriousMonster
  info: NotoriousMonsterInfo
  /** When the NM was last marked as popped, if it has been. */
  poppedAt: number | null
  now: number
}

type EntryKind = 'past' | 'current' | 'upcoming'

/** The first column of an entry: a symbol plus what it means, for screen readers and tooltips. */
interface EntryLabel {
  symbol: string
  description: string
}

/**
 * What a window's spawnability is judged against: a recorded pop, or, without one, the assumption
 * that the NM popped at some point in an earlier window.
 */
type Comparison =
  | { kind: 'known'; poppedAt: number }
  | {
      kind: 'assumed'
      /** When the NM could have popped. */
      popRange: TimeWindow
      /** How to refer to the earlier window in a sentence, e.g. `last Blizzards` or `in the 9:56 PM Blizzards`. */
      phrase: string
    }

function getPopRange(comparison: Comparison): TimeWindow {
  return comparison.kind === 'known' ? { start: comparison.poppedAt, end: comparison.poppedAt } : comparison.popRange
}

interface TimelineEntryProps {
  kind: EntryKind
  label: EntryLabel
  window: TimeWindow
  comparison: Comparison | null
  /** When the window is, e.g. `in 38m` or `1h 10m later`. */
  relativeText: string
  /** The recorded pop time, if the NM popped in this window. */
  poppedHere: number | null
  now: number
  /**
   * For past windows and the one in progress: whether it's marked as not popped (for the one in
   * progress, "blocked": it can't or won't pop this time), and how to toggle that.
   */
  notPopped?: boolean
  onToggleNotPopped?: () => void
  /**
   * What `comparison` would be without the recorded pop, in case the instance was reset after it
   * and the NM popped again unnoticed. Shown when its verdict differs.
   */
  resetComparison?: Comparison | null
}

/** ↑ for past windows and ↓ for upcoming ones; the description says how many steps away it is. */
function getStepLabel(direction: 'past' | 'upcoming', distance: number): EntryLabel {
  const symbol = direction === 'past' ? '↑' : '↓'
  if (direction === 'past') {
    return { symbol, description: distance === 1 ? 'Last window' : `${distance} windows ago` }
  }
  return { symbol, description: distance === 1 ? 'Next window' : `${distance} windows ahead` }
}

const NOW_LABEL: EntryLabel = { symbol: 'Now', description: 'Current window' }

const RISK_BADGES: Record<RespawnRisk, string> = {
  clear: 'Clear',
  partial: 'At risk',
  blocked: 'Blocked',
}

/** A known pop leaves no doubt: a window it cuts into still spawns the NM for certain, just later on. */
function getVerdict(risk: RespawnRisk, comparison: Comparison): RespawnRisk {
  return comparison.kind === 'known' && risk === 'partial' ? 'clear' : risk
}

/** Explains whether the earlier pop (recorded or assumed) stops the NM spawning in this window. */
function getRiskText(window: TimeWindow, comparison: Comparison): string {
  const { risk, certainFrom } = getRespawnRisk(window, getPopRange(comparison))
  if (risk === 'clear') {
    return 'Guaranteed spawnable'
  }
  if (comparison.kind === 'known') {
    return risk === 'partial'
      ? `Guaranteed spawnable from ${formatLocalTime(certainFrom)}`
      : `Popped at ${formatLocalTime(comparison.poppedAt)}, so it can't be back in time unless the instance is reset`
  }
  const { phrase } = comparison
  if (risk === 'blocked') {
    return `If it popped ${phrase}, it can't be back in time`
  }
  return certainFrom < window.end
    ? `If it popped ${phrase}, it's only sure to be back from ${formatLocalTime(certainFrom)}`
    : `If it popped late ${phrase}, it may not be back in time`
}

/**
 * When the window is: relative to now for the past, current and next windows; after the next one,
 * how long after the previous window's start it begins (e.g. `1h 10m later`).
 */
function getRelativeText(kind: EntryKind, window: TimeWindow, now: number, previous: TimeWindow | null): string {
  switch (kind) {
    case 'past':
      return `ended ${formatDurationMinutes(now - window.end)} ago`
    case 'current':
      return `ends in ${formatDurationMinutes(window.end - now)}`
    case 'upcoming':
      return previous === null
        ? `in ${formatDurationDays(window.start - now)}`
        : `${formatDurationDays(window.start - previous.start)} later`
  }
}

interface RiskBarProps {
  window: TimeWindow
  comparison: Comparison
  /** Where "now" falls, for the window in progress. */
  now: number | null
  className?: string
}

/**
 * The window drawn from start to end, coloured by what the earlier pop means: red until it could
 * be back at the earliest, orange while it depends on when it popped, green once it's back for
 * certain. A recorded pop leaves no orange part.
 */
function RiskBar({ window, comparison, now, className = '' }: RiskBarProps) {
  const length = window.end - window.start
  const percentOf = (t: number) => (Math.min(window.end, Math.max(window.start, t)) - window.start) / length * 100

  const { earliestBack, certainFrom } = getRespawnRisk(window, getPopRange(comparison))
  const blockedUntil = percentOf(earliestBack)
  const partialUntil = percentOf(certainFrom)
  const title = [
    blockedUntil > 0 && `Blocked until ${formatLocalTime(Math.min(earliestBack, window.end))}`,
    partialUntil > blockedUntil && `At risk until ${formatLocalTime(Math.min(certainFrom, window.end))}`,
    partialUntil < 100 && `Clear from ${formatLocalTime(Math.max(certainFrom, window.start))}`,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <span className={`risk-bar ${className}`} title={title} aria-hidden="true">
      <span className="risk-segment risk-blocked" style={{ width: `${blockedUntil}%` }} />
      <span className="risk-segment risk-partial" style={{ width: `${partialUntil - blockedUntil}%` }} />
      <span className="risk-segment risk-clear" style={{ width: `${100 - partialUntil}%` }} />
      {now !== null && <span className="risk-now" style={{ left: `${percentOf(now)}%` }} />}
    </span>
  )
}

function TimelineEntry({
  kind,
  label,
  window,
  comparison,
  relativeText,
  poppedHere,
  now,
  notPopped = false,
  onToggleNotPopped,
  resetComparison = null,
}: TimelineEntryProps) {
  // Spawnability only matters for windows that haven't finished yet, and not for the one it popped in.
  const riskComparison = kind !== 'past' && poppedHere === null ? comparison : null
  const verdictFor = (c: Comparison) => getVerdict(getRespawnRisk(window, getPopRange(c)).risk, c)
  const risk = riskComparison === null ? null : verdictFor(riskComparison)
  const resetRisk = riskComparison === null || resetComparison === null ? null : verdictFor(resetComparison)
  const showReset = resetComparison !== null && resetRisk !== null && resetRisk !== risk

  return (
    <li className={`timeline-entry timeline-${kind} ${notPopped && kind === 'past' ? 'is-not-popped' : ''}`}>
      <span
        className={`timeline-label ${kind === 'current' ? '' : 'timeline-arrow'}`}
        title={label.description}
        aria-label={label.description}
      >
        {label.symbol}
      </span>
      <span className="timeline-local">
        {formatLocalTime(window.start)} – {formatLocalTime(window.end)}
      </span>
      <span className="timeline-length">
        {Number.isFinite(window.end) && (
          <span title="How long the window lasts">
            <svg className="timeline-length-icon" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
              <circle cx="8" cy="8" r="6.5" />
              <path d="M8 4.2V8l2.6 1.6" />
            </svg>
            <span className="visually-hidden">lasts </span>
            {formatDurationMinutes(window.end - window.start)}
          </span>
        )}
      </span>
      <span className="timeline-relative">{relativeText}</span>
      {riskComparison !== null ? (
        <RiskBar
          window={window}
          comparison={riskComparison}
          now={kind === 'current' ? now : null}
          className="timeline-main-bar"
        />
      ) : (
        <span aria-hidden="true" />
      )}
      <span className="timeline-risk">
        {poppedHere !== null ? (
          <>
            <span className="risk-badge risk-popped">Popped</span>
            <span className="risk-text">Popped at {formatLocalTime(poppedHere)}</span>
          </>
        ) : (
          riskComparison !== null &&
          risk !== null && (
            <>
              <span className={`risk-badge risk-${risk}`}>{RISK_BADGES[risk]}</span>
              <span className="risk-text">{getRiskText(window, riskComparison)}</span>
            </>
          )
        )}
        {onToggleNotPopped !== undefined && poppedHere === null && (
          <button
            type="button"
            className={`not-popped-toggle ${notPopped ? 'is-active' : ''}`}
            aria-pressed={notPopped}
            title={
              kind === 'current'
                ? notPopped
                  ? 'Marked as blocked: later windows ignore this one, and it shows as not popped once it ends. Click to undo.'
                  : "Mark this window as blocked (it won't pop this time), so later windows don't count it"
                : notPopped
                  ? 'Marked as not popped: later windows ignore it. Click to undo.'
                  : "Mark this window as not popped, so later windows don't count it"
            }
            onClick={onToggleNotPopped}
          >
            {kind === 'current'
              ? notPopped
                ? '✓ Blocked'
                : 'Mark blocked'
              : notPopped
                ? '✓ Not popped'
                : 'Mark not popped'}
          </button>
        )}
      </span>
      {showReset && (
        <>
          <span
            className="timeline-reset-label"
            title="If the instance was reset after the recorded pop, it may have popped again since"
          >
            Instance reset?
          </span>
          <RiskBar window={window} comparison={resetComparison} now={kind === 'current' ? now : null} />
          <span className="timeline-risk timeline-reset-risk">
            <span className={`risk-badge risk-${resetRisk}`}>{RISK_BADGES[resetRisk]}</span>
            <span className="risk-text">{getRiskText(window, resetComparison)}</span>
          </span>
        </>
      )}
    </li>
  )
}

/**
 * The NM's last two spawn-weather windows, the current one (highlighted), and the next three, with
 * "Show more" adding three at a time up to 15 (back to three when the timeline is collapsed). Each
 * current or upcoming window is judged against the one before it: back-to-back windows less than
 * 2h apart can't both spawn the NM. Without better information, it assumes the NM popped in the
 * window before, which flags windows it may be blocked in if someone killed it unnoticed. A
 * recorded pop in one of these windows replaces that guess with the actual respawn time; where
 * ignoring it would change the verdict, an "Instance reset?" line shows that verdict too. Past
 * windows can be marked "not popped", and the one in progress "blocked" (the same mark, shown as
 * not popped once it ends), so later windows are judged against the one before instead.
 */
export function ConditionTimeline({ id, nm, info, poppedAt, now }: ConditionTimelineProps) {
  const { notPoppedStarts, toggleNotPopped } = useNotPoppedWindows(nm)
  const [upcomingCount, setUpcomingCount] = useState(UPCOMING_STEP)
  const timeline = getConditionTimeline(info, now, PAST_FOR_COMPARISON, upcomingCount)
  const condition = getConditionLabel(info)
  if (timeline === null || condition === null) {
    return null
  }
  const { current, upcoming } = timeline
  const past = timeline.past.slice(-VISIBLE_PAST)
  const notPopped = new Set(notPoppedStarts)

  // Every window in order, including hidden older ones, so each can be compared with the ones before it.
  const sequence = [...timeline.past, current, ...upcoming].filter((window) => window !== null)
  const popIndex =
    poppedAt === null
      ? -1
      : sequence.findIndex(
          ({ start, end }) =>
            poppedAt >= start - POP_MATCH_TOLERANCE_IN_SECONDS && poppedAt <= end + POP_MATCH_TOLERANCE_IN_SECONDS,
        )
  const popTime = popIndex === -1 ? null : poppedAt
  const respawnEnd = popTime === null ? null : popTime + NM_RESPAWN_IN_SECONDS

  /**
   * What the window at `index` is judged against: the recorded pop if it's the nearest, otherwise
   * the latest earlier window the NM could have popped in. Windows marked not popped are skipped,
   * and so are windows the recorded pop's respawn timer covers entirely; one it covers partly
   * only counts from when the timer ends. Without `usePop`, the recorded pop is ignored, as if the
   * instance had been reset since.
   */
  const comparisonFor = (index: number, usePop = true): Comparison | null => {
    for (let i = index - 1; i >= 0; i--) {
      if (usePop && i === popIndex && popTime !== null) {
        return { kind: 'known', poppedAt: popTime }
      }
      const earlier = sequence[i]
      if (notPopped.has(earlier.start)) {
        continue
      }
      const start =
        usePop && respawnEnd !== null && i > popIndex ? Math.max(earlier.start, respawnEnd) : earlier.start
      if (start >= earlier.end) {
        continue
      }
      const phrase = i === index - 1 ? `last ${condition}` : `in the ${formatLocalTime(earlier.start)} ${condition}`
      return { kind: 'assumed', popRange: { start, end: earlier.end }, phrase }
    }
    return null
  }

  /** `previousUpcoming`: for upcoming windows after the next one, the upcoming window before it. */
  const entry = (kind: EntryKind, label: EntryLabel, window: TimeWindow, previousUpcoming: TimeWindow | null = null) => {
    const index = sequence.indexOf(window)
    return (
      <TimelineEntry
        key={window.start}
        kind={kind}
        label={label}
        window={window}
        comparison={kind === 'past' ? null : comparisonFor(index)}
        relativeText={getRelativeText(kind, window, now, previousUpcoming)}
        poppedHere={index === popIndex ? popTime : null}
        now={now}
        notPopped={notPopped.has(window.start)}
        onToggleNotPopped={kind !== 'upcoming' ? () => toggleNotPopped(window.start) : undefined}
        resetComparison={kind === 'past' || popIndex === -1 ? null : comparisonFor(index, false)}
      />
    )
  }

  return (
    <div className="timeline" id={id}>
      <div className="timeline-title">Recent and upcoming {condition}</div>
      <ol className="timeline-list">
        {past.map((window, index) => entry('past', getStepLabel('past', past.length - index), window))}
        {current !== null ? (
          entry('current', NOW_LABEL, current)
        ) : (
          <li className="timeline-entry timeline-now">
            <span className="timeline-label" title={NOW_LABEL.description} aria-label={NOW_LABEL.description}>
              {NOW_LABEL.symbol}
            </span>
            <span className="timeline-none">No {condition} right now</span>
          </li>
        )}
        {upcoming.map((window, index) =>
          entry('upcoming', getStepLabel('upcoming', index + 1), window, upcoming[index - 1] ?? null),
        )}
      </ol>
      {/* Fewer windows than asked for means the search ran out, so there are no more to show. */}
      {upcoming.length === upcomingCount && upcomingCount < UPCOMING_MAX && (
        <button
          type="button"
          className="timeline-more"
          onClick={() => setUpcomingCount((count) => Math.min(UPCOMING_MAX, count + UPCOMING_STEP))}
        >
          Show {Math.min(UPCOMING_STEP, UPCOMING_MAX - upcomingCount)} more
        </button>
      )}
    </div>
  )
}
