<template>
  <form @submit.prevent="handleSubmit" class="space-y-3">
    <div>
      <label class="label">Name</label>
      <input v-model="form.name" type="text" class="input" required placeholder="e.g. Banana" />
    </div>

    <div>
      <label class="label">Icon</label>
      <div class="flex items-center gap-3">
        <img
          v-if="previewUrl"
          :src="previewUrl"
          class="w-10 h-10 rounded-lg object-cover"
          alt="Preview"
        />
        <div v-else class="w-10 h-10 rounded-lg bg-gray-100 dark:bg-gray-700 flex items-center justify-center text-gray-400 text-xs">
          No icon
        </div>
        <label class="btn btn-secondary text-xs cursor-pointer">
          Choose image
          <input type="file" accept="image/*" class="hidden" @change="handleFile" />
        </label>
      </div>
    </div>

    <div>
      <label class="label">Calorie type</label>
      <select v-model="form.calorieType" class="input">
        <option value="fixed">Fixed calories (e.g. a can of Coke)</option>
        <option value="per_gram">Calories per gram (e.g. chicken breast)</option>
      </select>
    </div>

    <div>
      <label class="label">
        {{ form.calorieType === 'fixed' ? 'Calories' : 'Calories per gram' }}
      </label>
      <input
        v-model.number="form.calorieValue"
        type="number"
        min="0.01"
        step="any"
        class="input"
        required
        :placeholder="form.calorieType === 'fixed' ? 'e.g. 140' : 'e.g. 1.65'"
      />
    </div>

    <div v-if="error" class="text-sm text-red-600 dark:text-red-400">{{ error }}</div>

    <div class="flex gap-2 pt-2">
      <button type="submit" class="btn btn-primary flex-1" :disabled="loading">
        {{ loading ? 'Saving…' : (food ? 'Update' : 'Add') }}
      </button>
      <button type="button" @click="$emit('cancel')" class="btn btn-secondary">
        Cancel
      </button>
    </div>
  </form>
</template>

<script setup>
import { ref, watch } from 'vue'
import { useAuth } from '../composables/useAuth'
import { uploadFoodIcon, deleteFoodIcon, extractStoragePath } from '../supabase/client'

const props = defineProps({
  food: { type: Object, default: null },
})

const { user } = useAuth()
const emit = defineEmits(['save', 'cancel'])

const calorieTypeMap = { fixed: 'calories', per_gram: 'calories_per_gram' }

// Determine initial calorie type from existing food data
const initialType = props.food
  ? (props.food.calories ? 'fixed' : 'per_gram')
  : 'fixed'

const form = ref({
  name: props.food?.name || '',
  calorieType: initialType,
  calorieValue: props.food?.calories || props.food?.calories_per_gram || null,
  iconFile: null,
  iconUrl: props.food?.icon_url || null,
})

const previewUrl = ref(props.food?.icon_url || null)
const error = ref('')
const loading = ref(false)

// Store the old icon's storage path so we can delete it when replaced
const oldIconPath = props.food?.icon_url ? extractStoragePath(props.food.icon_url) : null

watch(() => form.value.iconFile, (file) => {
  if (file) {
    previewUrl.value = URL.createObjectURL(file)
  } else if (props.food?.icon_url) {
    previewUrl.value = props.food.icon_url
  }
})

function handleFile(e) {
  const file = e.target.files[0]
  if (file) form.value.iconFile = file
}

async function handleSubmit() {
  error.value = ''
  loading.value = true

  try {
    if (!user.value) throw new Error('You must be signed in.')

    let iconUrl = form.value.iconUrl

    // Upload new icon if a file was selected
    if (form.value.iconFile) {
      // Delete old icon from storage if editing
      if (oldIconPath) {
        await deleteFoodIcon(oldIconPath)
      }
      const result = await uploadFoodIcon(form.value.iconFile, user.value.id)
      iconUrl = result.publicUrl
    }

    const key = calorieTypeMap[form.value.calorieType]
    const foodData = {
      name: form.value.name,
      icon_url: iconUrl,
      [key]: form.value.calorieType === 'fixed'
        ? Math.round(form.value.calorieValue)
        : form.value.calorieValue,
      [key === 'calories' ? 'calories_per_gram' : 'calories']: null,
    }

    emit('save', foodData)
  } catch (e) {
    error.value = e.message || 'Failed to save food'
    console.error('FoodForm error:', e)
  } finally {
    loading.value = false
  }
}
</script>
