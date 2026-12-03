import { useEffect, useState } from 'react'
import { localDate } from './data'

/** Today's local date (YYYY-MM-DD), updated when the app regains focus or passes midnight. */
export function useToday() {
  const [today, setToday] = useState(localDate)
  useEffect(() => {
    const update = () => setToday(localDate())
    const interval = window.setInterval(update, 30000)
    window.addEventListener('focus', update)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  return today
}
