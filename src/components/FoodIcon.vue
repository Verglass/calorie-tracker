<template>
  <img
    v-if="food?.icon_url"
    :src="food.icon_url"
    class="rounded-xl object-cover flex-shrink-0"
    :class="sizeClass"
    alt=""
    loading="lazy"
  />
  <div
    v-else
    class="rounded-xl flex items-center justify-center flex-shrink-0 font-semibold"
    :class="[sizeClass, tint]"
    aria-hidden="true"
  >
    {{ initial }}
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  food: { type: Object, default: null },
  /** Tailwind size + text classes, e.g. 'w-10 h-10 text-sm'. */
  sizeClass: { type: String, default: 'w-10 h-10 text-sm' },
})

const TINTS = [
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
  'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
  'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300',
]

const name = computed(() => props.food?.name?.trim() ?? '')
const initial = computed(() => name.value.charAt(0).toUpperCase() || '?')
// Same food, same colour, every time.
const tint = computed(() => {
  let hash = 0
  for (const char of name.value) hash = (hash * 31 + char.charCodeAt(0)) | 0
  return TINTS[Math.abs(hash) % TINTS.length]
})
</script>
