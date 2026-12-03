import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  addDays,
  compareISO,
  formatDay,
  formatFullDay,
  isFuture,
  isValidISODate,
  parseISODate,
  relativeDayLabel,
  toISODate,
  todayISO,
} from './date'

/**
 * These tests deliberately run in a non-UTC timezone. The bug this module
 * exists to prevent (`new Date().toISOString().split('T')[0]`) is invisible in
 * UTC, so the assertions below compare against the *local* calendar date and
 * prove the naive UTC approach would disagree.
 */
const ORIGINAL_TZ = process.env.TZ

beforeAll(() => {
  process.env.TZ = 'America/Los_Angeles'
})

afterAll(() => {
  process.env.TZ = ORIGINAL_TZ
})

describe('toISODate', () => {
  it('uses the local calendar date late in the evening', () => {
    const lateEvening = new Date(2026, 0, 1, 23, 30)
    expect(toISODate(lateEvening)).toBe('2026-01-01')
    // The UTC-based approach the app used to rely on gives the next day here.
    expect(lateEvening.toISOString().slice(0, 10)).toBe('2026-01-02')
  })

  it('uses the local calendar date late in the evening during DST', () => {
    const summerEvening = new Date(2026, 6, 4, 22, 45)
    expect(toISODate(summerEvening)).toBe('2026-07-04')
    expect(summerEvening.toISOString().slice(0, 10)).toBe('2026-07-05')
  })

  it('uses the local date just after local midnight', () => {
    expect(toISODate(new Date(2026, 5, 15, 0, 15))).toBe('2026-06-15')
  })

  it('zero-pads month and day', () => {
    expect(toISODate(new Date(2026, 0, 5, 12, 0))).toBe('2026-01-05')
  })

  it('agrees with todayISO()', () => {
    expect(todayISO()).toBe(toISODate(new Date()))
  })
})

describe('parseISODate', () => {
  it('parses to local midnight', () => {
    const parsed = parseISODate('2026-03-09')
    expect(parsed).toBeInstanceOf(Date)
    expect(parsed.getFullYear()).toBe(2026)
    expect(parsed.getMonth()).toBe(2)
    expect(parsed.getDate()).toBe(9)
    expect(parsed.getHours()).toBe(0)
  })

  it('rejects impossible and malformed dates', () => {
    expect(parseISODate('2026-02-30')).toBeNull()
    expect(parseISODate('2026-13-01')).toBeNull()
    expect(parseISODate('2026-00-10')).toBeNull()
    expect(parseISODate('2026-1-05')).toBeNull()
    expect(parseISODate('01-01-2026')).toBeNull()
    expect(parseISODate('not-a-date')).toBeNull()
    expect(parseISODate('')).toBeNull()
    expect(parseISODate(null)).toBeNull()
    expect(parseISODate(20260101)).toBeNull()
  })

  it('accepts a real leap day', () => {
    expect(isValidISODate('2024-02-29')).toBe(true)
    expect(isValidISODate('2026-02-29')).toBe(false)
  })
})

describe('addDays', () => {
  it('rolls over month and year boundaries', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('handles leap years', () => {
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29')
    expect(addDays('2024-02-29', 1)).toBe('2024-03-01')
  })

  it('crosses DST boundaries without drifting', () => {
    // US DST starts 2026-03-08 and ends 2026-11-01 in this timezone.
    expect(addDays('2026-03-07', 1)).toBe('2026-03-08')
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09')
    expect(addDays('2026-10-31', 1)).toBe('2026-11-01')
    expect(addDays('2026-11-01', 1)).toBe('2026-11-02')
    expect(addDays('2026-03-08', -1)).toBe('2026-03-07')
  })

  it('returns null for invalid input', () => {
    expect(addDays('nope', 1)).toBeNull()
    expect(addDays('2026-02-30', 1)).toBeNull()
  })
})

describe('compareISO and isFuture', () => {
  it('orders dates', () => {
    expect(compareISO('2026-01-01', '2026-01-02')).toBe(-1)
    expect(compareISO('2026-01-02', '2026-01-02')).toBe(0)
    expect(compareISO('2026-01-03', '2026-01-02')).toBe(1)
  })

  it('detects future dates but not today', () => {
    expect(isFuture('2026-01-02', '2026-01-01')).toBe(true)
    expect(isFuture('2026-01-01', '2026-01-01')).toBe(false)
    expect(isFuture('2025-12-31', '2026-01-01')).toBe(false)
    expect(isFuture('bad-date', '2026-01-01')).toBe(false)
  })
})

describe('formatting', () => {
  it('formats a short day and adds the year when it differs', () => {
    expect(formatDay('2026-01-02', '2026-06-01', 'en-GB')).toBe('2 Jan')
    expect(formatDay('2025-12-31', '2026-06-01', 'en-GB')).toBe('31 Dec 2025')
  })

  it('formats a full day', () => {
    // Asserted loosely: ICU's comma placement differs between Node versions.
    const formatted = formatFullDay('2026-01-02', '2026-06-01', 'en-GB')
    expect(formatted).toContain('Friday')
    expect(formatted).toContain('2 January')
  })

  it('labels today and yesterday', () => {
    expect(relativeDayLabel('2026-01-02', '2026-01-02')).toBe('Today')
    expect(relativeDayLabel('2026-01-01', '2026-01-02')).toBe('Yesterday')
    expect(relativeDayLabel('2025-12-25', '2026-01-02')).toContain('December')
  })

  it('returns the input for unparseable dates', () => {
    expect(formatDay('bad')).toBe('bad')
    expect(formatFullDay('bad')).toBe('bad')
  })
})
