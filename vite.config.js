import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  // Relative asset paths, so the build also works from a sub-path (e.g. GitHub Pages).
  base: './',
  plugins: [vue()],
})
