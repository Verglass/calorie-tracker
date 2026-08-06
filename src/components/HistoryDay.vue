<template>
  <div
    class="card flex items-center justify-between p-4 hover:shadow-md transition-shadow"
    :class="statusClass"
  >
    <div class="flex items-center gap-3">
      <div class="w-2.5 h-2.5 rounded-full flex-shrink-0" :class="statusDotClass"></div>
      <div>
        <span class="text-sm font-medium text-gray-900 dark:text-gray-100">{{ formattedDate }}</span>
        <span class="text-xs text-gray-400 ml-2">{{ weekday }}</span>
      </div>
    </div>
    <div class="flex items-center gap-3">
      <div class="text-right">
        <span class="text-sm font-bold" :class="calorieClass">
          {{ Math.round(day.total_calories) }}
        </span>
        <span class="text-xs text-gray-400"> / {{ day.daily_goal }} kcal</span>
      </div>
      <div class="w-16 h-2 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
        <div
          class="h-full rounded-full transition-all duration-300"
          :class="barClass"
          :style="{ width: Math.min(ratio * 100, 100) + '%' }"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  day: { type: Object, required: true },
})

const dateObj = computed(() => new Date(props.day.date + 'T00:00:00'))
const formattedDate = computed(() => dateObj.value.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))
const weekday = computed(() => dateObj.value.toLocaleDateString('en-GB', { weekday: 'short' }))

const ratio = computed(() => props.day.total_calories / props.day.daily_goal)

const statusClass = computed(() => {
  if (ratio.value > 1.1) return 'border-l-4 border-l-red-500'
  if (ratio.value >= 0.9) return 'border-l-4 border-l-emerald-500'
  return 'border-l-4 border-l-gray-300 dark:border-l-gray-600'
})

const calorieClass = computed(() => {
  if (ratio.value > 1) return 'text-red-500'
  if (ratio.value >= 0.9) return 'text-emerald-500'
  return 'text-gray-700 dark:text-gray-300'
})

const statusDotClass = computed(() => {
  if (ratio.value > 1) return 'bg-red-500'
  if (ratio.value >= 0.9) return 'bg-emerald-500'
  return 'bg-gray-300 dark:bg-gray-600'
})

const barClass = computed(() => {
  if (ratio.value > 1) return 'bg-red-500'
  if (ratio.value >= 0.9) return 'bg-emerald-500'
  return 'bg-gray-400 dark:bg-gray-500'
})
</script>
