export const COMPLETION_ALERT_MAX_AGE = 60_000
export const COMPLETION_ALERT_PREFERENCES = { sound: 'completionSound', notification: 'completionNotification' }
let audioContext

export async function unlockCompletionSound() {
  if (!globalThis.AudioContext) return false
  try {
    audioContext ??= new AudioContext()
    if (audioContext.state === 'suspended' || audioContext.state === 'interrupted') await audioContext.resume()
    return audioContext.state === 'running'
  } catch {
    return false
  }
}

function playSound() {
  if (audioContext?.state !== 'running') return
  const tone = audioContext.createOscillator()
  const gain = audioContext.createGain()
  const now = audioContext.currentTime
  tone.type = 'sine'
  tone.frequency.value = 660
  gain.gain.setValueAtTime(0.12, now)
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3)
  tone.connect(gain).connect(audioContext.destination)
  tone.start(now)
  tone.stop(now + 0.3)
}

async function deliverSound(receipt, claim) {
  if (!receipt.sound || receipt.claimed.sound || audioContext?.state !== 'running') return
  if (await claim(receipt.id, 'sound')) playSound()
}

async function deliverNotification(receipt, claim) {
  const Notification = globalThis.Notification
  if (!receipt.notification || receipt.claimed.notification || Notification?.permission !== 'granted') return
  const registration = await navigator.serviceWorker?.getRegistration()
  const useWorker = registration?.active && typeof registration.showNotification === 'function'
  if ((!useWorker && typeof Notification !== 'function') || !await claim(receipt.id, 'notification')) return
  const options = { body: 'Your timer finished.', tag: `overthinker-timer-${receipt.id}` }
  if (useWorker) {
    await registration.showNotification('Overthinker', options)
  } else {
    const notification = new Notification('Overthinker', options)
    notification.addEventListener?.('click', () => {
      window.focus()
      notification.close()
    })
  }
}

export async function deliverCompletionAlerts(receipt, claim) {
  if (!receipt || Date.now() - receipt.endedAt > COMPLETION_ALERT_MAX_AGE) return
  // A browser may interrupt either channel. The in-app completion notice is independent.
  await Promise.allSettled([deliverSound(receipt, claim), deliverNotification(receipt, claim)])
}
