<template>
  <div class="min-h-screen">
    <template v-if="isAuthenticated">
      <AppHeader />
      <main class="max-w-3xl mx-auto px-4 py-6 pb-24">
        <router-view />
      </main>
    </template>
    <router-view v-else />

    <ToastHost />
    <ConfirmHost />
  </div>
</template>

<script setup>
import AppHeader from './components/AppHeader.vue'
import ConfirmHost from './components/ConfirmHost.vue'
import ToastHost from './components/ToastHost.vue'
import { useAuth } from './composables/useAuth'

const { isAuthenticated } = useAuth()
</script>
