import { useEffect, useState } from 'react'

export default function AppUpdateNotice({ hasReflectionDrafts }) {
  const [waiting, setWaiting] = useState(null)
  const [dismissed, setDismissed] = useState(null)

  useEffect(() => {
    const workers = navigator.serviceWorker
    if (!import.meta.env.PROD || !workers) return
    let active = true
    let cleanup
    workers.ready.then(registration => {
      if (!active) return
      let installing
      const check = () => setWaiting(workers.controller ? registration.waiting : null)
      const watch = () => {
        installing?.removeEventListener('statechange', check)
        installing = registration.installing
        installing?.addEventListener('statechange', check)
        check()
      }
      registration.addEventListener('updatefound', watch)
      workers.addEventListener('controllerchange', check)
      cleanup = () => {
        installing?.removeEventListener('statechange', check)
        registration.removeEventListener('updatefound', watch)
        workers.removeEventListener('controllerchange', check)
      }
      watch()
    }).catch(() => {})
    return () => { active = false; cleanup?.() }
  }, [])

  if (!waiting || waiting === dismissed) return null

  return (
    <div className="notice data-actions mb-4 motion-feedback">
      <div role="status">
        <strong>Overthinker update ready</strong>
        <p>{hasReflectionDrafts ? 'Save or discard your reflection drafts before closing. ' : 'Save any open work before closing. '}
          Close all Overthinker tabs and app windows, then reopen. Your timer state is saved.</p>
      </div>
      <button className="text-link" type="button" aria-label="Dismiss update notice" onClick={() => setDismissed(waiting)}>Dismiss</button>
    </div>
  )
}
