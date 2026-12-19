import { useEffect } from 'react'
import { deliverCompletionAlerts, unlockCompletionSound } from '../services/completionAlerts.js'

export function useCompletionAlerts(service, soundEnabled, notificationsEnabled) {
  useEffect(() => {
    if (!soundEnabled && !notificationsEnabled) return
    let latest
    let active = true
    const deliver = () => {
      if (active) deliverCompletionAlerts(latest, (id, channel) => service.claimCompletionAlert(id, channel))
    }
    const stop = service.subscribeCompletion(receipt => {
      latest = receipt
      deliver()
    }, () => { latest = null })

    function activateAudio(event) {
      if (soundEnabled && event.isTrusted) unlockCompletionSound().then(ready => { if (ready) deliver() })
    }

    window.addEventListener('click', activateAudio)
    window.addEventListener('keydown', activateAudio)
    window.addEventListener('focus', deliver)
    document.addEventListener('visibilitychange', deliver)
    return () => {
      active = false
      stop()
      window.removeEventListener('click', activateAudio)
      window.removeEventListener('keydown', activateAudio)
      window.removeEventListener('focus', deliver)
      document.removeEventListener('visibilitychange', deliver)
    }
  }, [service, soundEnabled, notificationsEnabled])
}
