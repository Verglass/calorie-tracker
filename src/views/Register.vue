<template>
  <div
    class="min-h-screen flex items-center justify-center px-4 bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-950 dark:to-gray-900"
  >
    <div class="w-full max-w-sm card shadow-lg">
      <div class="text-center mb-6">
        <h1 class="text-2xl font-bold text-gray-900 dark:text-gray-100">Create account</h1>
        <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Start tracking your calories today
        </p>
      </div>

      <form class="space-y-4" @submit.prevent="handleSignUp">
        <div>
          <label class="label" for="register-email">Email</label>
          <input
            id="register-email"
            v-model="email"
            type="email"
            class="input"
            required
            autocomplete="email"
          />
        </div>
        <div>
          <label class="label" for="register-password">Password</label>
          <input
            id="register-password"
            v-model="password"
            type="password"
            class="input"
            required
            minlength="6"
            autocomplete="new-password"
          />
          <p class="text-xs text-gray-400 mt-1">Minimum 6 characters</p>
        </div>

        <p
          v-if="error"
          class="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-lg px-3 py-2"
          role="alert"
        >
          {{ error }}
        </p>

        <div
          v-if="needsConfirmation"
          class="text-sm text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg px-3 py-2"
          role="status"
        >
          Account created. Check your email to confirm your address, then sign in.
          <router-link to="/login" class="underline font-medium">Go to sign in</router-link>
        </div>

        <button
          type="submit"
          class="btn btn-primary w-full text-base py-2.5"
          :disabled="loading || needsConfirmation"
        >
          {{ loading ? 'Creating account…' : 'Sign up' }}
        </button>
      </form>

      <p class="mt-6 text-center text-sm text-gray-500 dark:text-gray-400">
        Already have an account?
        <router-link
          to="/login"
          class="text-emerald-600 dark:text-emerald-400 font-medium hover:underline"
        >
          Sign in
        </router-link>
      </p>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '../composables/useAuth'

const router = useRouter()
const { signUp } = useAuth()

const email = ref('')
const password = ref('')
const error = ref('')
const needsConfirmation = ref(false)
const loading = ref(false)

async function handleSignUp() {
  error.value = ''
  loading.value = true
  try {
    const result = await signUp(email.value, password.value)
    // With email confirmation enabled there is no session yet, so the user is
    // not signed in and must not be sent to the dashboard.
    if (result.needsEmailConfirmation) {
      needsConfirmation.value = true
      return
    }
    router.push({ name: 'Today' })
  } catch (e) {
    error.value = e?.message || 'Failed to create account'
  } finally {
    loading.value = false
  }
}
</script>
