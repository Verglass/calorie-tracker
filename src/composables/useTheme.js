import { computed, readonly, ref, watch } from 'vue'

const STORAGE_KEY = 'calorie-tracker-theme'

function systemPrefersDark() {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

function initialTheme() {
  if (typeof localStorage === 'undefined') return 'light'
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored === 'dark' || stored === 'light') return stored
  } catch {
    // Storage can be unavailable (private mode); fall through to the system pref.
  }
  return systemPrefersDark() ? 'dark' : 'light'
}

const theme = ref(initialTheme())

function applyTheme(value = theme.value) {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle('dark', value === 'dark')
  // Keep native UI (scrollbars, form controls) in step with the chosen theme.
  document.documentElement.style.colorScheme = value
  try {
    localStorage.setItem(STORAGE_KEY, value)
  } catch {
    // Non-fatal: the theme still applies for this session.
  }
}

// Applied at import time so there is no flash once the bundle runs; the inline
// script in index.html covers the gap before that.
applyTheme()

watch(theme, applyTheme)

function toggleTheme() {
  theme.value = theme.value === 'dark' ? 'light' : 'dark'
}

export function useTheme() {
  // NOTE: this must be a boolean. The previous implementation returned the raw
  // 'dark'/'light' string, which is always truthy, so the toggle icon never
  // changed.
  const isDark = computed(() => theme.value === 'dark')
  return {
    theme: readonly(theme),
    isDark,
    toggleTheme,
  }
}
