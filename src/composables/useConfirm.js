import { readonly, ref } from 'vue'

/**
 * Promise-based replacement for `window.confirm()`.
 * `ConfirmHost.vue` renders whatever is currently in `request`.
 */
const request = ref(null)

export function useConfirm() {
  /**
   * @returns {Promise<boolean>} true when the user confirms.
   */
  function confirm(options = {}) {
    return new Promise((resolve) => {
      // Resolve any dialog that is somehow still open.
      request.value?.resolve(false)
      request.value = {
        title: options.title ?? 'Are you sure?',
        message: options.message ?? '',
        confirmLabel: options.confirmLabel ?? 'Confirm',
        cancelLabel: options.cancelLabel ?? 'Cancel',
        destructive: options.destructive ?? false,
        resolve,
      }
    })
  }

  function settle(value) {
    const current = request.value
    request.value = null
    current?.resolve(value)
  }

  return { request: readonly(request), confirm, settle }
}
