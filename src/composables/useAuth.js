import { readonly, ref } from 'vue'
import { supabase } from '../supabase/client'

const user = ref(null)
const isAuthenticated = ref(false)

/**
 * Resolves once the initial auth state is known.
 *
 * `supabase.auth.getSession()` reads local storage and always settles, so no
 * artificial timeout is needed — the old implementation polled every 50 ms and
 * gave up after 5 s, which could bounce a valid session to the login screen.
 */
let resolveReady
const ready = new Promise((resolve) => {
  resolveReady = resolve
})
let readySettled = false

function markReady() {
  if (readySettled) return
  readySettled = true
  resolveReady()
}

/**
 * Caches registered by other composables. Cleared whenever the signed-in user
 * changes, so one account's data cannot leak into the next session in the same
 * browser tab.
 */
const cacheResetters = new Set()

export function registerUserCacheReset(reset) {
  cacheResetters.add(reset)
}

export function clearUserCaches() {
  for (const reset of cacheResetters) {
    try {
      reset()
    } catch (error) {
      console.warn('Failed to reset a user cache:', error)
    }
  }
}

function applySession(session) {
  const nextUser = session?.user ?? null
  if ((nextUser?.id ?? null) !== (user.value?.id ?? null)) {
    clearUserCaches()
  }
  user.value = nextUser
  isAuthenticated.value = Boolean(nextUser)
}

async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  applySession(data.session)
  return data
}

async function signOut() {
  const { error } = await supabase.auth.signOut()
  // Supabase clears the local session even when the network call fails, so
  // reflect that locally either way.
  applySession(null)
  if (error) throw error
}

// Fires INITIAL_SESSION on subscribe, and later for every auth change.
supabase.auth.onAuthStateChange((_event, session) => {
  applySession(session)
  markReady()
})

// Restore an existing session on load.
;(async () => {
  try {
    const { data, error } = await supabase.auth.getSession()
    if (error) throw error
    applySession(data?.session)
  } catch (error) {
    console.warn('Failed to restore session:', error)
    applySession(null)
  } finally {
    markReady()
  }
})()

export function useAuth() {
  return {
    user: readonly(user),
    isAuthenticated: readonly(isAuthenticated),
    ready,
    signIn,
    signOut,
  }
}
