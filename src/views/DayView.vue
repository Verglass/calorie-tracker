<template>
  <div class="space-y-4">
    <!-- Date navigation -->
    <div class="flex items-center gap-1">
      <button
        type="button"
        class="icon-btn flex-shrink-0"
        :disabled="!previousDate"
        aria-label="Previous day"
        @click="goTo(previousDate)"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="h-5 w-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
      </button>

      <div class="relative flex-1 min-w-0 text-center">
        <button
          type="button"
          class="w-full px-2 py-1 rounded-xl focus-ring hover:bg-white/60 dark:hover:bg-gray-900/60"
          aria-label="Choose a date"
          @click="openDatePicker"
        >
          <span class="block text-lg font-semibold text-gray-900 dark:text-gray-100 truncate">
            {{ relativeLabel }}
          </span>
          <span class="block text-xs text-gray-500 dark:text-gray-400">{{ subLabel }}</span>
        </button>
        <!-- Native picker, opened by the button above -->
        <input
          ref="dateInput"
          type="date"
          class="absolute inset-0 opacity-0 pointer-events-none"
          tabindex="-1"
          aria-hidden="true"
          :value="date"
          :max="today"
          @change="onDateChange"
        />
      </div>

      <button
        type="button"
        class="icon-btn flex-shrink-0"
        :disabled="!canGoForward"
        aria-label="Next day"
        @click="goTo(nextDate)"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="h-5 w-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
        </svg>
      </button>
    </div>

    <div v-if="!isToday" class="flex justify-center -mt-2">
      <button type="button" class="chip focus-ring" @click="goTo(today)">Back to today →</button>
    </div>

    <!-- Load failure -->
    <div v-if="error" class="card border-red-200 dark:border-red-900/50">
      <p class="text-sm text-red-600 dark:text-red-400" role="alert">{{ error }}</p>
      <button type="button" class="btn btn-secondary mt-3" @click="reload">Try again</button>
    </div>

    <template v-else>
      <DaySummary
        :date="date"
        :today="today"
        :total="total"
        :goal="goal"
        :default-goal="defaultGoal"
        :goal-is-override="goalIsOverride"
        :is-today="isToday"
        :loaded="loaded"
        :save-goal="saveGoal"
        :reset-goal="resetGoal"
        @saved="toast.success('Goal updated.')"
      />

      <FoodPicker
        :add-entry="addEntry"
        :disabled="!loaded"
        :heading="isToday ? 'Add entry' : `Add to ${relativeLabel}`"
        :submit-label="isToday ? 'Add entry' : 'Add to this day'"
      />

      <EntriesList
        :entries="entries"
        :loading="loading"
        :loaded="loaded"
        :is-today="isToday"
        :today="today"
        :update-entry="updateEntry"
        :remove-entry="removeEntry"
        :restore-entry="restoreEntry"
        :duplicate-to-today="duplicateToToday"
      />
    </template>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DaySummary from '../components/DaySummary.vue'
import EntriesList from '../components/EntriesList.vue'
import FoodPicker from '../components/FoodPicker.vue'
import { useDay } from '../composables/useDay'
import { useLocalToday } from '../composables/useLocalToday'
import { useProfile } from '../composables/useProfile'
import { useToast } from '../composables/useToast'
import { addDays, formatFullDay, isFuture, isValidISODate, relativeDayLabel } from '../lib/date'

const route = useRoute()
const router = useRouter()
const toast = useToast()

const today = useLocalToday()
const date = computed(() => String(route.params.date ?? ''))
const isToday = computed(() => date.value === today.value)
const previousDate = computed(() => addDays(date.value, -1))
const nextDate = computed(() => addDays(date.value, 1))
const canGoForward = computed(
  () => Boolean(nextDate.value) && !isFuture(nextDate.value, today.value),
)
const relativeLabel = computed(() => relativeDayLabel(date.value, today.value))
// "Today" / "Yesterday" get the full date underneath; older days already show it.
const subLabel = computed(() =>
  relativeLabel.value === 'Today' || relativeLabel.value === 'Yesterday'
    ? formatFullDay(date.value, today.value)
    : 'Tap to pick a date',
)

const dateInput = ref(null)

function openDatePicker() {
  const input = dateInput.value
  if (!input) return
  try {
    input.showPicker()
  } catch {
    // Older browsers: focusing the field is the best we can do.
    input.focus()
  }
}

const { dailyGoal: defaultGoal } = useProfile()

const {
  entries,
  total,
  goal,
  goalIsOverride,
  loading,
  loaded,
  error,
  load,
  reload,
  addEntry,
  updateEntry,
  removeEntry,
  restoreEntry,
  setDefaultGoal,
  setDayGoal,
  clearDayGoal,
} = useDay(date)

// A separate handle on today, so a past day's entries can be copied forward.
const todayDay = useDay(today)

watch(
  date,
  (value) => {
    if (isValidISODate(value)) load()
  },
  { immediate: true },
)

function goTo(value) {
  if (!value || value === date.value || !isValidISODate(value)) return
  router.push({ name: 'Day', params: { date: value } })
}

function onDateChange(event) {
  const value = event.target.value
  if (!isValidISODate(value)) {
    toast.error('That date is not valid.')
    event.target.value = date.value
    return
  }
  if (isFuture(value, today.value)) {
    toast.info("You can't log a future day yet.")
    event.target.value = date.value
    return
  }
  goTo(value)
}

async function saveGoal(value) {
  if (isToday.value) {
    await setDefaultGoal(value)
  } else {
    await setDayGoal(date.value, value)
  }
}

async function resetGoal() {
  await clearDayGoal(date.value)
}

async function duplicateToToday(entry) {
  await todayDay.addEntry({
    foodId: entry.food_id,
    quantity: entry.quantity ?? 1,
    weightGrams: entry.weight_grams ?? null,
  })
}
</script>
