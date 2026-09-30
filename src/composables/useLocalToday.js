import { readonly, ref } from 'vue'
import { todayISO } from '../lib/date'

/**
 * A shared ref holding today's LOCAL date, refreshed as the clock rolls past
 * midnight so a tab left open overnight (and the "Today" nav link) stays
 * correct instead of continuing to point at yesterday.
 *
 * Module-level singleton: one timer for the whole app.
 */
const today = ref(todayISO())
const CHECK_INTERVAL_MS = 30_000

let timer = null

function startClock() {
  if (timer || typeof window === 'undefined') return
  timer = window.setInterval(() => {
    const now = todayISO()
    if (now !== today.value) today.value = now
  }, CHECK_INTERVAL_MS)
}

export function useLocalToday() {
  startClock()
  return readonly(today)
}
