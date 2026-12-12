import { type ReactNode, useEffect, useState } from 'react'

/** How long a confirmation stays up before it cancels itself. */
const CONFIRM_TIMEOUT_MS = 5000

interface ConfirmButtonProps {
  children: ReactNode
  className?: string
  disabled?: boolean
  /** Accessible description of what confirming does, e.g. "Reset King Arthro's timer?". */
  prompt: string
  /** Text on the confirm button. Defaults to "Confirm". */
  confirmLabel?: string
  onConfirm: () => void
}

/**
 * A button for destructive actions. The first click swaps it for Confirm and ✕; the action only
 * runs on Confirm. The confirmation cancels itself after 5 seconds, and keyboard focus lands on ✕
 * so a double press of Enter can't confirm by accident.
 */
export function ConfirmButton({
  children,
  className = '',
  disabled = false,
  prompt,
  confirmLabel = 'Confirm',
  onConfirm,
}: ConfirmButtonProps) {
  const [confirming, setConfirming] = useState(false)

  useEffect(() => {
    if (!confirming) {
      return
    }
    const id = setTimeout(() => setConfirming(false), CONFIRM_TIMEOUT_MS)
    return () => clearTimeout(id)
  }, [confirming])

  if (!confirming || disabled) {
    return (
      <button type="button" className={`btn ${className}`} disabled={disabled} onClick={() => setConfirming(true)}>
        {children}
      </button>
    )
  }

  return (
    <div className="confirm" role="group" aria-label={prompt}>
      <button
        type="button"
        className="btn btn-danger"
        onClick={() => {
          setConfirming(false)
          onConfirm()
        }}
      >
        {confirmLabel}
      </button>
      <button
        type="button"
        className="btn btn-cancel"
        onClick={() => setConfirming(false)}
        aria-label="Cancel"
        autoFocus
      >
        ✕
      </button>
    </div>
  )
}
