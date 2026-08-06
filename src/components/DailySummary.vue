<template>
  <div class="card">
    <div class="flex items-center justify-between mb-3">
      <h2 class="text-sm font-medium text-gray-500 dark:text-gray-400">Today</h2>
      <button
        @click="showGoalEditor = true"
        class="text-xs px-2.5 py-1 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
      >
        Goal: {{ goal }} kcal
      </button>
    </div>
    <div class="flex items-end gap-3">
      <div>
        <span class="text-4xl font-bold text-gray-900 dark:text-gray-100">{{ total }}</span>
        <span class="text-sm text-gray-500 dark:text-gray-400 ml-1">/ {{ goal }} kcal</span>
      </div>
      <div class="text-sm mb-1.5 font-medium" :class="remainingTextClass">
        {{ remaining >= 0 ? remaining + ' remaining' : Math.abs(remaining) + ' over' }}
      </div>
    </div>
    <div class="mt-4 h-3 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
      <div
        class="h-full rounded-full transition-all duration-500 ease-out"
        :class="barClass"
        :style="{ width: Math.min(progress, 100) + '%' }"
      />
    </div>

    <!-- Goal editor popup -->
    <div v-if="showGoalEditor" class="mt-4 p-4 bg-gray-50 dark:bg-gray-800 rounded-xl">
      <label class="label">Daily Goal (kcal)</label>
      <div class="flex gap-2">
        <input v-model.number="newGoal" type="number" min="500" max="10000" class="input" />
        <button @click="saveGoal" class="btn btn-primary">Save</button>
        <button @click="showGoalEditor = false" class="btn btn-secondary">Cancel</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useAuth } from '../composables/useAuth'
import { supabase } from '../supabase/client'

const { user } = useAuth()
const total = ref(0)
const goal = ref(2000)
const showGoalEditor = ref(false)
const newGoal = ref(2000)

const remaining = computed(() => goal.value - total.value)
const progress = computed(() => (total.value / goal.value) * 100)

const remainingTextClass = computed(() =>
  remaining.value < 0 ? 'text-red-500' : 'text-gray-500 dark:text-gray-400'
)

const barClass = computed(() => {
  if (progress.value > 100) return 'bg-gradient-to-r from-amber-500 to-red-500'
  if (progress.value > 85) return 'bg-gradient-to-r from-emerald-400 to-amber-500'
  return 'bg-gradient-to-r from-emerald-500 to-emerald-400'
})

async function loadToday() {
  if (!user.value) return

  // Load profile goal
  const { data: profile, error: profileErr } = await supabase
    .from('profiles')
    .select('daily_goal')
    .eq('id', user.value.id)
    .single()
  if (profileErr) {
    console.error('Failed to load profile:', profileErr)
    return
  }
  if (profile) {
    goal.value = profile.daily_goal
    newGoal.value = profile.daily_goal
  }

  // Load today's entries
  const today = new Date().toISOString().split('T')[0]
  const { data: entries, error: entriesErr } = await supabase
    .from('entries')
    .select(`
      quantity,
      weight_grams,
      foods (calories, calories_per_gram)
    `)
    .eq('date', today)
    .eq('user_id', user.value.id)

  if (entriesErr) {
    console.error('Failed to load entries:', entriesErr)
    return
  }

  if (entries) {
    total.value = Math.round(
      entries.reduce((sum, e) => {
        const food = e.foods
        if (food.calories) return sum + food.calories * e.quantity
        if (food.calories_per_gram && e.weight_grams) return sum + food.calories_per_gram * e.weight_grams
        return sum
      }, 0)
    )
  }
}

async function saveGoal() {
  if (!user.value) return
  if (newGoal.value < 500 || newGoal.value > 10000) {
    alert('Goal must be between 500 and 10000.')
    return
  }
  const { error } = await supabase
    .from('profiles')
    .update({ daily_goal: newGoal.value })
    .eq('id', user.value.id)
  if (error) {
    console.error('Failed to save goal:', error)
    alert('Failed to save goal: ' + error.message)
    return
  }
  goal.value = newGoal.value
  showGoalEditor.value = false
}

function onEntryAdded() {
  loadToday()
}

onMounted(() => {
  loadToday()
  window.addEventListener('entry-added', onEntryAdded)
})

onUnmounted(() => {
  window.removeEventListener('entry-added', onEntryAdded)
})
</script>
