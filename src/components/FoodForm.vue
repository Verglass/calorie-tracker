<template>
  <form class="space-y-3" @submit.prevent="handleSubmit">
    <div>
      <label class="label" for="food-name">Name</label>
      <input
        id="food-name"
        v-model="form.name"
        type="text"
        class="input"
        required
        maxlength="80"
        placeholder="e.g. Banana"
      />
    </div>

    <div>
      <label class="label">Icon</label>
      <div class="flex items-center gap-3">
        <img
          v-if="previewUrl"
          :src="previewUrl"
          class="w-10 h-10 rounded-lg object-cover flex-shrink-0"
          alt="Icon preview"
        />
        <div
          v-else
          class="w-10 h-10 rounded-lg bg-gray-100 dark:bg-gray-700 flex items-center justify-center text-gray-400 text-xs flex-shrink-0"
        >
          None
        </div>

        <label class="btn btn-secondary text-xs cursor-pointer">
          Choose image
          <input
            ref="fileInput"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
            class="hidden"
            @change="handleFile"
          />
        </label>

        <button
          v-if="previewUrl"
          type="button"
          class="text-xs text-gray-500 dark:text-gray-400 hover:text-red-500 underline"
          @click="removeIcon"
        >
          Remove
        </button>
      </div>
      <p class="text-xs text-gray-400 mt-1">PNG, JPEG, WebP, GIF or AVIF — up to 2 MB.</p>
    </div>

    <div>
      <label class="label" for="food-calorie-type">Calorie type</label>
      <select id="food-calorie-type" v-model="form.calorieType" class="input">
        <option value="fixed">Fixed calories (e.g. a can of Coke)</option>
        <option value="per_gram">Calories per gram (e.g. chicken breast)</option>
      </select>
    </div>

    <div>
      <label class="label" for="food-calorie-value">
        {{ form.calorieType === 'fixed' ? 'Calories' : 'Calories per gram' }}
      </label>
      <input
        id="food-calorie-value"
        v-model.number="form.calorieValue"
        type="number"
        :min="form.calorieType === 'fixed' ? 1 : 0.01"
        step="any"
        class="input"
        required
        :placeholder="form.calorieType === 'fixed' ? 'e.g. 140' : 'e.g. 1.65'"
      />
    </div>

    <p v-if="error" class="text-sm text-red-600 dark:text-red-400" role="alert">{{ error }}</p>

    <div class="flex gap-2 pt-2">
      <button type="submit" class="btn btn-primary flex-1" :disabled="saving">
        {{ saving ? 'Saving…' : food ? 'Update' : 'Add' }}
      </button>
      <button type="button" class="btn btn-secondary" :disabled="saving" @click="$emit('cancel')">
        Cancel
      </button>
    </div>
  </form>
</template>

<script setup>
import { onBeforeUnmount, ref } from 'vue'
import { validateIconFile } from '../supabase/client'

const props = defineProps({
  food: { type: Object, default: null },
  saving: { type: Boolean, default: false },
})

const emit = defineEmits(['save', 'cancel'])

const fileInput = ref(null)
const error = ref('')
const objectUrl = ref('')

const form = ref({
  name: props.food?.name ?? '',
  calorieType: props.food ? (props.food.calories != null ? 'fixed' : 'per_gram') : 'fixed',
  calorieValue: props.food?.calories ?? props.food?.calories_per_gram ?? null,
  iconFile: null,
  removeIcon: false,
})

const previewUrl = ref(props.food?.icon_url ?? '')

function revokeObjectUrl() {
  if (objectUrl.value) {
    URL.revokeObjectURL(objectUrl.value)
    objectUrl.value = ''
  }
}

function handleFile(event) {
  const file = event.target.files?.[0]
  if (!file) return

  const problem = validateIconFile(file)
  if (problem) {
    error.value = problem
    if (fileInput.value) fileInput.value.value = ''
    return
  }

  revokeObjectUrl()
  objectUrl.value = URL.createObjectURL(file)
  form.value.iconFile = file
  form.value.removeIcon = false
  previewUrl.value = objectUrl.value
  error.value = ''
}

function removeIcon() {
  revokeObjectUrl()
  form.value.iconFile = null
  form.value.removeIcon = true
  previewUrl.value = ''
  if (fileInput.value) fileInput.value.value = ''
}

onBeforeUnmount(revokeObjectUrl)

function handleSubmit() {
  error.value = ''

  const name = form.value.name.trim()
  if (!name) {
    error.value = 'Give this food a name.'
    return
  }

  const value = Number(form.value.calorieValue)
  if (!Number.isFinite(value) || value <= 0) {
    error.value = 'Enter a calorie value greater than 0.'
    return
  }

  const isFixed = form.value.calorieType === 'fixed'
  if (isFixed && value > 100000) {
    error.value = 'That calorie value looks too large.'
    return
  }

  emit('save', {
    name,
    calories: isFixed ? Math.round(value) : null,
    calories_per_gram: isFixed ? null : value,
    iconFile: form.value.iconFile,
    removeIcon: form.value.removeIcon,
  })
}
</script>
