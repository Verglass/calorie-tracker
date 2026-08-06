<template>
  <div class="min-h-screen flex items-center justify-center px-4 bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-950 dark:to-gray-900">
    <div class="w-full max-w-sm card shadow-lg">
      <div class="text-center mb-6">
        <h1 class="text-2xl font-bold text-gray-900 dark:text-gray-100">Create account</h1>
        <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Start tracking your calories today
        </p>
      </div>

      <form @submit.prevent="handleSignUp" class="space-y-4">
        <div>
          <label class="label">Email</label>
          <input v-model="email" type="email" class="input" required autocomplete="email" />
        </div>
        <div>
          <label class="label">Password</label>
          <input v-model="password" type="password" class="input" required minlength="6" autocomplete="new-password" />
          <p class="text-xs text-gray-400 mt-1">Minimum 6 characters</p>
        </div>

        <div v-if="error" class="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-lg px-3 py-2">{{ error }}</div>

        <button type="submit" class="btn btn-primary w-full text-base py-2.5" :disabled="loading">
          {{ loading ? 'Creating account…' : 'Sign up' }}
        </button>
      </form>

      <p class="mt-6 text-center text-sm text-gray-500 dark:text-gray-400">
        Already have an account?
        <router-link to="/login" class="text-emerald-600 dark:text-emerald-400 font-medium hover:underline">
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
const loading = ref(false)

async function handleSignUp() {
  error.value = ''
  loading.value = true
  try {
    await signUp(email.value, password.value)
    router.push({ name: 'Dashboard' })
  } catch (e) {
    error.value = e.message || 'Failed to create account'
  } finally {
    loading.value = false
  }
}
</script>
