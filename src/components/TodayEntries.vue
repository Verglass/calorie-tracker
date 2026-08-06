<template>
  <div class="card">
    <h2 class="text-sm font-medium text-gray-500 dark:text-gray-400 mb-3">Today's Entries</h2>
    <div v-if="entries.length === 0" class="text-center py-8 text-gray-400 dark:text-gray-500 text-sm">
      No entries yet today
    </div>
    <ul v-else class="space-y-2">
      <li
        v-for="entry in entries"
        :key="entry.id"
        class="flex items-center justify-between py-3 px-3 rounded-lg bg-gray-50 dark:bg-gray-800/50 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
      >
        <div class="flex items-center gap-3 min-w-0">
          <img
            v-if="entry.foods.icon_url"
            :src="entry.foods.icon_url"
            class="w-9 h-9 rounded-lg object-cover flex-shrink-0"
            alt=""
          />
          <div class="min-w-0">
            <span class="text-sm text-gray-900 dark:text-gray-100 block truncate font-medium">{{ entry.foods.name }}</span>
            <span class="text-xs text-gray-400">
              {{ entry.quantity > 1 ? entry.quantity + '× ' : '' }}
              {{ entry.weight_grams ? entry.weight_grams + 'g' : '' }}
            </span>
          </div>
        </div>
        <div class="flex items-center gap-3 flex-shrink-0">
          <span class="text-sm font-semibold text-gray-700 dark:text-gray-300">{{ entryCalories(entry) }} kcal</span>
          <button
            @click="handleDelete(entry.id)"
            class="p-2 rounded-lg text-gray-300 dark:text-gray-600 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 dark:hover:text-red-400 transition-colors"
            title="Delete"
          >
            <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </li>
    </ul>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useAuth } from '../composables/useAuth'
import { supabase } from '../supabase/client'

const { user } = useAuth()
const entries = ref([])

function entryCalories(entry) {
  const food = entry.foods
  if (food.calories) return food.calories * entry.quantity
  return Math.round(food.calories_per_gram * entry.weight_grams)
}

async function loadEntries() {
  if (!user.value) return
  const today = new Date().toISOString().split('T')[0]
  const { data, error } = await supabase
    .from('entries')
    .select(`
      id,
      quantity,
      weight_grams,
      foods (id, name, icon_url, calories, calories_per_gram)
    `)
    .eq('date', today)
    .eq('user_id', user.value.id)
    .order('created_at', { ascending: true })
  if (error) {
    console.error('Failed to load entries:', error)
    return
  }
  if (data) entries.value = data
}

async function handleDelete(id) {
  if (!confirm('Remove this entry?')) return
  const { error } = await supabase.from('entries').delete().eq('id', id)
  if (error) {
    console.error('Failed to delete entry:', error)
    alert('Failed to delete: ' + error.message)
    return
  }
  await loadEntries()
  window.dispatchEvent(new CustomEvent('entry-added')) // refresh summary
}

function onEntryAdded() {
  loadEntries()
}

onMounted(() => {
  loadEntries()
  window.addEventListener('entry-added', onEntryAdded)
})

onUnmounted(() => {
  window.removeEventListener('entry-added', onEntryAdded)
})
</script>
