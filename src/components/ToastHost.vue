<template>
  <div
    class="fixed z-[60] bottom-[calc(5rem+env(safe-area-inset-bottom))] sm:bottom-4 left-1/2 -translate-x-1/2 w-[min(22rem,calc(100vw-2rem))] sm:left-auto sm:right-4 sm:translate-x-0 sm:w-96 flex flex-col gap-2 pointer-events-none"
    aria-live="polite"
    aria-label="Notifications"
  >
    <TransitionGroup name="toast">
      <div
        v-for="toast in toasts"
        :key="toast.id"
        class="pointer-events-auto flex items-start gap-3 rounded-xl border p-3 shadow-lg bg-white dark:bg-gray-900"
        :class="typeFrame(toast.type)"
        @mouseenter="pause(toast.id)"
        @mouseleave="resume(toast.id)"
      >
        <span class="flex-shrink-0 mt-0.5" :class="typeText(toast.type)" aria-hidden="true">
          <svg
            v-if="toast.type === 'success'"
            xmlns="http://www.w3.org/2000/svg"
            class="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="2"
          >
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
          </svg>
          <svg
            v-else-if="toast.type === 'error'"
            xmlns="http://www.w3.org/2000/svg"
            class="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="2"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
            />
          </svg>
          <svg
            v-else
            xmlns="http://www.w3.org/2000/svg"
            class="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="2"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        </span>

        <p class="flex-1 text-sm text-gray-800 dark:text-gray-100">{{ toast.message }}</p>

        <button
          v-if="toast.actionLabel"
          type="button"
          class="flex-shrink-0 text-sm font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
          @click="runAction(toast.id)"
        >
          {{ toast.actionLabel }}
        </button>

        <button
          type="button"
          class="icon-btn -mt-1 -mr-1 flex-shrink-0"
          aria-label="Dismiss notification"
          @click="dismiss(toast.id)"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            class="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="2"
          >
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<script setup>
import { useToast } from '../composables/useToast'

const { toasts, dismiss, runAction, pause, resume } = useToast()

const FRAMES = {
  success: 'border-emerald-200 dark:border-emerald-900/50',
  error: 'border-red-200 dark:border-red-900/50',
  info: 'border-gray-200 dark:border-gray-800',
}

const TEXT = {
  success: 'text-emerald-600 dark:text-emerald-400',
  error: 'text-red-500',
  info: 'text-gray-400',
}

function typeFrame(type) {
  return FRAMES[type] ?? FRAMES.info
}

function typeText(type) {
  return TEXT[type] ?? TEXT.info
}
</script>

<style scoped>
.toast-enter-active,
.toast-leave-active {
  transition:
    transform 180ms ease,
    opacity 180ms ease;
}

.toast-enter-from,
.toast-leave-to {
  transform: translateY(8px);
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .toast-enter-active,
  .toast-leave-active {
    transition: none;
  }

  .toast-enter-from,
  .toast-leave-to {
    transform: none;
  }
}
</style>
