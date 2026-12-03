import { computed, isRef, reactive, ref } from 'vue'
import { supabase } from '../supabase/client'
import { registerUserCacheReset, useAuth } from './useAuth'
import { useProfile } from './useProfile'
import { DEFAULT_GOAL, sumCalories } from '../lib/calories'
import { isValidISODate, todayISO } from '../lib/date'
import { errorMessage } from '../lib/errors'

const ENTRY_COLUMNS = `
  id,
  food_id,
  date,
  quantity,
  weight_grams,
  created_at,
  updated_at,
  foods (id, name, icon_url, calories, calories_per_gram, is_archived)
`

/** One reactive state object per visited date, shared by every component. */
const dayStates = new Map()
const inflightByDate = new Map()

registerUserCacheReset(() => {
  dayStates.clear()
  inflightByDate.clear()
})

function sortEntries(entries) {
  return [...entries].sort((left, right) => {
    const a = left.created_at ?? ''
    const b = right.created_at ?? ''
    if (a === b) return String(left.id).localeCompare(String(right.id))
    return a < b ? -1 : 1
  })
}

function getState(date) {
  let state = dayStates.get(date)
  if (!state) {
    state = reactive({
      date,
      entries: [],
      goal: null,
      goalIsOverride: false,
      loading: false,
      error: '',
      loaded: false,
    })
    dayStates.set(date, state)
  }
  return state
}

/**
 * Everything the UI needs for one calendar day.
 *
 * A single fetch per date serves the summary, the picker and the entry list —
 * previously three components each ran their own query and re-fetched on
 * every mutation via a global `window` CustomEvent.
 *
 * @param {string|import('vue').Ref<string>} dateSource `YYYY-MM-DD`
 */
export function useDay(dateSource) {
  const dateRef = isRef(dateSource) ? dateSource : ref(dateSource)
  const { user } = useAuth()
  const profileApi = useProfile()

  const state = computed(() => getState(dateRef.value))

  const date = computed(() => dateRef.value)
  const entries = computed(() => state.value.entries)
  const total = computed(() => sumCalories(state.value.entries))
  const goal = computed(() => state.value.goal ?? profileApi.dailyGoal.value ?? DEFAULT_GOAL)
  const goalIsOverride = computed(() => state.value.goalIsOverride)
  const loading = computed(() => state.value.loading)
  const error = computed(() => state.value.error)
  const loaded = computed(() => state.value.loaded)
  const remaining = computed(() => goal.value - total.value)

  function requireUserId() {
    const id = user.value?.id
    if (!id) throw new Error('You must be signed in.')
    return id
  }

  /** Load the day. Errors land in `error`, which the view renders with a retry. */
  async function load(force = false) {
    const dateValue = dateRef.value
    const userId = user.value?.id
    if (!userId || !isValidISODate(dateValue)) return

    const current = getState(dateValue)
    if (current.loaded && !force) return
    if (inflightByDate.has(dateValue)) return inflightByDate.get(dateValue)

    current.loading = true
    current.error = ''

    const request = (async () => {
      try {
        const [entriesResult, goalResult, profile] = await Promise.all([
          supabase
            .from('entries')
            .select(ENTRY_COLUMNS)
            .eq('date', dateValue)
            .eq('user_id', userId)
            .order('created_at', { ascending: true }),
          supabase
            .from('day_goals')
            .select('goal')
            .eq('user_id', userId)
            .eq('date', dateValue)
            .maybeSingle(),
          profileApi.load().catch(() => null),
        ])

        if (entriesResult.error) throw entriesResult.error
        if (goalResult.error) throw goalResult.error
        if (!profile) throw new Error(profileApi.error.value || 'Failed to load your profile')

        current.entries = sortEntries(entriesResult.data ?? [])
        current.goalIsOverride = Boolean(goalResult.data)
        current.goal = goalResult.data?.goal ?? profile.daily_goal ?? DEFAULT_GOAL
        current.loaded = true
      } catch (e) {
        current.error = errorMessage(e, 'Failed to load this day')
      } finally {
        current.loading = false
        inflightByDate.delete(dateValue)
      }
    })()

    inflightByDate.set(dateValue, request)
    return request
  }

  function reload() {
    return load(true)
  }

  async function refreshGoal(dateValue) {
    const userId = user.value?.id
    if (!userId) return
    const { data, error: err } = await supabase
      .from('day_goals')
      .select('goal')
      .eq('user_id', userId)
      .eq('date', dateValue)
      .maybeSingle()
    if (err) {
      console.warn('Failed to refresh the day goal:', err)
      return
    }
    const target = getState(dateValue)
    target.goalIsOverride = Boolean(data)
    target.goal = data?.goal ?? profileApi.dailyGoal.value ?? DEFAULT_GOAL
  }

  /** Move a returned row into the right day cache (it may have changed date). */
  function applyEntryRow(row) {
    for (const current of dayStates.values()) {
      const index = current.entries.findIndex((entry) => entry.id === row.id)
      if (index !== -1) current.entries.splice(index, 1)
    }
    const target = getState(row.date)
    // As in addEntry: don't claim the destination day is fully loaded.
    target.entries = sortEntries([...target.entries, row])
  }

  function findEntry(id) {
    for (const current of dayStates.values()) {
      const entry = current.entries.find((item) => item.id === id)
      if (entry) return entry
    }
    return null
  }

  async function addEntry({ foodId, quantity = 1, weightGrams = null } = {}) {
    const userId = requireUserId()
    const dateValue = dateRef.value
    if (!isValidISODate(dateValue)) throw new Error('That date is not valid.')

    const current = getState(dateValue)
    const wasEmpty = current.entries.length === 0

    const { data, error: err } = await supabase
      .from('entries')
      .insert({
        user_id: userId,
        food_id: foodId,
        date: dateValue,
        quantity,
        weight_grams: weightGrams,
      })
      .select(ENTRY_COLUMNS)
      .single()
    if (err) throw err

    // NOTE: `loaded` is deliberately left alone. When the day has not been
    // fetched yet, keeping loaded=false makes the next load() pull the full
    // day instead of trusting this single appended row.
    current.entries = sortEntries([...current.entries, data])

    // The first entry of a day pins that day's goal via a DB trigger, so pull
    // the pinned value in rather than refetching the whole day.
    if (!current.goalIsOverride && wasEmpty) await refreshGoal(dateValue)

    return data
  }

  async function updateEntry(id, patch) {
    requireUserId()
    const { data, error: err } = await supabase
      .from('entries')
      .update(patch)
      .eq('id', id)
      .select(ENTRY_COLUMNS)
      .single()
    if (err) throw err
    applyEntryRow(data)
    return data
  }

  /** @returns the removed entry, so the caller can offer an undo. */
  async function removeEntry(id) {
    requireUserId()
    const removed = findEntry(id)
    const { error: err } = await supabase.from('entries').delete().eq('id', id)
    if (err) throw err
    for (const current of dayStates.values()) {
      const index = current.entries.findIndex((entry) => entry.id === id)
      if (index !== -1) current.entries.splice(index, 1)
    }
    return removed
  }

  async function restoreEntry(entry) {
    const userId = requireUserId()
    if (!entry) throw new Error('Nothing to restore.')
    const { data, error: err } = await supabase
      .from('entries')
      .insert({
        user_id: userId,
        food_id: entry.food_id,
        date: entry.date,
        quantity: entry.quantity,
        weight_grams: entry.weight_grams,
      })
      .select(ENTRY_COLUMNS)
      .single()
    if (err) throw err
    applyEntryRow(data)
    return data
  }

  async function upsertDayGoal(dateValue, value) {
    const userId = requireUserId()
    const { error: err } = await supabase
      .from('day_goals')
      .upsert({ user_id: userId, date: dateValue, goal: value }, { onConflict: 'user_id,date' })
    if (err) throw err
  }

  /**
   * Change the default goal. Today is pinned to the new value so the change is
   * visible immediately, while days with their own override keep their history.
   */
  async function setDefaultGoal(value) {
    requireUserId()
    await profileApi.setDefaultGoal(value)

    const today = todayISO()
    await upsertDayGoal(today, value)

    const todayState = getState(today)
    todayState.goal = value
    todayState.goalIsOverride = true

    for (const [dateKey, current] of dayStates) {
      if (dateKey !== today && !current.goalIsOverride) current.goal = value
    }
  }

  /** Pin this specific day to a goal. */
  async function setDayGoal(dateValue, value) {
    requireUserId()
    await upsertDayGoal(dateValue, value)
    const target = getState(dateValue)
    target.goal = value
    target.goalIsOverride = true
  }

  /** Drop this day's override so it follows the default goal again. */
  async function clearDayGoal(dateValue) {
    const userId = requireUserId()
    const { error: err } = await supabase
      .from('day_goals')
      .delete()
      .eq('user_id', userId)
      .eq('date', dateValue)
    if (err) throw err
    const target = getState(dateValue)
    target.goalIsOverride = false
    target.goal = profileApi.dailyGoal.value ?? DEFAULT_GOAL
  }

  return {
    date,
    entries,
    total,
    goal,
    goalIsOverride,
    remaining,
    loading,
    loaded,
    error,
    load,
    reload,
    addEntry,
    updateEntry,
    removeEntry,
    restoreEntry,
    setDefaultGoal,
    setDayGoal,
    clearDayGoal,
  }
}
