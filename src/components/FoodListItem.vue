<template>
  <div class="card flex items-center gap-3 p-3 hover:shadow-md transition-shadow">
    <img
      v-if="food.icon_url"
      :src="food.icon_url"
      class="w-12 h-12 rounded-xl object-cover flex-shrink-0"
      alt=""
    />
    <div class="min-w-0 flex-1">
      <span class="text-sm font-semibold text-gray-900 dark:text-gray-100 block truncate">{{ food.name }}</span>
      <span class="text-xs text-gray-400">
        {{ food.calories ? food.calories + ' kcal' : food.calories_per_gram + ' kcal/g' }}
      </span>
    </div>
    <div class="flex gap-1 flex-shrink-0">
      <button
        @click="$emit('edit')"
        class="p-2 rounded-lg text-gray-400 hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 dark:hover:text-blue-400 transition-colors"
        title="Edit"
      >
        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
        </svg>
      </button>
      <button
        @click="$emit('delete')"
        class="p-2 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 dark:hover:text-red-400 transition-colors"
        title="Delete"
      >
        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      </button>
    </div>
  </div>
</template>

<script setup>
defineProps({
  food: { type: Object, required: true },
})
</script>
