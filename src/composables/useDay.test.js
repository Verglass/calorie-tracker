import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Stand-ins for the two modules `useDay` depends on:
 *  - `../supabase/client` becomes a chainable PostgREST-builder fake whose
 *    results are supplied per test, and which records every query.
 *  - `./useAuth` returns a signed-in user and records the cache resetters that
 *    the real module would run when the signed-in user changes.
 */
vi.mock('../supabase/client', () => {
  const operations = []
  let resolver = () => ({ data: null, error: null })

  function makeBuilder(table) {
    const operation = { table, action: 'select', filters: [], payload: null, options: null }
    operations.push(operation)

    const builder = {
      select: () => builder,
      order: () => builder,
      limit: () => builder,
      eq: (column, value) => {
        operation.filters.push({ column, value })
        return builder
      },
      gte: (column, value) => {
        operation.filters.push({ column, value, operator: 'gte' })
        return builder
      },
      lte: (column, value) => {
        operation.filters.push({ column, value, operator: 'lte' })
        return builder
      },
      insert: (payload) => {
        operation.action = 'insert'
        operation.payload = payload
        return builder
      },
      update: (payload) => {
        operation.action = 'update'
        operation.payload = payload
        return builder
      },
      upsert: (payload, options) => {
        operation.action = 'upsert'
        operation.payload = payload
        operation.options = options
        return builder
      },
      delete: () => {
        operation.action = 'delete'
        return builder
      },
      maybeSingle: () => Promise.resolve(resolver(operation)),
      single: () => Promise.resolve(resolver(operation)),
      then: (onFulfilled, onRejected) =>
        Promise.resolve(resolver(operation)).then(onFulfilled, onRejected),
    }

    return builder
  }

  return {
    supabase: { from: (table) => makeBuilder(table) },
    __supabaseMock: {
      operations,
      reset() {
        operations.length = 0
        resolver = () => ({ data: null, error: null })
      },
      setResolver(fn) {
        resolver = fn
      },
    },
  }
})

vi.mock('./useAuth', () => {
  const resetters = new Set()
  const user = { value: { id: 'user-1' } }

  return {
    useAuth: () => ({
      user,
      isAuthenticated: { value: true },
      ready: Promise.resolve(),
      signIn: async () => {},
      signUp: async () => {},
      signOut: async () => {},
    }),
    registerUserCacheReset: (reset) => resetters.add(reset),
    clearUserCaches: () => {
      for (const reset of resetters) reset()
    },
  }
})

import { __supabaseMock } from '../supabase/client'
import { todayISO } from '../lib/date'
import { clearUserCaches } from './useAuth'
import { useDay } from './useDay'

const coke = {
  id: 'f1',
  name: 'Coke',
  icon_url: null,
  calories: 140,
  calories_per_gram: null,
  is_archived: false,
}

const chicken = {
  id: 'f2',
  name: 'Chicken',
  icon_url: null,
  calories: null,
  calories_per_gram: 1.65,
  is_archived: false,
}

const PROFILE = { id: 'user-1', daily_goal: 2000 }

function makeEntry(overrides = {}) {
  return {
    id: 'e1',
    food_id: 'f1',
    date: '2026-01-02',
    quantity: 2,
    weight_grams: null,
    created_at: '2026-01-02T09:00:00.000Z',
    updated_at: '2026-01-02T09:00:00.000Z',
    foods: coke,
    ...overrides,
  }
}

/** `table:action` -> a result object or a `(operation) => result` function. */
let responses

function makeResolver() {
  return (operation) => {
    const handler = responses[`${operation.table}:${operation.action}`]
    if (handler === undefined) {
      throw new Error(`Unexpected query in test: ${operation.table}:${operation.action}`)
    }
    return typeof handler === 'function' ? handler(operation) : handler
  }
}

function operationsFor(table, action) {
  return __supabaseMock.operations.filter(
    (operation) => operation.table === table && operation.action === action,
  )
}

beforeEach(() => {
  // Drop the module-level day/profile caches so tests do not leak into each other.
  clearUserCaches()
  __supabaseMock.reset()
  responses = {}
  __supabaseMock.setResolver(makeResolver())
})

describe('useDay loading', () => {
  it('totals a day across both food types and uses the pinned goal', async () => {
    responses = {
      'entries:select': {
        data: [
          makeEntry(),
          makeEntry({ id: 'e2', food_id: 'f2', quantity: 1, weight_grams: 150, foods: chicken }),
        ],
        error: null,
      },
      'day_goals:select': { data: { goal: 1800 }, error: null },
      'profiles:select': { data: PROFILE, error: null },
    }

    const day = useDay('2026-01-02')
    await day.load()

    expect(day.total.value).toBe(528) // (2 x 140) + (150 x 1.65)
    expect(day.goal.value).toBe(1800)
    expect(day.goalIsOverride.value).toBe(true)
    expect(day.remaining.value).toBe(1800 - 528)
    expect(day.error.value).toBe('')
    expect(day.loaded.value).toBe(true)

    // The query is scoped to the requested date and the signed-in user.
    const filters = operationsFor('entries', 'select')[0].filters
    expect(filters).toContainEqual({ column: 'date', value: '2026-01-02' })
    expect(filters).toContainEqual({ column: 'user_id', value: 'user-1' })
  })

  it('falls back to the profile goal when the day has no override', async () => {
    responses = {
      'entries:select': { data: [], error: null },
      'day_goals:select': { data: null, error: null },
      'profiles:select': { data: { ...PROFILE, daily_goal: 2350 }, error: null },
    }

    const day = useDay('2026-01-03')
    await day.load()

    expect(day.goal.value).toBe(2350)
    expect(day.goalIsOverride.value).toBe(false)
    expect(day.total.value).toBe(0)
  })

  it('records a load failure in `error` instead of throwing', async () => {
    responses = {
      'entries:select': { data: null, error: new Error('network down') },
      'day_goals:select': { data: null, error: null },
      'profiles:select': { data: PROFILE, error: null },
    }

    const day = useDay('2026-01-04')
    await expect(day.load()).resolves.toBeUndefined()

    expect(day.error.value).toBe('network down')
    expect(day.loaded.value).toBe(false)
  })

  it('fetches a day only once', async () => {
    responses = {
      'entries:select': { data: [], error: null },
      'day_goals:select': { data: null, error: null },
      'profiles:select': { data: PROFILE, error: null },
    }

    const day = useDay('2026-01-05')
    await day.load()
    await day.load()
    await day.load()

    expect(operationsFor('entries', 'select')).toHaveLength(1)
  })
})

describe('useDay mutations', () => {
  it('appends an added entry to the day total', async () => {
    responses = {
      'entries:select': { data: [], error: null },
      'day_goals:select': { data: null, error: null },
      'profiles:select': { data: PROFILE, error: null },
      'entries:insert': (operation) => ({
        data: makeEntry({ ...operation.payload, id: 'e9', foods: coke }),
        error: null,
      }),
    }

    const day = useDay('2026-01-06')
    await day.load()
    await day.addEntry({ foodId: 'f1', quantity: 1, weightGrams: null })

    expect(day.entries.value).toHaveLength(1)
    expect(day.total.value).toBe(140)

    expect(operationsFor('entries', 'insert')[0].payload).toMatchObject({
      user_id: 'user-1',
      food_id: 'f1',
      date: '2026-01-06',
      quantity: 1,
      weight_grams: null,
    })
  })

  it('does not mark an unfetched day as loaded when an entry is added to it', async () => {
    responses = {
      'day_goals:select': { data: null, error: null },
      'profiles:select': { data: PROFILE, error: null },
      'entries:insert': (operation) => ({
        data: makeEntry({ ...operation.payload, id: 'e9', foods: coke }),
        error: null,
      }),
    }

    // Mirrors "duplicate to today" while the user is looking at a past day.
    const day = useDay('2026-01-07')
    await day.addEntry({ foodId: 'f1', quantity: 1, weightGrams: null })

    expect(day.entries.value).toHaveLength(1)
    // Deliberately still false, so opening this day performs a full fetch
    // rather than trusting this single appended row.
    expect(day.loaded.value).toBe(false)
  })

  it('moves an entry between cached days when its date changes', async () => {
    responses = {
      'entries:select': (operation) => {
        const date = operation.filters.find((filter) => filter.column === 'date')?.value
        const all = [makeEntry({ date: '2026-01-08' })]
        return { data: all.filter((entry) => entry.date === date), error: null }
      },
      'day_goals:select': { data: null, error: null },
      'profiles:select': { data: PROFILE, error: null },
      'entries:update': (operation) => ({
        data: { ...makeEntry(), ...operation.payload },
        error: null,
      }),
    }

    const source = useDay('2026-01-08')
    await source.load()
    const target = useDay('2026-01-09')
    await target.load()

    expect(source.entries.value).toHaveLength(1)
    expect(target.entries.value).toHaveLength(0)

    await source.updateEntry('e1', { date: '2026-01-09', quantity: 3 })

    expect(source.entries.value).toHaveLength(0)
    expect(target.entries.value).toHaveLength(1)
    expect(target.total.value).toBe(420)
  })

  it('returns the removed entry so the caller can offer an undo', async () => {
    responses = {
      'entries:select': { data: [makeEntry()], error: null },
      'day_goals:select': { data: null, error: null },
      'profiles:select': { data: PROFILE, error: null },
      'entries:delete': { data: null, error: null },
    }

    const day = useDay('2026-01-02')
    await day.load()

    const removed = await day.removeEntry('e1')

    expect(removed.id).toBe('e1')
    expect(day.entries.value).toHaveLength(0)
    expect(day.total.value).toBe(0)
    expect(operationsFor('entries', 'delete')[0].filters).toContainEqual({
      column: 'id',
      value: 'e1',
    })
  })

  it('surfaces a mutation failure to the caller', async () => {
    responses = {
      'entries:select': { data: [], error: null },
      'day_goals:select': { data: null, error: null },
      'profiles:select': { data: PROFILE, error: null },
      'entries:insert': { data: null, error: new Error('insert failed') },
    }

    const day = useDay('2026-01-10')
    await day.load()

    await expect(day.addEntry({ foodId: 'f1', quantity: 1 })).rejects.toThrow('insert failed')
    expect(day.entries.value).toHaveLength(0)
  })
})

describe('useDay goal handling', () => {
  it('pins a per-day override', async () => {
    responses = {
      'entries:select': { data: [], error: null },
      'day_goals:select': { data: null, error: null },
      'profiles:select': { data: PROFILE, error: null },
      'day_goals:upsert': { data: null, error: null },
    }

    const day = useDay('2026-01-11')
    await day.load()
    await day.setDayGoal('2026-01-11', 1750)

    expect(day.goal.value).toBe(1750)
    expect(day.goalIsOverride.value).toBe(true)

    const upsert = operationsFor('day_goals', 'upsert')[0]
    expect(upsert.payload).toEqual({ user_id: 'user-1', date: '2026-01-11', goal: 1750 })
    expect(upsert.options).toEqual({ onConflict: 'user_id,date' })
  })

  it('clears an override and falls back to the default goal', async () => {
    responses = {
      'entries:select': { data: [], error: null },
      'day_goals:select': { data: { goal: 1500 }, error: null },
      'profiles:select': { data: PROFILE, error: null },
      'day_goals:delete': { data: null, error: null },
    }

    const day = useDay('2026-01-12')
    await day.load()
    expect(day.goal.value).toBe(1500)

    await day.clearDayGoal('2026-01-12')

    expect(day.goal.value).toBe(2000)
    expect(day.goalIsOverride.value).toBe(false)
  })

  it('updates the profile default and pins today to it', async () => {
    responses = {
      'profiles:select': { data: PROFILE, error: null },
      'profiles:update': { data: { ...PROFILE, daily_goal: 1700 }, error: null },
      'day_goals:upsert': { data: null, error: null },
    }

    const day = useDay(todayISO())
    await day.setDefaultGoal(1700)

    expect(operationsFor('profiles', 'update')[0].payload).toEqual({ daily_goal: 1700 })

    const upsert = operationsFor('day_goals', 'upsert')[0]
    expect(upsert.payload).toEqual({ user_id: 'user-1', date: todayISO(), goal: 1700 })
  })
})
