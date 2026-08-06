<template>
  <div>
    <div class="flex items-center justify-between mb-6">
      <div class="flex items-center gap-2">
        <h2 class="text-lg font-semibold text-gray-900 dark:text-gray-100">History</h2>
        <span v-if="days.length" class="text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400">
          {{ days.length }} days
        </span>
      </div>
    </div>

    <div v-if="days.length === 0" class="card text-center py-12">
      <p class="text-gray-500 dark:text-gray-400 text-sm">
        No history yet. Start logging entries to see your history.
      </p>
    </div>

    <div v-else class="space-y-2">
      <HistoryDay v-for="day in days" :key="day.date" :day="day" />
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useAuth } from '../composables/useAuth'
import { supabase } from '../supabase/client'
import HistoryDay from '../components/HistoryDay.vue'

const { user } = useAuth()
const days = ref([])

async function loadHistory() {
  if (!user.value) return
  const { data, error } = await supabase
    .from('daily_totals')
    .select('*')
    .eq('user_id', user.value.id)
    .order('date', { ascending: false })
    .limit(90)
  if (error) {
    console.error('Failed to load history:', error)
    return
  }
  if (data) days.value = data
}

onMounted(loadHistory)
</script>
