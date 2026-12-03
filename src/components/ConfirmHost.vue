<template>
  <AppModal
    :open="Boolean(current)"
    :title="current?.title ?? ''"
    panel-class="max-w-sm"
    @close="settle(false)"
  >
    <p v-if="current?.message" class="text-sm text-gray-600 dark:text-gray-300">
      {{ current.message }}
    </p>

    <div class="flex gap-2 mt-5">
      <button
        type="button"
        class="btn flex-1"
        :class="current?.destructive ? 'btn-danger' : 'btn-primary'"
        @click="settle(true)"
      >
        {{ current?.confirmLabel }}
      </button>
      <button type="button" class="btn btn-secondary" @click="settle(false)">
        {{ current?.cancelLabel }}
      </button>
    </div>
  </AppModal>
</template>

<script setup>
import { computed } from 'vue'
import AppModal from './AppModal.vue'
import { useConfirm } from '../composables/useConfirm'

const { request, settle } = useConfirm()
const current = computed(() => request.value)
</script>
