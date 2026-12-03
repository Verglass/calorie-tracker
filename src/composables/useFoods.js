import { computed, readonly, ref } from 'vue'
import { supabase } from '../supabase/client'
import { registerUserCacheReset, useAuth } from './useAuth'
import { errorMessage } from '../lib/errors'

const FOOD_COLUMNS =
  'id, name, icon_url, icon_path, calories, calories_per_gram, is_archived, created_at, updated_at'

const activeFoods = ref([])
const archivedFoods = ref([])
const loading = ref(false)
const error = ref('')

let loaded = false

registerUserCacheReset(() => {
  activeFoods.value = []
  archivedFoods.value = []
  loading.value = false
  error.value = ''
  loaded = false
})

function byName(left, right) {
  return left.name.localeCompare(right.name, undefined, { sensitivity: 'base' })
}

function withoutId(list, id) {
  return list.filter((food) => food.id !== id)
}

function upsertLocal(food) {
  activeFoods.value = withoutId(activeFoods.value, food.id)
  archivedFoods.value = withoutId(archivedFoods.value, food.id)
  if (food.is_archived) {
    archivedFoods.value = [...archivedFoods.value, food].sort(byName)
  } else {
    activeFoods.value = [...activeFoods.value, food].sort(byName)
  }
}

/**
 * Shared, session-cached food database.
 *
 * Previously `Foods.vue` and `FoodPicker.vue` each fetched the whole list on
 * mount and threw it away on unmount; now the list survives navigation.
 */
export function useFoods() {
  const { user } = useAuth()

  async function load(force = false) {
    if (!user.value) return
    if (loaded && !force) return

    loading.value = true
    error.value = ''

    try {
      const { data, error: err } = await supabase
        .from('foods')
        .select(FOOD_COLUMNS)
        .order('name', { ascending: true })
      if (err) throw err

      const rows = data ?? []
      activeFoods.value = rows.filter((food) => !food.is_archived).sort(byName)
      archivedFoods.value = rows.filter((food) => food.is_archived).sort(byName)
      loaded = true
    } catch (e) {
      error.value = errorMessage(e, 'Failed to load your foods')
      throw e
    } finally {
      loading.value = false
    }
  }

  async function createFood(input) {
    const userId = user.value?.id
    if (!userId) throw new Error('You must be signed in.')

    const { data, error: err } = await supabase
      .from('foods')
      .insert({ ...input, user_id: userId })
      .select(FOOD_COLUMNS)
      .single()
    if (err) throw err

    upsertLocal(data)
    return data
  }

  async function updateFood(id, patch) {
    const { data, error: err } = await supabase
      .from('foods')
      .update(patch)
      .eq('id', id)
      .select(FOOD_COLUMNS)
      .single()
    if (err) throw err

    upsertLocal(data)
    return data
  }

  /** Soft delete: entries that reference the food keep working. */
  async function setArchived(id, archived) {
    return updateFood(id, { is_archived: archived })
  }

  /**
   * Hard delete. Fails with a foreign-key violation when the food still has
   * logged entries (ON DELETE RESTRICT) — callers should offer archiving.
   */
  async function deleteFood(id) {
    const { error: err } = await supabase.from('foods').delete().eq('id', id)
    if (err) throw err
    activeFoods.value = withoutId(activeFoods.value, id)
    archivedFoods.value = withoutId(archivedFoods.value, id)
  }

  const hasFoods = computed(() => activeFoods.value.length > 0 || archivedFoods.value.length > 0)

  return {
    foods: readonly(activeFoods),
    archivedFoods: readonly(archivedFoods),
    hasFoods,
    loading: readonly(loading),
    error: readonly(error),
    load,
    createFood,
    updateFood,
    setArchived,
    deleteFood,
  }
}
