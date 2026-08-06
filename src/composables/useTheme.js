import { ref, watch, onMounted } from 'vue'

const STORAGE_KEY = 'calorie-tracker-theme'

const theme = ref(
  typeof localStorage !== 'undefined'
    ? (localStorage.getItem(STORAGE_KEY) || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'))
    : 'light'
)

function applyTheme() {
  if (theme.value === 'dark') {
    document.documentElement.classList.add('dark')
  } else {
    document.documentElement.classList.remove('dark')
  }
  localStorage.setItem(STORAGE_KEY, theme.value)
}

// Apply immediately so there's no flash on page load
if (typeof document !== 'undefined') applyTheme()

function toggleTheme() {
  theme.value = theme.value === 'dark' ? 'light' : 'dark'
}

watch(theme, applyTheme)

export function useTheme() {
  onMounted(applyTheme)
  return {
    isDark: theme,
    toggleTheme,
  }
}
