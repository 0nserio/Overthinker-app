const FRESH_ALERT_MS = 60_000
let audioContext

export function unlockCompletionSound() {
  if (!globalThis.AudioContext) return
  try {
    audioContext ??= new AudioContext()
    if (audioContext.state === 'suspended') audioContext.resume().catch(() => {})
  } catch {
    // The in-app status remains available when audio is blocked.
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

export async function deliverCompletionAlert(receipt, now = Date.now()) {
  if (now - receipt.endedAt > FRESH_ALERT_MS) return
  if (receipt.sound) {
    try { playSound() } catch { /* The browser may suspend audio. */ }
  }
  if (!receipt.notification || globalThis.Notification?.permission !== 'granted') return

  const options = { body: 'Your timer finished.', tag: `overthinker-timer-${receipt.id}` }
  try {
    const registration = await navigator.serviceWorker?.getRegistration()
    if (registration?.active && registration.showNotification) {
      await registration.showNotification('Overthinker', options)
    } else {
      new Notification('Overthinker', options)
    }
  } catch {
    // The browser may restrict notifications, particularly on mobile.
  }
}
