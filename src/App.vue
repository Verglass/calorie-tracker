<template>
  <div class="min-h-screen transition-colors duration-200">
    <template v-if="isAuthenticated">
      <header class="sticky top-0 z-10 bg-white/90 dark:bg-gray-900/90 backdrop-blur-md border-b border-gray-200 dark:border-gray-800 shadow-sm">
        <div class="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
          <router-link to="/" class="text-lg font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
            <span class="text-emerald-600 dark:text-emerald-400">⚡</span>
            <span class="hidden sm:inline">Calorie Tracker</span>
          </router-link>
          <div class="flex items-center gap-1">
            <nav class="flex gap-1">
              <router-link
                v-for="tab in tabs"
                :key="tab.to"
                :to="tab.to"
                class="px-3 py-2 rounded-lg text-sm font-medium transition-colors"
                active-class="bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400"
                inactive-class="text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                {{ tab.label }}
              </router-link>
            </nav>
            <button
              @click="toggleTheme"
              class="ml-1 p-2 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              :title="isDark ? 'Light mode' : 'Dark mode'"
            >
              <svg v-if="isDark" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
              <svg v-else xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
              </svg>
            </button>
            <button
              @click="handleSignOut"
              class="p-2 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
              title="Sign out"
            >
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          </div>
        </div>
      </header>
      <main class="max-w-3xl mx-auto px-4 py-6">
        <router-view />
      </main>
    </template>
    <template v-else>
      <router-view />
    </template>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router'
import { useAuth } from './composables/useAuth'
import { useTheme } from './composables/useTheme'

const router = useRouter()
const { isAuthenticated, signOut } = useAuth()
const { isDark, toggleTheme } = useTheme()

async function handleSignOut() {
  await signOut()
  router.push({ name: 'Login' })
}

const tabs = [
  { to: '/', label: 'Today' },
  { to: '/foods', label: 'Foods' },
  { to: '/history', label: 'History' },
]
</script>
