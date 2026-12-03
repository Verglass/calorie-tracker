<template>
  <div class="card">
    <div v-if="!loaded" class="flex items-center gap-5 h-32">
      <div class="skeleton h-28 w-28 rounded-full" />
      <div class="skeleton h-9 w-32" />
    </div>

    <div v-else class="flex items-center gap-5">
      <!-- Progress ring: total in the middle, fills toward the goal -->
      <div class="relative h-28 w-28 sm:h-32 sm:w-32 flex-shrink-0">
        <svg viewBox="0 0 120 120" class="h-full w-full -rotate-90" aria-hidden="true">
          <circle
            cx="60"
            cy="60"
            :r="RADIUS"
            fill="none"
            stroke-width="10"
            class="stroke-gray-100 dark:stroke-gray-800"
          />
          <circle
            cx="60"
            cy="60"
            :r="RADIUS"
            fill="none"
            stroke-width="10"
            stroke-linecap="round"
            stroke="currentColor"
            class="transition-[stroke-dashoffset] duration-700 ease-out"
            :class="status.ringClass"
            :stroke-dasharray="CIRCUMFERENCE"
            :stroke-dashoffset="ringOffset"
          />
        </svg>
        <div class="absolute inset-0 flex flex-col items-center justify-center">
          <span
            class="text-2xl sm:text-3xl font-bold tabular-nums text-gray-900 dark:text-gray-100"
          >
            {{ total }}
          </span>
          <span class="text-[11px] text-gray-500 dark:text-gray-400">kcal eaten</span>
        </div>
      </div>

      <div class="min-w-0 flex-1 space-y-1.5">
        <p class="text-sm font-medium" :class="status.textClass" aria-live="polite">
          <span class="block text-3xl font-bold tabular-nums leading-none">{{
            Math.abs(remaining)
          }}</span>
          {{ remaining >= 0 ? 'remaining' : 'over' }}
        </p>
        <p class="text-xs" :class="status.textClass">
          {{ status.label
          }}<span class="text-gray-500 dark:text-gray-400"> · {{ statusPercent }}% of goal</span>
        </p>
        <button type="button" class="chip focus-ring" @click="openEditor">
          Goal: {{ goal }} kcal
          <svg
            xmlns="http://www.w3.org/2000/svg"
            class="h-3 w-3"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
            />
          </svg>
        </button>
      </div>
    </div>

    <AppModal :open="showEditor" :title="editorTitle" @close="closeEditor">
      <form @submit.prevent="submit">
        <p class="text-xs text-gray-500 dark:text-gray-400 mb-3">
          <template v-if="isToday">
            This is your default goal. Days you have already logged keep their own goal, so your
            history stays accurate.
          </template>
          <template v-else>
            This applies to {{ formattedDate }} only. Other days keep their own goal.
          </template>
        </p>

        <label class="label" for="goal-input">Calories per day</label>
        <input
          id="goal-input"
          v-model.number="newGoal"
          type="number"
          class="input"
          :min="GOAL_MIN"
          :max="GOAL_MAX"
          step="1"
          required
          :aria-invalid="Boolean(formError)"
          aria-describedby="goal-help"
        />
        <p id="goal-help" class="text-xs text-gray-400 mt-1">
          Between {{ GOAL_MIN }} and {{ GOAL_MAX }} kcal.
        </p>

        <p v-if="formError" class="text-sm text-red-600 dark:text-red-400 mt-2" role="alert">
          {{ formError }}
        </p>

        <div class="flex gap-2 mt-5">
          <button type="submit" class="btn btn-primary flex-1" :disabled="saving">
            {{ saving ? 'Saving…' : 'Save goal' }}
          </button>
          <button type="button" class="btn btn-secondary" @click="closeEditor">Cancel</button>
        </div>

        <button
          v-if="!isToday && goalIsOverride"
          type="button"
          class="mt-3 text-xs text-gray-500 dark:text-gray-400 hover:text-emerald-600 dark:hover:text-emerald-400 underline"
          :disabled="saving"
          @click="reset"
        >
          Reset this day to my default goal ({{ defaultGoal }} kcal)
        </button>
      </form>
    </AppModal>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import AppModal from './AppModal.vue'
import { GOAL_MAX, GOAL_MIN, dayStatus, isValidGoal } from '../lib/calories'
import { formatFullDay } from '../lib/date'
import { errorMessage } from '../lib/errors'

const props = defineProps({
  date: { type: String, required: true },
  today: { type: String, required: true },
  total: { type: Number, default: 0 },
  goal: { type: Number, default: 2000 },
  defaultGoal: { type: Number, default: 2000 },
  goalIsOverride: { type: Boolean, default: false },
  isToday: { type: Boolean, default: false },
  loaded: { type: Boolean, default: false },
  /** Async command: persists a new default goal (today) or a per-day override. */
  saveGoal: { type: Function, required: true },
  /** Async command: drops this day's override. */
  resetGoal: { type: Function, required: true },
})

const emit = defineEmits(['saved'])

const showEditor = ref(false)
const newGoal = ref(props.goal)
const saving = ref(false)
const formError = ref('')

const status = computed(() => dayStatus(props.total, props.goal))
const statusPercent = computed(() => Math.round(status.value.ratio * 100))
const remaining = computed(() => props.goal - props.total)

const RADIUS = 52
const CIRCUMFERENCE = 2 * Math.PI * RADIUS
const ringOffset = computed(() => CIRCUMFERENCE * (1 - Math.min(status.value.ratio, 1)))
const formattedDate = computed(() => formatFullDay(props.date, props.today))
const editorTitle = computed(() =>
  props.isToday ? 'Default daily goal' : `Goal for ${formattedDate.value}`,
)

// Keep the input in step with the stored goal whenever the editor opens.
watch(showEditor, (open) => {
  if (open) {
    newGoal.value = props.goal
    formError.value = ''
  }
})

function openEditor() {
  showEditor.value = true
}

function closeEditor() {
  showEditor.value = false
}

async function submit() {
  if (!isValidGoal(newGoal.value)) {
    formError.value = `Enter a whole number between ${GOAL_MIN} and ${GOAL_MAX}.`
    return
  }
  formError.value = ''
  saving.value = true
  try {
    await props.saveGoal(Number(newGoal.value))
    showEditor.value = false
    emit('saved')
  } catch (error) {
    formError.value = errorMessage(error, 'Failed to save the goal.')
  } finally {
    saving.value = false
  }
}

async function reset() {
  saving.value = true
  formError.value = ''
  try {
    await props.resetGoal()
    showEditor.value = false
    emit('saved')
  } catch (error) {
    formError.value = errorMessage(error, 'Failed to reset the goal.')
  } finally {
    saving.value = false
  }
}
</script>
