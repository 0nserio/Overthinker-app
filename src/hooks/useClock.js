import { useEffect, useState } from 'react'
import { finishTimer } from '../utils/timer.js'

export function useClock(interval, enabled = true) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!enabled) return
    const tick = () => setNow(Date.now())
    tick()
    const id = window.setInterval(tick, interval)
    window.addEventListener('focus', tick)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('focus', tick)
    }
  }, [interval, enabled])
  return now
}

export function useTimerCompletion(timer, update) {
  const timerId = timer?.id
  const endsAt = timer?.endsAt

  useEffect(() => {
    if (!endsAt) return
    let timeout
    const finish = () => {
      window.clearTimeout(timeout)
      const now = Date.now()
      if (now >= endsAt) update(data => finishTimer(data, timerId, now))
      else timeout = window.setTimeout(finish, endsAt - now)
    }
    finish()
    document.addEventListener('visibilitychange', finish)
    return () => {
      window.clearTimeout(timeout)
      document.removeEventListener('visibilitychange', finish)
    }
  }, [timerId, endsAt, update])
}
