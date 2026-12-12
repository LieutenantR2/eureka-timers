import { useId, useRef, useState } from 'react'
import { exportData, importData, parseData, summarizeData, type DataBundle } from '../dataTransfer.ts'
import { ConfirmButton } from './ConfirmButton.tsx'
import { Dialog } from './Dialog.tsx'

/** A button that opens a dialog for copying all saved data between browsers or devices. */
export function DataTransfer() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button type="button" className="btn" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        Transfer
      </button>
      {open && <TransferDialog onClose={() => setOpen(false)} />}
    </>
  )
}

type CopyState = { status: 'idle' } | { status: 'copied' } | { status: 'failed'; text: string }

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}

function describeBundle(bundle: DataBundle): string {
  const { popTimes, hiddenNms, notPoppedMarks } = summarizeData(bundle)
  const exported = new Date(bundle.exportedAt * 1000).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
  return `Exported ${exported}: ${plural(popTimes, 'POP time')}, ${plural(hiddenNms, 'hidden NM')}, ${plural(notPoppedMarks, '"not popped" mark')}.`
}

/**
 * Export copies everything saved here to the clipboard (or shows it to copy by hand if the browser
 * won't allow that). Import takes pasted text, says what it holds, and after a confirmation
 * merges it into what's saved here.
 */
function TransferDialog({ onClose }: { onClose: () => void }) {
  const [copy, setCopy] = useState<CopyState>({ status: 'idle' })
  const [pasted, setPasted] = useState('')
  const fallbackRef = useRef<HTMLTextAreaElement>(null)
  const pasteId = useId()
  const parsed = pasted.trim() === '' ? null : parseData(pasted)

  const copyToClipboard = async () => {
    const text = exportData()
    try {
      await navigator.clipboard.writeText(text)
      setCopy({ status: 'copied' })
    } catch {
      setCopy({ status: 'failed', text })
      requestAnimationFrame(() => fallbackRef.current?.select())
    }
  }

  return (
    <Dialog
      title="Transfer data"
      hint="Move your POP times, marks and settings to another browser or device: copy them here, then paste them there."
      onClose={onClose}
    >
      <section className="transfer-section">
        <h3 className="transfer-heading">Export</h3>
        <div className="transfer-row">
          <button type="button" className="btn" onClick={copyToClipboard}>
            Copy to clipboard
          </button>
          {copy.status === 'copied' && (
            <span className="transfer-status" role="status">
              Copied
            </span>
          )}
        </div>
        {copy.status === 'failed' && (
          <>
            <p className="transfer-message is-error" role="alert">
              The browser blocked the clipboard. Copy this text instead:
            </p>
            <textarea ref={fallbackRef} className="transfer-text" readOnly rows={3} value={copy.text} />
          </>
        )}
      </section>

      <section className="transfer-section">
        <h3 className="transfer-heading">
          <label htmlFor={pasteId}>Import</label>
        </h3>
        <textarea
          id={pasteId}
          className="transfer-text"
          rows={3}
          placeholder="Paste exported data here"
          spellCheck={false}
          value={pasted}
          aria-invalid={parsed?.ok === false}
          onChange={(event) => setPasted(event.target.value)}
        />
        {parsed !== null && (
          <p className={`transfer-message ${parsed.ok ? '' : 'is-error'}`} aria-live="polite">
            {parsed.ok ? describeBundle(parsed.bundle) : parsed.error}
          </p>
        )}
        <div className="transfer-row">
          <ConfirmButton
            className="btn-reset"
            disabled={parsed?.ok !== true}
            prompt="Merge the pasted data into what's saved here?"
            confirmLabel="Merge"
            onConfirm={() => {
              if (parsed?.ok) {
                importData(parsed.bundle)
                onClose()
              }
            }}
          >
            Merge into my data
          </ConfirmButton>
          <span className="transfer-note">Keeps what's only here; where both have a value, the pasted one wins.</span>
        </div>
      </section>

      <div className="dialog-actions">
        <button type="button" className="btn" onClick={onClose}>
          Close
        </button>
      </div>
    </Dialog>
  )
}
