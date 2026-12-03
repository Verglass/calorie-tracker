<template>
  <router-link
    :to="{ name: 'Day', params: { date: day.date } }"
    class="card flex items-center justify-between gap-3 p-3 sm:p-4 hover:shadow-md active:bg-gray-50 dark:active:bg-gray-800/60 transition focus-ring"
    :class="status.borderClass"
  >
    <div class="flex items-center gap-3 min-w-0">
      <div class="w-2.5 h-2.5 rounded-full flex-shrink-0" :class="status.dotClass" />
      <div class="min-w-0">
        <span class="text-sm font-medium text-gray-900 dark:text-gray-100">
          {{ formattedDate }}
        </span>
        <span class="text-xs text-gray-500 dark:text-gray-400 ml-2">{{ weekday }}</span>
        <span class="block text-xs font-medium" :class="status.textClass">{{ status.label }}</span>
      </div>
    </div>

    <div class="flex items-center gap-3 flex-shrink-0">
      <div class="text-right">
        <span class="text-sm font-bold tabular-nums" :class="status.textClass">
          {{ Math.round(Number(day.total_calories) || 0) }}
        </span>
        <span class="text-xs text-gray-500 dark:text-gray-400"> / {{ day.daily_goal }}</span>
        <span v-if="entryCountLabel" class="block text-[11px] text-gray-500 dark:text-gray-400">
          {{ entryCountLabel }}
        </span>
      </div>

      <div
        class="hidden sm:block w-16 h-2 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden"
      >
        <div
          class="h-full rounded-full transition-all duration-300"
          :class="status.barClass"
          :style="{ width: `${Math.min(status.ratio * 100, 100)}%` }"
        />
      </div>

      <svg
        xmlns="http://www.w3.org/2000/svg"
        class="h-4 w-4 text-gray-300 dark:text-gray-600 flex-shrink-0"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        stroke-width="2"
        aria-hidden="true"
      >
        <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
      </svg>
    </div>
  </router-link>
</template>

<script setup>
import { computed } from 'vue'
import { dayStatus } from '../lib/calories'
import { formatDay, formatWeekday } from '../lib/date'

const props = defineProps({
  day: { type: Object, required: true },
  today: { type: String, required: true },
})

const status = computed(() => dayStatus(props.day.total_calories, props.day.daily_goal))
const formattedDate = computed(() => formatDay(props.day.date, props.today))
const weekday = computed(() => formatWeekday(props.day.date))

const entryCountLabel = computed(() => {
  const count = props.day.entry_count
  if (count == null) return ''
  const value = Number(count)
  if (!Number.isFinite(value)) return ''
  return `${value} ${value === 1 ? 'entry' : 'entries'}`
})
</script>
