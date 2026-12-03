<template>
  <div class="card">
    <div class="flex items-center justify-between gap-3 mb-3">
      <h2 class="text-sm font-semibold text-gray-900 dark:text-gray-100">{{ title }}</h2>
      <span v-if="entries.length > 0" class="text-xs text-gray-500 dark:text-gray-400">
        {{ entries.length }} {{ entries.length === 1 ? 'item' : 'items' }}
      </span>
    </div>

    <ul v-if="showSkeleton" class="space-y-2" aria-hidden="true">
      <li v-for="row in 3" :key="row" class="skeleton h-14 w-full" />
    </ul>

    <p
      v-else-if="entries.length === 0"
      class="text-center py-8 text-sm text-gray-500 dark:text-gray-400"
    >
      {{ emptyMessage }}
    </p>

    <ul v-else class="-mx-2 space-y-0.5">
      <EntryRow
        v-for="entry in entries"
        :key="entry.id"
        :entry="entry"
        :editable="editable"
        :is-today="isToday"
        :today="today"
        :update-entry="updateEntry"
        :remove-entry="removeEntry"
        :restore-entry="restoreEntry"
        :duplicate-to-today="duplicateToToday"
      />
    </ul>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import EntryRow from './EntryRow.vue'

const props = defineProps({
  entries: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  loaded: { type: Boolean, default: false },
  isToday: { type: Boolean, default: false },
  editable: { type: Boolean, default: true },
  today: { type: String, required: true },
  updateEntry: { type: Function, required: true },
  removeEntry: { type: Function, required: true },
  restoreEntry: { type: Function, required: true },
  duplicateToToday: { type: Function, required: true },
})

const title = computed(() => (props.isToday ? "Today's entries" : 'Entries for this day'))
const emptyMessage = computed(() =>
  props.isToday ? 'Nothing logged yet today.' : 'Nothing was logged on this day.',
)
// Avoid showing "no entries" for a beat before the fetch resolves.
const showSkeleton = computed(() => props.entries.length === 0 && (props.loading || !props.loaded))
</script>
