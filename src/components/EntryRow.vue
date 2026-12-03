<template>
  <li>
    <form
      v-if="editing"
      class="p-3 space-y-3 rounded-xl bg-gray-50 dark:bg-gray-800/60 ring-1 ring-emerald-500/40"
      @submit.prevent="save"
    >
      <div class="flex items-center gap-3">
        <FoodIcon :food="food" />
        <div class="min-w-0">
          <p class="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
            {{ food?.name }}
          </p>
          <p class="text-xs text-gray-500 dark:text-gray-400">{{ foodCalorieLabel(food) }}</p>
        </div>
        <p
          class="ml-auto text-sm font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums"
        >
          {{ previewCalories }} kcal
        </p>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div v-if="isFixed">
          <label class="label" :for="`entry-qty-${entry.id}`">Quantity</label>
          <input
            :id="`entry-qty-${entry.id}`"
            v-model.number="quantity"
            type="number"
            inputmode="numeric"
            class="input"
            min="1"
            step="1"
            required
          />
        </div>
        <div v-else>
          <label class="label" :for="`entry-weight-${entry.id}`">Weight (g)</label>
          <input
            :id="`entry-weight-${entry.id}`"
            v-model.number="weightGrams"
            type="number"
            inputmode="numeric"
            class="input"
            min="1"
            step="1"
            required
          />
        </div>

        <div>
          <label class="label" :for="`entry-date-${entry.id}`">Date</label>
          <input
            :id="`entry-date-${entry.id}`"
            v-model="editDate"
            type="date"
            class="input"
            :max="today"
            required
          />
        </div>
      </div>

      <p v-if="formError" class="text-sm text-red-600 dark:text-red-400" role="alert">
        {{ formError }}
      </p>

      <div class="flex gap-2">
        <button type="submit" class="btn btn-primary flex-1" :disabled="busy">
          {{ saving ? 'Saving…' : 'Save' }}
        </button>
        <button type="button" class="btn btn-secondary" @click="cancel">Cancel</button>
      </div>

      <div class="flex items-center justify-between gap-2 pt-1">
        <button
          v-if="!isToday"
          type="button"
          class="btn px-2 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20"
          :disabled="busy"
          @click="duplicate"
        >
          Copy to today
        </button>
        <button
          type="button"
          class="btn px-2 ml-auto text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
          :disabled="busy"
          @click="remove"
        >
          Remove entry
        </button>
      </div>
    </form>

    <component
      :is="editable ? 'button' : 'div'"
      v-else
      :type="editable ? 'button' : undefined"
      class="w-full flex items-center gap-3 p-2.5 rounded-xl text-left transition-colors focus-ring"
      :class="
        editable
          ? 'hover:bg-gray-50 dark:hover:bg-gray-800/60 active:bg-gray-100 dark:active:bg-gray-800'
          : ''
      "
      :aria-label="editable ? `Edit ${food?.name}, ${calories} kcal` : undefined"
      @click="editable && startEdit()"
    >
      <FoodIcon :food="food" />
      <div class="min-w-0 flex-1">
        <span class="text-sm text-gray-900 dark:text-gray-100 block truncate font-medium">
          {{ food?.name }}
        </span>
        <span class="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-2 flex-wrap">
          <span v-if="amountLabel">{{ amountLabel }}</span>
          <span
            v-if="missingWeight"
            class="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400"
          >
            needs a weight
          </span>
        </span>
      </div>
      <span
        class="text-sm font-semibold text-gray-700 dark:text-gray-300 tabular-nums flex-shrink-0"
      >
        {{ calories }} kcal
      </span>
      <svg
        v-if="editable"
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
    </component>
  </li>
</template>

<script setup>
import { computed, ref } from 'vue'
import FoodIcon from './FoodIcon.vue'
import { entryAmountLabel, entryCalories, foodCalorieLabel, isMissingWeight } from '../lib/calories'
import { formatDay, isFuture, isValidISODate } from '../lib/date'
import { errorMessage } from '../lib/errors'
import { useToast } from '../composables/useToast'

const props = defineProps({
  entry: { type: Object, required: true },
  editable: { type: Boolean, default: true },
  isToday: { type: Boolean, default: false },
  today: { type: String, required: true },
  updateEntry: { type: Function, required: true },
  removeEntry: { type: Function, required: true },
  restoreEntry: { type: Function, required: true },
  duplicateToToday: { type: Function, required: true },
})

const toast = useToast()

const editing = ref(false)
const saving = ref(false)
const removing = ref(false)
const duplicating = ref(false)
const formError = ref('')

const quantity = ref(1)
const weightGrams = ref(100)
const editDate = ref(props.entry.date)

const food = computed(() => props.entry.foods ?? null)
const isFixed = computed(() => food.value?.calories != null)
const calories = computed(() => entryCalories(props.entry))
const amountLabel = computed(() => entryAmountLabel(props.entry))
const missingWeight = computed(() => isMissingWeight(props.entry))
const busy = computed(() => saving.value || removing.value || duplicating.value)

const previewCalories = computed(() =>
  entryCalories({
    quantity: quantity.value,
    weight_grams: weightGrams.value,
    foods: food.value,
  }),
)

function startEdit() {
  quantity.value = props.entry.quantity ?? 1
  weightGrams.value = props.entry.weight_grams ?? 100
  editDate.value = props.entry.date
  formError.value = ''
  editing.value = true
}

function cancel() {
  editing.value = false
  formError.value = ''
}

async function save() {
  const patch = {}

  if (isFixed.value) {
    const nextQuantity = Number(quantity.value)
    if (!Number.isInteger(nextQuantity) || nextQuantity < 1) {
      formError.value = 'Quantity must be a whole number of at least 1.'
      return
    }
    patch.quantity = nextQuantity
  } else {
    const nextWeight = Number(weightGrams.value)
    if (!Number.isFinite(nextWeight) || nextWeight <= 0) {
      formError.value = 'Enter a weight in grams greater than 0.'
      return
    }
    patch.weight_grams = Math.round(nextWeight)
  }

  if (!isValidISODate(editDate.value)) {
    formError.value = 'Choose a valid date.'
    return
  }
  if (isFuture(editDate.value, props.today)) {
    formError.value = "You can't log a future day."
    return
  }
  patch.date = editDate.value

  const moved = patch.date !== props.entry.date
  saving.value = true
  formError.value = ''
  try {
    await props.updateEntry(props.entry.id, patch)
    editing.value = false
    if (moved) toast.success(`Moved to ${formatDay(patch.date, props.today)}.`)
  } catch (error) {
    formError.value = errorMessage(error, 'Failed to save this entry.')
  } finally {
    saving.value = false
  }
}

// No "are you sure?" step: the toast offers Undo instead.
async function remove() {
  removing.value = true
  try {
    const removed = await props.removeEntry(props.entry.id)
    toast.info(`${food.value?.name ?? 'Entry'} removed.`, {
      actionLabel: 'Undo',
      onAction: async () => {
        try {
          await props.restoreEntry(removed)
          toast.success('Entry restored.')
        } catch (error) {
          toast.error(errorMessage(error, 'Could not restore the entry.'))
        }
      },
    })
  } catch (error) {
    toast.error(errorMessage(error, 'Failed to remove this entry.'))
  } finally {
    removing.value = false
  }
}

async function duplicate() {
  duplicating.value = true
  try {
    await props.duplicateToToday(props.entry)
    editing.value = false
    toast.success(`${food.value?.name ?? 'Entry'} added to today.`)
  } catch (error) {
    toast.error(errorMessage(error, 'Could not add this to today.'))
  } finally {
    duplicating.value = false
  }
}
</script>
