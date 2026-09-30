import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import pluginVue from 'eslint-plugin-vue'
import globals from 'globals'

export default [
  {
    ignores: ['dist/**', 'node_modules/**', 'coverage/**', '.npm-cache/**'],
  },

  js.configs.recommended,
  ...pluginVue.configs['flat/recommended'],

  {
    files: ['**/*.{js,vue}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.browser,
      },
    },
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrors: 'none' }],
      'no-console': ['warn', { allow: ['warn', 'error'] }],

      // `App.vue` is intentionally a single word, and props always have
      // sensible defaults through the composables.
      'vue/multi-word-component-names': 'off',
      'vue/require-default-prop': 'off',
      // Attribute order and indentation are Prettier's job.
      'vue/attributes-order': 'off',
    },
  },

  {
    files: ['**/*.test.js', 'src/test/**/*.js'],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
  },

  // Must stay last: switches off every rule that conflicts with Prettier.
  prettier,
]
