<template>
  <div class="card">
    <h2 class="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3">{{ heading }}</h2>

    <form class="space-y-3" @submit.prevent="handleSubmit">
      <div>
        <label class="sr-only" for="food-combobox">Food</label>

        <div ref="wrapperRef" class="relative">
          <input
            id="food-combobox"
            ref="inputRef"
            v-model="query"
            type="text"
            class="input pr-11 sm:pr-9"
            role="combobox"
            aria-controls="food-listbox"
            aria-autocomplete="list"
            :aria-expanded="open ? 'true' : 'false'"
            :aria-activedescendant="activeOptionId"
            :disabled="disabled"
            autocomplete="off"
            placeholder="Search your foods…"
            @focus="openDropdown"
            @input="openDropdown"
            @keydown.down.prevent="moveActive(1)"
            @keydown.up.prevent="moveActive(-1)"
            @keydown.enter.prevent="onEnter"
            @keydown.esc="closeDropdown"
            @keydown.tab="closeDropdown"
          />

          <button
            v-if="query"
            type="button"
            class="absolute right-1.5 top-1/2 -translate-y-1/2 icon-btn"
            aria-label="Clear search"
            @click="clearQuery"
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
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          <ul
            v-if="open"
            id="food-listbox"
            role="listbox"
            aria-label="Foods"
            class="absolute z-40 mt-1 w-full max-h-64 overflow-auto border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl bg-white dark:bg-gray-800"
          >
            <li
              v-for="(food, index) in matches"
              :id="optionId(food)"
              :key="food.id"
              role="option"
              :aria-selected="index === activeIndex"
              class="flex items-center gap-3 px-3 py-2.5 cursor-pointer transition-colors border-b border-gray-100 dark:border-gray-700/50 last:border-b-0"
              :class="
                index === activeIndex
                  ? 'bg-emerald-50 dark:bg-emerald-900/20'
                  : 'hover:bg-gray-50 dark:hover:bg-gray-700'
              "
              @mouseenter="activeIndex = index"
              @click="selectFood(food)"
            >
              <FoodIcon :food="food" size-class="w-9 h-9 text-sm" />
              <div class="min-w-0 flex-1">
                <span class="text-sm text-gray-900 dark:text-gray-100 block truncate font-medium">
                  {{ food.name }}
                </span>
                <span class="text-xs text-gray-500 dark:text-gray-400">{{
                  foodCalorieLabel(food)
                }}</span>
              </div>
              <span
                v-if="food.is_archived"
                class="text-[10px] uppercase tracking-wide text-gray-400"
              >
                archived
              </span>
            </li>

            <li
              v-if="matches.length === 0"
              class="px-3 py-6 text-center text-sm text-gray-400"
              role="presentation"
            >
              {{
                foods.length === 0
                  ? 'No foods yet — add some in the Foods tab.'
                  : 'No foods match that search.'
              }}
            </li>
          </ul>
        </div>

        <div v-if="selectedFood" class="mt-2 flex items-center gap-2">
          <span class="chip">
            <FoodIcon :food="selectedFood" size-class="w-5 h-5 text-[10px] !rounded-md" />
            {{ selectedFood.name }}
            <button
              type="button"
              class="-mr-1 p-1 hover:text-red-500"
              :aria-label="`Clear the selected food (${selectedFood.name})`"
              @click="clearSelection"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="h-3 w-3"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
              >
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </span>
        </div>
      </div>

      <div v-if="selectedFood" class="flex items-end gap-3">
        <div v-if="isFixed" class="flex-1">
          <label class="label" for="entry-quantity">Quantity</label>
          <div class="flex items-center gap-2">
            <button
              type="button"
              class="btn btn-secondary px-0 w-11 text-lg"
              aria-label="One less"
              :disabled="quantity <= 1"
              @click="quantity = Math.max(1, (Number(quantity) || 1) - 1)"
            >
              −
            </button>
            <input
              id="entry-quantity"
              ref="amountRef"
              v-model.number="quantity"
              type="number"
              inputmode="numeric"
              enterkeyhint="done"
              class="input text-center"
              min="1"
              step="1"
              required
            />
            <button
              type="button"
              class="btn btn-secondary px-0 w-11 text-lg"
              aria-label="One more"
              @click="quantity = (Number(quantity) || 0) + 1"
            >
              +
            </button>
          </div>
        </div>
        <div v-else class="flex-1">
          <label class="label" for="entry-weight">Weight (g)</label>
          <input
            id="entry-weight"
            ref="amountRef"
            v-model.number="weightGrams"
            type="number"
            inputmode="numeric"
            enterkeyhint="done"
            class="input"
            min="1"
            step="1"
            required
          />
        </div>
        <p
          class="pb-2.5 sm:pb-2 text-base font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap"
        >
          = {{ previewCalories }} kcal
        </p>
      </div>

      <p v-if="error" class="text-sm text-red-600 dark:text-red-400" role="alert">{{ error }}</p>
      <p v-else-if="disabled" class="text-sm text-gray-400">{{ disabledReason }}</p>

      <button
        type="submit"
        class="btn btn-primary w-full text-base py-2.5"
        :disabled="loading || disabled || !selectedFood"
      >
        {{ loading ? 'Adding…' : buttonLabel }}
      </button>
    </form>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import FoodIcon from './FoodIcon.vue'
import { useFoods } from '../composables/useFoods'
import { entryCalories, foodCalorieLabel } from '../lib/calories'
import { errorMessage } from '../lib/errors'

const props = defineProps({
  /** Async command that persists the entry on this day. */
  addEntry: { type: Function, required: true },
  disabled: { type: Boolean, default: false },
  disabledReason: { type: String, default: 'This day is not available right now.' },
  heading: { type: String, default: 'Add entry' },
  submitLabel: { type: String, default: 'Add entry' },
})

const { foods, load: loadFoods } = useFoods()

const wrapperRef = ref(null)
const inputRef = ref(null)
const amountRef = ref(null)

const query = ref('')
const open = ref(false)
const activeIndex = ref(0)
const selectedFoodId = ref('')
const quantity = ref(1)
const weightGrams = ref(100)
const loading = ref(false)
const error = ref('')

const MAX_RESULTS = 50

const selectedFood = computed(
  () => foods.value.find((food) => food.id === selectedFoodId.value) ?? null,
)
const isFixed = computed(() => selectedFood.value?.calories != null)

const matches = computed(() => {
  const needle = query.value.trim().toLowerCase()
  const list = needle
    ? foods.value.filter((food) => food.name.toLowerCase().includes(needle))
    : foods.value
  return list.slice(0, MAX_RESULTS)
})

// Falls back to the first match so a shrinking list can never leave the
// active index pointing at nothing.
const activeMatch = computed(() => matches.value[activeIndex.value] ?? matches.value[0] ?? null)

const activeOptionId = computed(() =>
  open.value && activeMatch.value ? optionId(activeMatch.value) : undefined,
)

const previewCalories = computed(() =>
  entryCalories({
    quantity: quantity.value,
    weight_grams: weightGrams.value,
    foods: selectedFood.value,
  }),
)

const buttonLabel = computed(() => props.submitLabel)

function optionId(food) {
  return `food-option-${food.id}`
}

function openDropdown() {
  if (props.disabled) return
  open.value = true
  const selectedIndex = matches.value.findIndex((food) => food.id === selectedFoodId.value)
  activeIndex.value = selectedIndex === -1 ? 0 : selectedIndex
}

function closeDropdown() {
  open.value = false
}

function clearQuery() {
  query.value = ''
  inputRef.value?.focus()
  openDropdown()
}

function clearSelection() {
  selectedFoodId.value = ''
  query.value = ''
  error.value = ''
  inputRef.value?.focus()
}

function selectFood(food) {
  selectedFoodId.value = food.id
  query.value = ''
  open.value = false
  error.value = ''
  // Per-gram foods need a weight; fixed foods need a sensible quantity.
  quantity.value = 1
  weightGrams.value = 100
  // Straight to the amount, with its value selected so typing replaces it.
  nextTick(() => {
    amountRef.value?.focus()
    amountRef.value?.select()
  })
}

function moveActive(step) {
  if (!open.value) {
    openDropdown()
    return
  }
  const count = matches.value.length
  if (count === 0) return
  activeIndex.value = (activeIndex.value + step + count) % count
  nextTick(() => {
    const element = document.getElementById(activeOptionId.value ?? '')
    element?.scrollIntoView({ block: 'nearest' })
  })
}

function onEnter() {
  if (open.value && activeMatch.value) {
    selectFood(activeMatch.value)
    return
  }
  if (selectedFood.value) handleSubmit()
}

function handleClickOutside(event) {
  if (!open.value || !wrapperRef.value) return
  if (wrapperRef.value.contains(event.target)) return
  open.value = false
}

// Switching foods resets the amount inputs.
watch(selectedFoodId, () => {
  quantity.value = 1
  weightGrams.value = 100
})

onMounted(() => {
  loadFoods().catch(() => {
    // `useFoods` records the message; the picker just shows an empty list.
  })
  document.addEventListener('click', handleClickOutside)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', handleClickOutside)
})

async function handleSubmit() {
  error.value = ''
  const food = selectedFood.value

  if (!food) {
    error.value = 'Pick a food first.'
    return
  }
  if (props.disabled) return

  const payload = { foodId: food.id }
  if (food.calories != null) {
    const nextQuantity = Number(quantity.value)
    if (!Number.isInteger(nextQuantity) || nextQuantity < 1) {
      error.value = 'Quantity must be a whole number of at least 1.'
      return
    }
    payload.quantity = nextQuantity
    payload.weightGrams = null
  } else {
    const nextWeight = Number(weightGrams.value)
    if (!Number.isFinite(nextWeight) || nextWeight <= 0) {
      error.value = 'Enter a weight in grams greater than 0.'
      return
    }
    payload.quantity = 1
    payload.weightGrams = Math.round(nextWeight)
  }

  loading.value = true
  try {
    await props.addEntry(payload)
    // Keep the food selected so logging several portions is quick.
    quantity.value = 1
    weightGrams.value = 100
    query.value = ''
  } catch (e) {
    error.value = errorMessage(e, 'Failed to add the entry.')
  } finally {
    loading.value = false
  }
}
</script>
