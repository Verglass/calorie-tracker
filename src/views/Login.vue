<template>
  <div
    class="min-h-screen flex items-center justify-center px-4 bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-950 dark:to-gray-900"
  >
    <div class="w-full max-w-sm card shadow-lg">
      <div class="text-center mb-6">
        <h1 class="text-2xl font-bold text-gray-900 dark:text-gray-100">Welcome back</h1>
        <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">Sign in to your Calorie Tracker</p>
      </div>

      <form class="space-y-4" @submit.prevent="handleSignIn">
        <div>
          <label class="label" for="login-email">Email</label>
          <input
            id="login-email"
            v-model="email"
            type="email"
            class="input"
            required
            autocomplete="email"
          />
        </div>
        <div>
          <label class="label" for="login-password">Password</label>
          <input
            id="login-password"
            v-model="password"
            type="password"
            class="input"
            required
            autocomplete="current-password"
          />
        </div>

        <p
          v-if="error"
          class="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-lg px-3 py-2"
          role="alert"
        >
          {{ error }}
        </p>
        <p
          v-if="notice"
          class="text-sm text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg px-3 py-2"
          role="status"
        >
          {{ notice }}
        </p>

        <button type="submit" class="btn btn-primary w-full text-base py-2.5" :disabled="loading">
          {{ loading ? 'Signing in…' : 'Sign in' }}
        </button>
      </form>

      <p class="mt-6 text-center text-sm text-gray-500 dark:text-gray-400">
        Don't have an account?
        <router-link
          to="/register"
          class="text-emerald-600 dark:text-emerald-400 font-medium hover:underline"
        >
          Sign up
        </router-link>
      </p>
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '../composables/useAuth'

const route = useRoute()
const router = useRouter()
const { signIn } = useAuth()

const email = ref('')
const password = ref('')
const error = ref('')
const notice = ref('')
const loading = ref(false)

onMounted(() => {
  if (route.query.confirmed === '1') {
    notice.value = 'Email confirmed. You can sign in now.'
  }
})

/** Only allow same-origin relative paths, never an absolute URL. */
function safeRedirect() {
  const target = route.query.redirect
  if (typeof target !== 'string') return null
  if (!target.startsWith('/') || target.startsWith('//')) return null
  return target
}

async function handleSignIn() {
  error.value = ''
  notice.value = ''
  loading.value = true
  try {
    await signIn(email.value, password.value)
    const target = safeRedirect()
    if (target) router.replace(target)
    else router.push({ name: 'Today' })
  } catch (e) {
    error.value = e?.message || 'Failed to sign in'
  } finally {
    loading.value = false
  }
}
</script>
