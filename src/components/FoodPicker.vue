<template>
  <div class="card">
    <h2 class="text-sm font-medium text-gray-500 dark:text-gray-400 mb-4">Add Entry</h2>
    <form @submit.prevent="handleSubmit" class="space-y-4">
      <!-- Food selector with custom dropdown -->
      <div>
        <label class="label">Food</label>
        <div class="relative" ref="pickerRef">
          <!-- Trigger button -->
          <button
            type="button"
            @click="dropdownOpen = !dropdownOpen"
            class="w-full flex items-center gap-3 px-4 py-3 border-2 rounded-xl text-sm bg-white dark:bg-gray-800 text-left transition-colors"
            :class="[
              dropdownOpen
                ? 'border-emerald-500 ring-4 ring-emerald-500/20'
                : selectedFood
                  ? 'border-emerald-500/50 hover:border-emerald-500 text-gray-900 dark:text-gray-100'
                  : 'border-gray-300 dark:border-gray-600 text-gray-400 hover:border-gray-400 dark:hover:border-gray-500'
            ]"
          >
            <img
              v-if="selectedFood?.icon_url"
              :src="selectedFood.icon_url"
              class="w-8 h-8 rounded-md object-cover flex-shrink-0"
              alt=""
            />
            <div class="min-w-0 flex-1 truncate">
              {{ selectedFood ? selectedFood.name : 'Select a food…' }}
            </div>
            <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-gray-400 flex-shrink-0 transition-transform duration-200" :class="{ 'rotate-180': dropdownOpen }" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          <!-- Dropdown panel -->
          <div
            v-if="dropdownOpen"
            class="absolute z-40 mt-1 w-full max-h-64 overflow-auto border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl bg-white dark:bg-gray-800"
          >
            <div
              v-for="food in foods"
              :key="food.id"
              @click="selectFood(food.id)"
              class="flex items-center gap-3 px-3 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer transition-colors border-b border-gray-100 dark:border-gray-700/50 last:border-b-0"
              :class="{ 'bg-emerald-50 dark:bg-emerald-900/20': food.id === form.foodId }"
            >
              <img
                v-if="food.icon_url"
                :src="food.icon_url"
                class="w-9 h-9 rounded-lg object-cover flex-shrink-0"
                alt=""
              />
              <div class="min-w-0 flex-1">
                <span class="text-sm text-gray-900 dark:text-gray-100 block truncate font-medium">{{ food.name }}</span>
                <span class="text-xs text-gray-400">
                  {{ food.calories ? food.calories + ' kcal' : food.calories_per_gram + ' kcal/g' }}
                </span>
              </div>
            </div>
            <div v-if="foods.length === 0" class="px-3 py-6 text-center text-sm text-gray-400">
              No foods yet — add some in Foods tab
            </div>
          </div>
        </div>
      </div>

      <!-- Quantity / Weight inputs -->
      <div v-if="selectedFood?.calories" class="grid grid-cols-2 gap-3">
        <div>
          <label class="label">Quantity</label>
          <input
            v-model.number="form.quantity"
            type="number"
            min="1"
            class="input"
            required
          />
        </div>
        <div class="flex items-end pb-2">
          <span class="text-sm font-medium text-emerald-600 dark:text-emerald-400">
            = {{ form.quantity * selectedFood.calories }} kcal
          </span>
        </div>
      </div>

      <div v-if="selectedFood?.calories_per_gram" class="grid grid-cols-2 gap-3">
        <div>
          <label class="label">Weight (g)</label>
          <input
            v-model.number="form.weightGrams"
            type="number"
            min="1"
            class="input"
            required
          />
        </div>
        <div class="flex items-end pb-2">
          <span class="text-sm font-medium text-emerald-600 dark:text-emerald-400">
            = {{ Math.round(form.weightGrams * selectedFood.calories_per_gram) }} kcal
          </span>
        </div>
      </div>

      <div v-if="error" class="text-sm text-red-600 dark:text-red-400">{{ error }}</div>

      <button type="submit" class="btn btn-primary w-full text-base py-2.5" :disabled="loading">
        {{ loading ? 'Adding…' : 'Add Entry' }}
      </button>
    </form>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch, nextTick } from 'vue'
import { useAuth } from '../composables/useAuth'
import { supabase } from '../supabase/client'

const { user } = useAuth()
const foods = ref([])
const loading = ref(false)
const error = ref('')
const dropdownOpen = ref(false)
const form = ref({
  foodId: '',
  quantity: 1,
  weightGrams: 100,
})

const selectedFood = computed(() => foods.value.find(f => f.id === form.value.foodId))

watch(() => form.value.foodId, () => {
  form.value.quantity = 1
  form.value.weightGrams = 100
})

function selectFood(id) {
  form.value.foodId = id
  dropdownOpen.value = false
}

// Close dropdown when clicking outside
import { onBeforeUnmount } from 'vue'
const pickerRef = ref(null)
function handleClickOutside(e) {
  if (!dropdownOpen.value || !pickerRef.value) return
  if (pickerRef.value.contains(e.target)) return
  dropdownOpen.value = false
}
onMounted(() => {
  loadFoods()
  document.addEventListener('click', handleClickOutside)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', handleClickOutside)
})

async function loadFoods() {
  const { data, error: err } = await supabase
    .from('foods')
    .select('*')
    .order('name', { ascending: true })
  if (err) {
    console.error('Failed to load foods:', err)
    return
  }
  if (data) foods.value = data
}

async function handleSubmit() {
  error.value = ''
  if (!user.value) {
    error.value = 'You must be signed in.'
    return
  }
  loading.value = true

  try {
    const today = new Date().toISOString().split('T')[0]
    const food = selectedFood.value

    const entry = {
      user_id: user.value.id,
      food_id: form.value.foodId,
      date: today,
      quantity: food.calories ? form.value.quantity : 1,
      weight_grams: food.calories_per_gram ? form.value.weightGrams : null,
    }

    const { error: err } = await supabase.from('entries').insert(entry)

    if (err) throw err

    // Reset form
    form.value.foodId = ''
    form.value.quantity = 1
    form.value.weightGrams = 100
    // Refresh lists
    window.dispatchEvent(new CustomEvent('entry-added'))
  } catch (e) {
    error.value = e.message || 'Failed to add entry'
    console.error('FoodPicker error:', e)
  } finally {
    loading.value = false
  }
}
</script>
