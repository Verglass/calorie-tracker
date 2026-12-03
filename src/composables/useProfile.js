import { computed, readonly, ref } from 'vue'
import { supabase } from '../supabase/client'
import { registerUserCacheReset, useAuth } from './useAuth'
import { DEFAULT_GOAL } from '../lib/calories'
import { errorMessage } from '../lib/errors'

const PROFILE_COLUMNS = 'id, daily_goal'

const profile = ref(null)
const loading = ref(false)
const error = ref('')
let inflight = null

registerUserCacheReset(() => {
  profile.value = null
  loading.value = false
  error.value = ''
  inflight = null
})

export function useProfile() {
  const { user } = useAuth()

  /**
   * Load (and cache) the signed-in user's profile.
   * Throws on failure so callers can surface a single error path.
   */
  async function load(force = false) {
    const id = user.value?.id
    if (!id) return null
    if (!force && profile.value?.id === id) return profile.value
    if (inflight) return inflight

    loading.value = true
    error.value = ''

    inflight = (async () => {
      try {
        const { data, error: err } = await supabase
          .from('profiles')
          .select(PROFILE_COLUMNS)
          .eq('id', id)
          .single()
        if (err) throw err
        profile.value = data
        return data
      } catch (e) {
        error.value = errorMessage(e, 'Failed to load your profile')
        throw e
      } finally {
        loading.value = false
        inflight = null
      }
    })()

    return inflight
  }

  /** Update the default goal used by days without an explicit override. */
  async function setDefaultGoal(goal) {
    const id = user.value?.id
    if (!id) throw new Error('You must be signed in.')
    const { data, error: err } = await supabase
      .from('profiles')
      .update({ daily_goal: goal })
      .eq('id', id)
      .select(PROFILE_COLUMNS)
      .single()
    if (err) throw err
    profile.value = data
    return data
  }

  const dailyGoal = computed(() => profile.value?.daily_goal ?? DEFAULT_GOAL)

  return {
    profile: readonly(profile),
    dailyGoal,
    loading: readonly(loading),
    error: readonly(error),
    load,
    setDefaultGoal,
  }
}
