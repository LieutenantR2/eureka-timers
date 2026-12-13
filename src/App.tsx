import { DataTransfer } from './components/DataTransfer.tsx'
import { NmSection } from './components/NmSection.tsx'
import { RowFilter } from './components/RowFilter.tsx'
import { SoundControls } from './components/SoundControls.tsx'
import { TrackerImport } from './components/TrackerImport.tsx'
import { ZoneResetBar } from './components/ZoneResetBar.tsx'
import { formatDuration, formatEorzeaTime } from './format.ts'
import {
  ALL_NOTORIOUS_MONSTERS,
  compareNmStatus,
  getNextDayNightChange,
  getNmStatus,
  getNotoriousMonstersInLocation,
  isNight,
  type NotoriousMonster,
  useHiddenNms,
  usePopTimes,
} from './nms/index.ts'
import { useNow } from './useNow.ts'
import { useSoundAlerts } from './useSoundAlerts.ts'
import './App.css'

function App() {
  const now = useNow()
  const { popTimes, pop, reset, resetMany } = usePopTimes()
  const { hiddenNms, setHidden, showAll } = useHiddenNms()

  const statuses = ALL_NOTORIOUS_MONSTERS.filter((nm) => !hiddenNms.includes(nm))
    .map((nm) => getNmStatus(nm, now, popTimes[nm] ?? null))
    .sort(compareNmStatus)
  const night = isNight(now)
  const sound = useSoundAlerts(statuses, now)

  return (
    <main className="app">
      <header className="app-header">
        <h1>Eureka Rare Drop Timers</h1>
        <div className="clock">
          <span className="clock-et">{formatEorzeaTime(now)}</span>
          <span className="clock-cycle">
            {night ? '☾ Night' : '☀ Day'} · {night ? 'day' : 'night'} in{' '}
            {formatDuration(getNextDayNightChange(now) - now)}
          </span>
          <SoundControls sound={sound} />
        </div>
      </header>

      <div className="toolbar">
        <ZoneResetBar
          statuses={statuses}
          onResetZone={(location) => resetMany(getNotoriousMonstersInLocation(location))}
        />
        <div className="toolbar-actions">
          {/* Importing relies on the dev server relaying the tracker's socket, so it's local-only. */}
          {import.meta.env.DEV && (
            <TrackerImport
              popTimes={popTimes}
              now={now}
              onImport={(times) => {
                for (const [nm, poppedAt] of Object.entries(times)) {
                  pop(Number(nm) as NotoriousMonster, poppedAt)
                }
              }}
            />
          )}
          <DataTransfer />
          <RowFilter hiddenNms={hiddenNms} onSetHidden={setHidden} onShowAll={showAll} />
        </div>
      </div>

      {statuses.length === 0 && (
        <p className="empty-state">Every NM is hidden. Use Show / hide to bring some back.</p>
      )}

      <NmSection
        title="Open"
        statuses={statuses.filter((status) => status.isOpen)}
        now={now}
        onPop={pop}
        onReset={reset}
      />
      <NmSection
        title="Closed"
        statuses={statuses.filter((status) => !status.isOpen)}
        now={now}
        onPop={pop}
        onReset={reset}
      />

      <footer className="app-footer">
        FINAL FANTASY is a registered trademark of Square Enix Holdings Co., Ltd. &copy; SQUARE ENIX
      </footer>
    </main>
  )
}

export default App
