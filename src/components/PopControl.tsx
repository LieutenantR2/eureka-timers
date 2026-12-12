import { useCallback, useState } from 'react'
import { ConfirmButton } from './ConfirmButton.tsx'
import { PopPicker } from './PopPicker.tsx'

interface PopControlProps {
  name: string
  isRespawning: boolean
  now: number
  onPop: (poppedAt: number) => void
  onReset: () => void
}

/**
 * POP opens a picker for how much time is left on the NM, which sets when its respawn timer
 * started. While the timer runs, RESET takes its place and asks for confirmation before clearing it.
 */
export function PopControl({ name, isRespawning, now, onPop, onReset }: PopControlProps) {
  const [picking, setPicking] = useState(false)
  const closePicker = useCallback(() => setPicking(false), [])

  if (isRespawning) {
    return (
      <ConfirmButton className="btn-reset" prompt={`Reset ${name}'s timer?`} onConfirm={onReset}>
        Reset
      </ConfirmButton>
    )
  }

  return (
    <div className="pop-control">
      <button
        type="button"
        className="btn btn-pop"
        aria-haspopup="dialog"
        aria-expanded={picking}
        aria-label={`Mark ${name} as popped`}
        onClick={() => setPicking((value) => !value)}
      >
        Pop
      </button>
      {picking && (
        <PopPicker
          name={name}
          now={now}
          onClose={closePicker}
          onConfirm={(poppedAt) => {
            setPicking(false)
            onPop(poppedAt)
          }}
        />
      )}
    </div>
  )
}
