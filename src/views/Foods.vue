<template>
  <div>
    <div class="flex items-center justify-between gap-3 mb-4 flex-wrap">
      <div class="flex items-center gap-2">
        <h2 class="text-lg font-semibold text-gray-900 dark:text-gray-100">My Foods</h2>
        <span
          class="text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400"
        >
          {{ foods.length }}
        </span>
      </div>
      <button type="button" class="btn btn-primary" @click="openAdd">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="h-4 w-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
        </svg>
        Add Food
      </button>
    </div>

    <!-- Controls -->
    <div v-if="hasFoods" class="flex gap-2 mb-4 flex-wrap">
      <input
        v-model="search"
        type="search"
        class="input flex-1 min-w-0 basis-40"
        placeholder="Search foods…"
        aria-label="Search foods"
      />
      <select v-model="sort" class="input w-auto" aria-label="Sort foods">
        <option value="name">Name</option>
        <option value="recent">Newest</option>
      </select>
      <label v-if="archivedFoods.length > 0" class="chip cursor-pointer select-none">
        <input v-model="showArchived" type="checkbox" class="rounded" />
        Archived ({{ archivedFoods.length }})
      </label>
    </div>

    <!-- Load failure -->
    <div v-if="error" class="card border-red-200 dark:border-red-900/50 text-center py-10">
      <p class="text-sm text-red-600 dark:text-red-400 mb-4" role="alert">{{ error }}</p>
      <button type="button" class="btn btn-secondary" @click="retryLoad">Try again</button>
    </div>

    <!-- Loading -->
    <div
      v-else-if="loading && !hasFoods"
      class="grid grid-cols-1 sm:grid-cols-2 gap-3"
      aria-hidden="true"
    >
      <div v-for="row in 4" :key="row" class="skeleton h-20 w-full" />
    </div>

    <!-- Empty -->
    <div v-else-if="!hasFoods" class="card text-center py-12">
      <p class="text-gray-500 dark:text-gray-400 text-sm mb-4">
        No foods yet. Add your first food to get started.
      </p>
      <button type="button" class="btn btn-primary" @click="openAdd">Add Food</button>
    </div>

    <div v-else-if="visibleFoods.length === 0" class="card text-center py-10">
      <p class="text-sm text-gray-500 dark:text-gray-400">No foods match “{{ search }}”.</p>
    </div>

    <!-- List -->
    <div v-else class="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <FoodListItem
        v-for="food in visibleFoods"
        :key="food.id"
        :food="food"
        @edit="openEdit(food)"
        @archive="handleArchive(food)"
        @restore="handleRestore(food)"
        @delete="handleDelete(food)"
      />
    </div>

    <AppModal :open="showModal" :title="editingFood ? 'Edit food' : 'Add food'" @close="closeModal">
      <FoodForm :food="editingFood" :saving="saving" @save="handleSave" @cancel="closeModal" />
    </AppModal>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppModal from '../components/AppModal.vue'
import FoodForm from '../components/FoodForm.vue'
import FoodListItem from '../components/FoodListItem.vue'
import { useAuth } from '../composables/useAuth'
import { useFoods } from '../composables/useFoods'
import { useConfirm } from '../composables/useConfirm'
import { useToast } from '../composables/useToast'
import { deleteFoodIcon, resolveIconPath, uploadFoodIcon } from '../supabase/client'
import { errorMessage, isForeignKeyViolation } from '../lib/errors'

const { user } = useAuth()
const toast = useToast()
const { confirm } = useConfirm()

const {
  foods,
  archivedFoods,
  hasFoods,
  loading,
  error,
  load,
  createFood,
  updateFood,
  setArchived,
  deleteFood,
} = useFoods()

const search = ref('')
const debouncedSearch = ref('')
const sort = ref('name')
const showArchived = ref(false)
const showModal = ref(false)
const editingFood = ref(null)
const saving = ref(false)

let searchTimer = null

watch(search, (value) => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    debouncedSearch.value = value
  }, 150)
})

onBeforeUnmount(() => clearTimeout(searchTimer))

const visibleFoods = computed(() => {
  const needle = debouncedSearch.value.trim().toLowerCase()
  const combined = showArchived.value ? [...foods.value, ...archivedFoods.value] : [...foods.value]

  const matched = needle
    ? combined.filter((food) => food.name.toLowerCase().includes(needle))
    : combined

  return matched.sort((left, right) => {
    if (sort.value === 'recent') {
      return String(right.created_at ?? '').localeCompare(String(left.created_at ?? ''))
    }
    return left.name.localeCompare(right.name, undefined, { sensitivity: 'base' })
  })
})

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

async function retryLoad() {
  try {
    await load(true)
  } catch {
    // The message is already in `error`.
  }
}

onMounted(() => {
  load().catch(() => {
    // The message is already in `error`.
  })
})

async function handleSave(payload) {
  const previous = editingFood.value
  const userId = user.value?.id
  if (!userId) {
    toast.error('You must be signed in.')
    return
  }

  saving.value = true
  let uploaded = null

  try {
    let iconUrl = previous?.icon_url ?? null
    let iconPath = previous?.icon_path ?? null

    if (payload.iconFile) {
      uploaded = await uploadFoodIcon(payload.iconFile, userId)
      iconUrl = uploaded.publicUrl
      iconPath = uploaded.path
    } else if (payload.removeIcon) {
      iconUrl = null
      iconPath = null
    }

    const foodData = {
      name: payload.name,
      calories: payload.calories,
      calories_per_gram: payload.calories_per_gram,
      icon_url: iconUrl,
      icon_path: iconPath,
    }

    const saved = previous ? await updateFood(previous.id, foodData) : await createFood(foodData)

    // Only remove the superseded storage object once the row is safely saved.
    const previousPath = resolveIconPath(previous)
    if (previousPath && previousPath !== saved.icon_path) {
      await deleteFoodIcon(previousPath)
    }

    closeModal()
    toast.success(previous ? 'Food updated.' : 'Food added.')
  } catch (e) {
    // Don't leave an orphaned upload behind if the database write failed.
    if (uploaded) await deleteFoodIcon(uploaded.path)
    toast.error(errorMessage(e, 'Failed to save the food.'))
  } finally {
    saving.value = false
  }
}

async function handleArchive(food) {
  try {
    await setArchived(food.id, true)
    toast.success(`${food.name} archived. Its history is kept.`)
  } catch (e) {
    toast.error(errorMessage(e, 'Failed to archive the food.'))
  }
}

async function handleRestore(food) {
  try {
    await setArchived(food.id, false)
    toast.success(`${food.name} restored.`)
  } catch (e) {
    toast.error(errorMessage(e, 'Failed to restore the food.'))
  }
}

async function handleDelete(food) {
  const confirmed = await confirm({
    title: 'Delete permanently?',
    message: `${food.name} will be removed for good. This cannot be undone.`,
    confirmLabel: 'Delete',
    destructive: true,
  })
  if (!confirmed) return

  try {
    await deleteFood(food.id)
  } catch (e) {
    if (isForeignKeyViolation(e)) {
      toast.error(`${food.name} has logged entries and can only be archived.`)
    } else {
      toast.error(errorMessage(e, 'Failed to delete the food.'))
    }
    return
  }

  // Best-effort icon cleanup; the row is already gone.
  await deleteFoodIcon(resolveIconPath(food))
  toast.success(`${food.name} deleted.`)
}
</script>
