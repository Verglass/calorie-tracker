<template>
  <div>
    <div class="flex items-center justify-between mb-6">
      <div class="flex items-center gap-2">
        <h2 class="text-lg font-semibold text-gray-900 dark:text-gray-100">My Foods</h2>
        <span class="text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400">
          {{ foods.length }}
        </span>
      </div>
      <button @click="openAdd" class="btn btn-primary flex items-center gap-1.5">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
        </svg>
        Add Food
      </button>
    </div>

    <div v-if="foods.length === 0" class="card text-center py-12">
      <p class="text-gray-500 dark:text-gray-400 text-sm mb-4">
        No foods yet. Add your first food to get started.
      </p>
      <button @click="openAdd" class="btn btn-primary">+ Add Food</button>
    </div>

    <div v-else class="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <FoodListItem
        v-for="food in foods"
        :key="food.id"
        :food="food"
        @edit="openEdit(food)"
        @delete="handleDelete(food.id)"
      />
    </div>

    <!-- Add/Edit Modal -->
    <div
      v-if="showModal"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      @click.self="closeModal"
    >
      <div class="card w-full max-w-sm shadow-xl">
        <div class="flex items-center justify-between mb-5">
          <h3 class="text-base font-semibold text-gray-900 dark:text-gray-100">
            {{ editingFood ? 'Edit Food' : 'Add Food' }}
          </h3>
          <button @click="closeModal" class="p-1 rounded-md text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <FoodForm
          :food="editingFood"
          @save="handleSave"
          @cancel="closeModal"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useAuth } from '../composables/useAuth'
import { supabase } from '../supabase/client'
import FoodListItem from '../components/FoodListItem.vue'
import FoodForm from '../components/FoodForm.vue'

const { user } = useAuth()
const foods = ref([])
const showModal = ref(false)
const editingFood = ref(null)

async function loadFoods() {
  const { data, error } = await supabase
    .from('foods')
    .select('*')
    .order('name', { ascending: true })
  if (error) {
    console.error('Failed to load foods:', error)
    alert('Failed to load foods: ' + error.message)
    return
  }
  if (data) foods.value = data
}

function openAdd() {
  editingFood.value = null
  showModal.value = true
}

function openEdit(food) {
  editingFood.value = food
  showModal.value = true
}

function closeModal() {
  showModal.value = false
  editingFood.value = null
}

async function handleSave(foodData) {
  if (!user.value) {
    alert('You must be signed in to add foods.')
    return
  }

  try {
    if (editingFood.value) {
      const { error } = await supabase
        .from('foods')
        .update(foodData)
        .eq('id', editingFood.value.id)
      if (error) throw error
    } else {
      const { error } = await supabase
        .from('foods')
        .insert({ ...foodData, user_id: user.value.id })
      if (error) throw error
    }
    closeModal()
    await loadFoods()
  } catch (e) {
    console.error('Failed to save food:', e)
    alert('Failed to save food: ' + (e.message || 'Unknown error'))
  }
}

async function handleDelete(id) {
  if (!confirm('Delete this food?')) return
  try {
    const { error } = await supabase.from('foods').delete().eq('id', id)
    if (error) throw error
    await loadFoods()
  } catch (e) {
    console.error('Failed to delete food:', e)
    alert('Failed to delete: ' + e.message)
  }
}

onMounted(loadFoods)
</script>
