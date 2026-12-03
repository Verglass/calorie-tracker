<template>
  <div>
    <div class="flex items-center justify-between gap-3 mb-6 flex-wrap">
      <div class="flex items-center gap-2">
        <h2 class="text-lg font-semibold text-gray-900 dark:text-gray-100">History</h2>
        <span
          v-if="days.length"
          class="text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400"
        >
          {{ days.length }} {{ days.length === 1 ? 'day' : 'days' }}
        </span>
      </div>

      <div class="flex gap-1" role="group" aria-label="History range">
        <button
          v-for="option in RANGES"
          :key="option"
          type="button"
          class="px-3 py-1.5 rounded-lg text-xs font-medium transition-colors focus-ring"
          :class="
            range === option
              ? 'bg-emerald-600 text-white'
              : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
          "
          :aria-pressed="range === option"
          @click="range = option"
        >
          {{ option }}d
        </button>
      </div>
    </div>

    <!-- Stats -->
    <div v-if="stats" class="grid grid-cols-3 gap-3 mb-4">
      <div class="card p-3 text-center">
        <p class="text-xl font-bold text-gray-900 dark:text-gray-100">{{ stats.average }}</p>
        <p class="text-xs text-gray-500 dark:text-gray-400">avg kcal</p>
      </div>
      <div class="card p-3 text-center">
        <p class="text-xl font-bold text-gray-900 dark:text-gray-100">{{ stats.daysLogged }}</p>
        <p class="text-xs text-gray-500 dark:text-gray-400">of {{ stats.range }} days logged</p>
      </div>
      <div class="card p-3 text-center">
        <p class="text-xl font-bold text-emerald-600 dark:text-emerald-400">{{ stats.onTarget }}</p>
        <p class="text-xs text-gray-500 dark:text-gray-400">on target</p>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading && days.length === 0" class="space-y-2" aria-hidden="true">
      <div v-for="row in 4" :key="row" class="skeleton h-16 w-full" />
    </div>

    <!-- Error -->
    <div v-else-if="error" class="card border-red-200 dark:border-red-900/50 text-center py-8">
      <p class="text-sm text-red-600 dark:text-red-400 mb-4" role="alert">{{ error }}</p>
      <button type="button" class="btn btn-secondary" @click="load">Try again</button>
    </div>

    <!-- Empty -->
    <div v-else-if="days.length === 0" class="card text-center py-12">
      <p class="text-gray-500 dark:text-gray-400 text-sm">
        No entries in the last {{ range }} days. Log something from the Today tab to build up your
        history.
      </p>
    </div>

    <!-- Days -->
    <div v-else class="space-y-2">
      <HistoryDay v-for="day in days" :key="day.date" :day="day" :today="today" />
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import HistoryDay from '../components/HistoryDay.vue'
import { useAuth } from '../composables/useAuth'
import { useLocalToday } from '../composables/useLocalToday'
import { supabase } from '../supabase/client'
import { dayStatus } from '../lib/calories'
import { addDays } from '../lib/date'
import { errorMessage } from '../lib/errors'

const RANGES = [30, 90, 365]

const { user } = useAuth()
const today = useLocalToday()

const days = ref([])
const loading = ref(false)
const error = ref('')
const range = ref(30)

async function load() {
  const userId = user.value?.id
  if (!userId) return

  loading.value = true
  error.value = ''

  try {
    const from = addDays(today.value, -(range.value - 1))
    const { data, error: err } = await supabase
      .from('daily_totals')
      .select('date, daily_goal, total_calories, entry_count')
      .eq('user_id', userId)
      .gte('date', from)
      .order('date', { ascending: false })
    if (err) throw err
    days.value = data ?? []
  } catch (e) {
    error.value = errorMessage(e, 'Failed to load your history.')
    days.value = []
  } finally {
    loading.value = false
  }
}

const stats = computed(() => {
  const list = days.value
  if (list.length === 0) return null
  const totalCalories = list.reduce((sum, day) => sum + Number(day.total_calories || 0), 0)
  const onTarget = list.filter(
    (day) => dayStatus(day.total_calories, day.daily_goal).key === 'onTarget',
  ).length
  return {
    average: Math.round(totalCalories / list.length),
    daysLogged: list.length,
    onTarget,
    range: range.value,
  }
})

watch(range, load)
onMounted(load)
</script>
