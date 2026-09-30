/**
 * Local-calendar-date helpers.
 *
 * Every day key in this app is a LOCAL calendar date in `YYYY-MM-DD` form.
 * Never derive one with `new Date().toISOString().split('T')[0]` — that is the
 * UTC date, which is already "tomorrow" for anyone west of UTC in the evening.
 *
 * This module is intentionally dependency-free so it can be unit tested.
 */

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/** Format a Date as a local `YYYY-MM-DD` string. */
export function toISODate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Today's local date as `YYYY-MM-DD`. */
export function todayISO() {
  return toISODate(new Date())
}

/**
 * Parse a `YYYY-MM-DD` string into a Date at local midnight.
 * Returns null for malformed or impossible dates (e.g. `2026-02-30`).
 */
export function parseISODate(iso) {
  if (typeof iso !== 'string' || !ISO_DATE_RE.test(iso)) return null
  const [year, month, day] = iso.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  // Reject rollovers such as 2026-02-30 -> 2026-03-02
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null
  }
  return date
}

/** True when `iso` is a real calendar date in `YYYY-MM-DD` form. */
export function isValidISODate(iso) {
  return parseISODate(iso) !== null
}

/** Add (or subtract) whole days. Returns null for invalid input. */
export function addDays(iso, days) {
  const date = parseISODate(iso)
  if (!date) return null
  // setDate handles month/year rollover and DST without any UTC arithmetic.
  date.setDate(date.getDate() + Number(days))
  return toISODate(date)
}

/** Compare two ISO dates: -1 if a < b, 0 if equal, 1 if a > b. */
export function compareISO(a, b) {
  if (a === b) return 0
  return a < b ? -1 : 1
}

/** True when `iso` falls after `reference` (defaults to today, local). */
export function isFuture(iso, reference = todayISO()) {
  if (!isValidISODate(iso) || !isValidISODate(reference)) return false
  return compareISO(iso, reference) > 0
}

const DEFAULT_LOCALE = undefined // undefined => the browser's locale

function yearOf(iso) {
  const date = parseISODate(iso)
  return date ? date.getFullYear() : new Date().getFullYear()
}

/** Short date, e.g. "12 Aug" (adds the year when it is not the reference year). */
export function formatDay(iso, reference = todayISO(), locale = DEFAULT_LOCALE) {
  const date = parseISODate(iso)
  if (!date) return iso ?? ''
  const options = { day: 'numeric', month: 'short' }
  if (yearOf(iso) !== yearOf(reference)) options.year = 'numeric'
  return new Intl.DateTimeFormat(locale, options).format(date)
}

/** Weekday abbreviation, e.g. "Mon". */
export function formatWeekday(iso, locale = DEFAULT_LOCALE) {
  const date = parseISODate(iso)
  if (!date) return ''
  return new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(date)
}

/** Long date, e.g. "Tuesday, 12 August". */
export function formatFullDay(iso, reference = todayISO(), locale = DEFAULT_LOCALE) {
  const date = parseISODate(iso)
  if (!date) return iso ?? ''
  const options = { weekday: 'long', day: 'numeric', month: 'long' }
  if (yearOf(iso) !== yearOf(reference)) options.year = 'numeric'
  return new Intl.DateTimeFormat(locale, options).format(date)
}

/** "Today" / "Yesterday" / long date. */
export function relativeDayLabel(iso, today = todayISO()) {
  if (iso === today) return 'Today'
  if (iso === addDays(today, -1)) return 'Yesterday'
  return formatFullDay(iso, today)
}
