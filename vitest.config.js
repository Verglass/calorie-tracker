import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.js'],
    restoreMocks: true,
    // Sequential file execution: the date tests change process.env.TZ, and
    // they restore it afterwards, so no other file may run concurrently.
    fileParallelism: false,
  },
})
