import js from '@eslint/js'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import pluginVue from 'eslint-plugin-vue'
import vueParser from 'vue-eslint-parser'

export default [
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.nuxt/**',
      '**/.output/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
      '_agents/**',
      'docs/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...pluginVue.configs['flat/essential'],
  {
    files: ['**/*.{ts,mts,cts}'],
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.browser,
      },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['**/*.{js,mjs,cjs}'],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
  },
  {
    files: ['**/*.vue'],
    languageOptions: {
      parser: vueParser,
      parserOptions: {
        parser: tseslint.parser,
        ecmaVersion: 'latest',
        sourceType: 'module',
      },
      globals: {
        ...globals.browser,
        definePageMeta: 'readonly',
        defineProps: 'readonly',
        defineEmits: 'readonly',
        ref: 'readonly',
        reactive: 'readonly',
        computed: 'readonly',
        watch: 'readonly',
        nextTick: 'readonly',
        onMounted: 'readonly',
        onBeforeUnmount: 'readonly',
        navigateTo: 'readonly',
        useRoute: 'readonly',
        useRuntimeConfig: 'readonly',
        useAuthStore: 'readonly',
        useBudgetStore: 'readonly',
        useCloudBudgetApi: 'readonly',
        useConfirmDialog: 'readonly',
        readableError: 'readonly',
        formatCurrency: 'readonly',
      },
    },
    rules: {
      'vue/multi-word-component-names': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['apps/web/app/**/*.ts'],
    languageOptions: {
      globals: {
        ...globals.browser,
        defineNuxtPlugin: 'readonly',
        defineNuxtRouteMiddleware: 'readonly',
        ref: 'readonly',
        reactive: 'readonly',
        readonly: 'readonly',
        nextTick: 'readonly',
        computed: 'readonly',
        navigateTo: 'readonly',
        useRuntimeConfig: 'readonly',
        useBudgetStore: 'readonly',
        useAuthStore: 'readonly',
        useCloudBudgetApi: 'readonly',
        readStoredToken: 'readonly',
        writeStoredToken: 'readonly',
        readableError: 'readonly',
      },
    },
  },
  {
    files: ['apps/web/public/sw.js'],
    languageOptions: {
      globals: {
        ...globals.serviceworker,
      },
    },
  },
]
