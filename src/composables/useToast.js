import { readonly, ref } from 'vue'

/**
 * Module-level toast queue. Replaces every `alert()` in the app so failures
 * are reported in the UI instead of the console.
 */
const toasts = ref([])
const timers = new Map()

const MAX_VISIBLE = 3
const DEFAULT_TIMEOUT = 5000
const ERROR_TIMEOUT = 8000
const TYPES = ['success', 'error', 'info']

let nextId = 1

function clearTimer(id) {
  const timer = timers.get(id)
  if (timer) {
    clearTimeout(timer)
    timers.delete(id)
  }
}

function dismiss(id) {
  clearTimer(id)
  toasts.value = toasts.value.filter((toast) => toast.id !== id)
}

function scheduleDismiss(toast) {
  if (!toast.timeout) return
  clearTimer(toast.id)
  timers.set(
    toast.id,
    setTimeout(() => dismiss(toast.id), toast.timeout),
  )
}

function push({ type = 'info', message, actionLabel = null, onAction = null, timeout } = {}) {
  if (!message) return null
  const safeType = TYPES.includes(type) ? type : 'info'
  // An error with a follow-up action stays until the user deals with it.
  const resolvedTimeout =
    timeout ??
    (safeType === 'error' && actionLabel
      ? 0
      : safeType === 'error'
        ? ERROR_TIMEOUT
        : DEFAULT_TIMEOUT)

  const toast = {
    id: nextId++,
    type: safeType,
    message,
    actionLabel,
    onAction,
    timeout: resolvedTimeout,
  }

  toasts.value = [...toasts.value, toast]
  while (toasts.value.length > MAX_VISIBLE) dismiss(toasts.value[0].id)
  scheduleDismiss(toast)
  return toast.id
}

function runAction(id) {
  const toast = toasts.value.find((item) => item.id === id)
  dismiss(id)
  if (!toast?.onAction) return
  try {
    toast.onAction()
  } catch (error) {
    console.error('Toast action failed:', error)
  }
}

/** Pause auto-dismiss (hover/focus). */
function pause(id) {
  clearTimer(id)
}

/** Restart auto-dismiss with a fresh full timeout. */
function resume(id) {
  const toast = toasts.value.find((item) => item.id === id)
  if (toast) scheduleDismiss(toast)
}

/** Test helper: drop everything without animating. */
export function clearToasts() {
  for (const id of [...timers.keys()]) clearTimer(id)
  toasts.value = []
}

export function useToast() {
  return {
    toasts: readonly(toasts),
    push,
    dismiss,
    runAction,
    pause,
    resume,
    success: (message, options = {}) => push({ ...options, type: 'success', message }),
    error: (message, options = {}) => push({ ...options, type: 'error', message }),
    info: (message, options = {}) => push({ ...options, type: 'info', message }),
  }
}
