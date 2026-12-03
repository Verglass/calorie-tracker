<template>
  <li class="rounded-lg bg-gray-50 dark:bg-gray-800/50">
    <form v-if="editing" class="p-3 space-y-3" @submit.prevent="save">
      <div class="flex items-center gap-3">
        <img
          v-if="food?.icon_url"
          :src="food.icon_url"
          class="w-9 h-9 rounded-lg object-cover flex-shrink-0"
          alt=""
        />
        <div class="min-w-0">
          <p class="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
            {{ food?.name }}
          </p>
          <p class="text-xs text-gray-400">{{ foodCalorieLabel(food) }}</p>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div v-if="isFixed">
          <label class="label" :for="`entry-qty-${entry.id}`">Quantity</label>
          <input
            :id="`entry-qty-${entry.id}`"
            v-model.number="quantity"
            type="number"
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

      <p class="text-sm font-medium text-emerald-600 dark:text-emerald-400">
        = {{ previewCalories }} kcal
      </p>

      <p v-if="formError" class="text-sm text-red-600 dark:text-red-400" role="alert">
        {{ formError }}
      </p>

      <div class="flex gap-2">
        <button type="submit" class="btn btn-primary" :disabled="saving">
          {{ saving ? 'Saving…' : 'Save' }}
        </button>
        <button type="button" class="btn btn-secondary" @click="cancel">Cancel</button>
      </div>
    </form>

    <div v-else class="flex items-center justify-between gap-3 py-3 px-3">
      <div class="flex items-center gap-3 min-w-0">
        <img
          v-if="food?.icon_url"
          :src="food.icon_url"
          class="w-9 h-9 rounded-lg object-cover flex-shrink-0"
          alt=""
        />
        <div class="min-w-0">
          <span class="text-sm text-gray-900 dark:text-gray-100 block truncate font-medium">
            {{ food?.name }}
          </span>
          <span class="text-xs text-gray-400 flex items-center gap-2 flex-wrap">
            <span v-if="amountLabel">{{ amountLabel }}</span>
            <span
              v-if="missingWeight"
              class="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400"
            >
              needs a weight
            </span>
            <span v-else-if="wasEdited" class="text-gray-300 dark:text-gray-600">edited</span>
          </span>
        </div>
      </div>

      <div class="flex items-center gap-1 flex-shrink-0">
        <span class="text-sm font-semibold text-gray-700 dark:text-gray-300 tabular-nums">
          {{ calories }} kcal
        </span>

        <template v-if="editable">
          <button
            type="button"
            class="icon-btn hover:text-emerald-600 dark:hover:text-emerald-400"
            :aria-label="`Edit ${food?.name}`"
            title="Edit"
            @click="startEdit"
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
                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
              />
            </svg>
          </button>

          <button
            v-if="!isToday"
            type="button"
            class="icon-btn hover:text-emerald-600 dark:hover:text-emerald-400"
            aria-label="Add a copy of this entry to today"
            title="Duplicate to today"
            :disabled="duplicating"
            @click="duplicate"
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
                d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
          </button>

          <button
            type="button"
            class="icon-btn hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
            :aria-label="`Remove ${food?.name}`"
            title="Remove"
            :disabled="removing"
            @click="remove"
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
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
              />
            </svg>
          </button>
        </template>
      </div>
    </div>
  </li>
</template>

<script setup>
import { computed, ref } from 'vue'
import { entryAmountLabel, entryCalories, foodCalorieLabel, isMissingWeight } from '../lib/calories'
import { formatDay, isFuture, isValidISODate } from '../lib/date'
import { errorMessage } from '../lib/errors'
import { useConfirm } from '../composables/useConfirm'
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
const { confirm } = useConfirm()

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
const wasEdited = computed(
  () =>
    Boolean(props.entry.updated_at && props.entry.created_at) &&
    props.entry.updated_at !== props.entry.created_at,
)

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

async function remove() {
  const confirmed = await confirm({
    title: 'Remove this entry?',
    message: `${food.value?.name ?? 'This entry'} will be removed from ${formatDay(props.entry.date, props.today)}.`,
    confirmLabel: 'Remove',
    destructive: true,
  })
  if (!confirmed) return

  removing.value = true
  try {
    const removed = await props.removeEntry(props.entry.id)
    toast.info('Entry removed.', {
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
    toast.success(`${food.value?.name ?? 'Entry'} added to today.`)
  } catch (error) {
    toast.error(errorMessage(error, 'Could not add this to today.'))
  } finally {
    duplicating.value = false
  }
}
</script>
