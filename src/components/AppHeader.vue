<template>
  <header
    class="sticky top-0 z-30 bg-white/80 dark:bg-gray-950/80 backdrop-blur-md border-b border-gray-200/70 dark:border-gray-800"
  >
    <div class="max-w-3xl mx-auto px-4 py-1.5 sm:py-2.5 flex items-center justify-between gap-2">
      <router-link
        :to="{ name: 'Today' }"
        class="text-base sm:text-lg font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2 rounded-lg focus-ring"
      >
        <img :src="logoUrl" class="h-7 w-7" alt="" />
        <span>Calorie Tracker</span>
      </router-link>

      <div class="flex items-center gap-1">
        <!-- Desktop: tabs live in the header -->
        <nav class="hidden sm:flex gap-1 mr-1" aria-label="Main">
          <router-link
            v-for="tab in tabs"
            :key="tab.name"
            :to="tab.to"
            class="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors focus-ring"
            :class="activeClass(tab)"
            :aria-current="isActive(tab) ? 'page' : undefined"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="h-5 w-5 sm:h-4 sm:w-4 flex-shrink-0"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <path stroke-linecap="round" stroke-linejoin="round" :d="tab.icon" />
            </svg>
            {{ tab.label }}
          </router-link>
        </nav>

        <button
          type="button"
          class="icon-btn"
          :aria-label="isDark ? 'Switch to light mode' : 'Switch to dark mode'"
          :title="isDark ? 'Light mode' : 'Dark mode'"
          @click="toggleTheme"
        >
          <svg
            v-if="isDark"
            xmlns="http://www.w3.org/2000/svg"
            class="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
            />
          </svg>
          <svg
            v-else
            xmlns="http://www.w3.org/2000/svg"
            class="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
            />
          </svg>
        </button>

        <button
          type="button"
          class="icon-btn hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
          aria-label="Sign out"
          title="Sign out"
          @click="handleSignOut"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            class="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
            />
          </svg>
        </button>
      </div>
    </div>
  </header>

  <!-- Phones: a bottom tab bar within thumb reach -->
  <nav
    class="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-white/90 dark:bg-gray-950/90 backdrop-blur-md border-t border-gray-200/70 dark:border-gray-800 pb-safe"
    aria-label="Main"
  >
    <div class="grid grid-cols-3">
      <router-link
        v-for="tab in tabs"
        :key="tab.name"
        :to="tab.to"
        class="flex flex-col items-center gap-0.5 pt-2 pb-1.5 text-[11px] font-medium transition-colors focus-ring"
        :class="
          isActive(tab)
            ? 'text-emerald-600 dark:text-emerald-400'
            : 'text-gray-500 dark:text-gray-400 active:text-gray-900 dark:active:text-gray-100'
        "
        :aria-current="isActive(tab) ? 'page' : undefined"
      >
        <span
          class="flex items-center justify-center h-7 w-14 rounded-full transition-colors"
          :class="isActive(tab) ? 'bg-emerald-100 dark:bg-emerald-900/40' : ''"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            class="h-5 w-5 flex-shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
          >
            <path stroke-linecap="round" stroke-linejoin="round" :d="tab.icon" />
          </svg>
        </span>
        {{ tab.label }}
      </router-link>
    </div>
  </nav>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '../composables/useAuth'
import { useLocalToday } from '../composables/useLocalToday'
import { useTheme } from '../composables/useTheme'
import { useToast } from '../composables/useToast'
import { errorMessage } from '../lib/errors'

const route = useRoute()
const router = useRouter()
const today = useLocalToday()
const { signOut } = useAuth()
const { isDark, toggleTheme } = useTheme()
const toast = useToast()

// public/ assets need the base path, which is relative ('./') in this build.
const logoUrl = `${import.meta.env.BASE_URL}favicon.svg`

const tabs = computed(() => [
  {
    name: 'Day',
    label: 'Today',
    to: { name: 'Day', params: { date: today.value } },
    icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
  },
  {
    name: 'Foods',
    label: 'Foods',
    to: { name: 'Foods' },
    icon: 'M4 6h16M4 12h16M4 18h10',
  },
  {
    name: 'History',
    label: 'History',
    to: { name: 'History' },
    icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z',
  },
])

function isActive(tab) {
  return route.name === tab.name
}

function activeClass(tab) {
  return isActive(tab)
    ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400'
    : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800'
}

async function handleSignOut() {
  try {
    await signOut()
    router.push({ name: 'Login' })
  } catch (error) {
    // The local session is already cleared, so still send them to Login.
    toast.error(errorMessage(error, 'Sign out failed.'))
    router.push({ name: 'Login' })
  }
}
</script>
