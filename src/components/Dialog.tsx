import { type MouseEvent, type ReactNode, useEffect, useId, useRef } from 'react'

interface DialogProps {
  title: string
  /** A line under the title explaining what the dialog is for. */
  hint?: ReactNode
  onClose: () => void
  children: ReactNode
}

/**
 * A modal dialog, open while it's rendered. It traps focus, and closes on Escape or a click on the
 * backdrop.
 */
export function Dialog({ title, hint, onClose, children }: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])

  // Only clicks on the backdrop land on the <dialog> itself; its content sits in the inner div.
  const closeOnBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === dialogRef.current) {
      onClose()
    }
  }

  return (
    <dialog ref={dialogRef} className="dialog" aria-labelledby={titleId} onClose={onClose} onClick={closeOnBackdrop}>
      <div className="dialog-body">
        <h2 id={titleId} className="dialog-title">
          {title}
        </h2>
        {hint !== undefined && <p className="dialog-hint">{hint}</p>}
        {children}
      </div>
    </dialog>
  )
}
