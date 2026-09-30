<template>
  <div class="card flex items-center gap-3 p-3" :class="{ 'opacity-70': food.is_archived }">
    <img
      v-if="food.icon_url"
      :src="food.icon_url"
      class="w-12 h-12 rounded-xl object-cover flex-shrink-0"
      alt=""
    />
    <div
      v-else
      class="w-12 h-12 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-300 dark:text-gray-600 text-xs flex-shrink-0"
      aria-hidden="true"
    >
      —
    </div>

    <div class="min-w-0 flex-1">
      <span class="text-sm font-semibold text-gray-900 dark:text-gray-100 block truncate">
        {{ food.name }}
      </span>
      <span class="text-xs text-gray-400 flex items-center gap-2">
        {{ calorieLabel }}
        <span
          v-if="food.is_archived"
          class="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400"
        >
          archived
        </span>
      </span>
    </div>

    <div class="flex gap-1 flex-shrink-0">
      <button
        type="button"
        class="icon-btn hover:text-emerald-600 dark:hover:text-emerald-400"
        :aria-label="`Edit ${food.name}`"
        title="Edit"
        @click="$emit('edit')"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="h-4 w-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
          />
        </svg>
      </button>

      <button
        v-if="food.is_archived"
        type="button"
        class="icon-btn hover:text-emerald-600 dark:hover:text-emerald-400"
        :aria-label="`Restore ${food.name}`"
        title="Restore"
        @click="$emit('restore')"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="h-4 w-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
          />
        </svg>
      </button>

      <button
        v-else
        type="button"
        class="icon-btn hover:text-amber-600 dark:hover:text-amber-400"
        :aria-label="`Archive ${food.name}`"
        title="Archive"
        @click="$emit('archive')"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="h-4 w-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4"
          />
        </svg>
      </button>

      <button
        v-if="food.is_archived"
        type="button"
        class="icon-btn hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
        :aria-label="`Delete ${food.name} permanently`"
        title="Delete permanently"
        @click="$emit('delete')"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="h-4 w-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
          />
        </svg>
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { foodCalorieLabel } from '../lib/calories'

const props = defineProps({
  food: { type: Object, required: true },
})

defineEmits(['edit', 'archive', 'restore', 'delete'])

const calorieLabel = computed(() => foodCalorieLabel(props.food))
</script>
