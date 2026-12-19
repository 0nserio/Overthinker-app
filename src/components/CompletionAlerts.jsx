import { useState } from 'react'
import { Bell } from 'lucide-react'
import { unlockCompletionSound } from '../services/completionAlerts.js'
import SectionCard from './SectionCard.jsx'

export default function CompletionAlerts({ preferences, updatePreferences }) {
  const [message, setMessage] = useState('')

  async function setNotifications(enabled) {
    setMessage('')
    if (enabled) {
      if (typeof globalThis.Notification?.requestPermission !== 'function') {
        setMessage('Browser notifications are unavailable here.')
        return
      }
      try {
        const permission = globalThis.Notification.permission === 'granted'
          ? 'granted' : await Notification.requestPermission()
        if (permission !== 'granted') {
          setMessage(permission === 'denied' ? 'Notifications are blocked in browser settings.' : 'Notification permission was not granted.')
          return
        }
      } catch {
        setMessage('The browser could not enable notifications.')
        return
      }
    }
    await updatePreferences({ completionNotification: enabled })
  }

  return (
    <SectionCard title="Timer alerts" icon={Bell}>
      <div className="form-stack">
        <label className="check-option">
          <input type="checkbox" name="completionSound" checked={preferences.completionSound} onChange={event => {
            const enabled = event.target.checked
            if (enabled) unlockCompletionSound()
            updatePreferences({ completionSound: enabled })
          }} />
          Play a completion sound
        </label>
        <label className="check-option">
          <input type="checkbox" name="completionNotification" checked={preferences.completionNotification}
            onChange={event => setNotifications(event.target.checked)} />
          Send a browser notification
        </label>
        <p className="muted">After opening or reloading Overthinker, click, tap, or press a key in the app to enable sound. Your browser can pause sound and notifications when the app is suspended or closed.</p>
        <p className="check-in-status" role="status">{message}</p>
      </div>
    </SectionCard>
  )
}
