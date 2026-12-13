import { useState } from 'react'
import { reviewLongSession } from '../utils/focusSessions.js'
import { formatDuration, MINUTE } from '../utils/timer.js'
import Modal, { dismissModal } from './Modal.jsx'

export default function SessionReview({ session, update, onClose, onSaved }) {
  const [minutes, setMinutes] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const recorded = session.originalElapsedMs ?? session.elapsedMs
  const max = Math.floor(recorded / MINUTE)

  async function apply(elapsedMs, message) {
    if (pending) return
    setPending(true)
    setError('')
    let stale = false
    const saved = await update(current => {
      const next = reviewLongSession(current, session, elapsedMs)
      stale = next === current
      return next
    })
    if (saved) onSaved(message)
    else setError(stale ? 'This session changed. Close and reopen it to review the latest version.' : 'The session could not be saved.')
    setPending(false)
  }

  return (
    <Modal title="Review long session" canClose={!pending} onClose={onClose}>
      <div className="form-stack">
        <p>Recorded focus time is {formatDuration(recorded)}.{session.originalElapsedMs != null && ` The current correction is ${formatDuration(session.elapsedMs)}.`}</p>
        {confirming ? <>
          <p>Delete this session and its timer events? Linked notes, thoughts, and check-ins will be kept.</p>
          <div className="modal-actions">
            <button className="button" type="button" onClick={() => { setConfirming(false); setError('') }} disabled={pending}>Back</button>
            <button className="button button-danger" type="button" onClick={() => apply(null, 'Session deleted.')} disabled={pending}>Delete session</button>
          </div>
        </> : <>
          <form className="form-stack" onSubmit={event => { event.preventDefault(); apply(Number(minutes) * MINUTE, 'Session time corrected.') }}>
            <label>Corrected focus minutes<input type="number" min="1" max={max} step="1" required value={minutes}
              onChange={event => setMinutes(event.target.value)} disabled={pending} /></label>
            <div className="data-actions">
              <button className="button button-primary" type="submit" disabled={pending || !minutes}>Save corrected time</button>
              {session.reviewedAt == null && <button className="button" type="button" disabled={pending}
                onClick={() => apply(session.elapsedMs, 'Session reviewed.')}>Keep recorded time</button>}
            </div>
          </form>
          <div className="modal-actions">
            <button className="button" type="button" onClick={dismissModal} disabled={pending}>Cancel</button>
            <button className="button button-danger" type="button" onClick={() => { setConfirming(true); setError('') }} disabled={pending}>Delete…</button>
          </div>
        </>}
        {error && <p className="form-message" role="alert">{error}</p>}
      </div>
    </Modal>
  )
}
