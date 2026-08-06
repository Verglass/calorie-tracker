import { ref, readonly } from 'vue'
import { supabase } from '../supabase/client'

const isAuthenticated = ref(false)
const user = ref(null)
const initialized = ref(false)

// Promise that resolves once auth state is known (with a 5s safety timeout)
let _resolveInit
const initializedPromise = new Promise((resolve) => {
  _resolveInit = resolve
  const check = () => {
    if (initialized.value) resolve()
    else setTimeout(check, 50)
  }
  check()
  // Safety timeout — prevent the router guard from hanging forever
  setTimeout(() => resolve(), 5000)
})

async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  user.value = data.user
  isAuthenticated.value = true
  return data
}

async function signUp(email, password) {
  const { data, error } = await supabase.auth.signUp({ email, password })
  if (error) throw error
  // Profile is created automatically by the database trigger on auth.users
  user.value = data.user
  isAuthenticated.value = true
  return data
}

async function signOut() {
  await supabase.auth.signOut()
}

async function getProfile() {
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.value?.id)
    .single()
  if (error) throw error
  return profile
}

// Listen for auth state changes
supabase.auth.onAuthStateChange((event, session) => {
  if (session) {
    user.value = session.user
    isAuthenticated.value = true
  } else {
    user.value = null
    isAuthenticated.value = false
  }
  if (!initialized.value) {
    initialized.value = true
    _resolveInit?.()
  }
})

// Initialize auth state on load
;(async () => {
  try {
    const { data: { session } } = await supabase.auth.getSession()
    if (session) {
      user.value = session.user
      isAuthenticated.value = true
    }
  } catch (e) {
    console.warn('Failed to restore session:', e)
  } finally {
    if (!initialized.value) {
      initialized.value = true
      _resolveInit?.()
    }
  }
})()

export function useAuth() {
  return {
    isAuthenticated: readonly(isAuthenticated),
    user: readonly(user),
    initialized: readonly(initialized),
    initializedPromise: readonly(initializedPromise),
    signIn,
    signUp,
    signOut,
    getProfile,
  }
}
