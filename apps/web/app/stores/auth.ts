import { defineStore } from 'pinia'
import type { AuthResponse, User } from '@cloudbudget/shared'

export const useAuthStore = defineStore('auth', () => {
  const api = useCloudBudgetApi()
  const budgetStore = useBudgetStore()

  const token = ref<string | null>(null)
  const user = ref<User | null>(null)
  const initialized = ref(false)
  const loading = ref(false)
  const errorMessage = ref('')

  const isAuthenticated = computed(() => Boolean(token.value && user.value))

  function applySession(auth: AuthResponse) {
    token.value = auth.token
    user.value = auth.user
    writeStoredToken(auth.token)
    budgetStore.activeUserId = auth.user.id
  }

  function clearSession() {
    token.value = null
    user.value = null
    writeStoredToken(null)
    budgetStore.categories = []
    budgetStore.transactions = []
    budgetStore.report = null
  }

  async function restoreSession() {
    if (initialized.value) return
    const savedToken = readStoredToken()
    if (!savedToken) {
      initialized.value = true
      return
    }

    token.value = savedToken
    try {
      const me = await api.getMe()
      user.value = me
      budgetStore.activeUserId = me.id
    } catch {
      clearSession()
    } finally {
      initialized.value = true
    }
  }

  async function login(email: string, password: string) {
    loading.value = true
    errorMessage.value = ''
    try {
      const result = await api.login({ email, password })
      applySession(result)
      initialized.value = true
      return true
    } catch (error) {
      errorMessage.value = readableError(error)
      return false
    } finally {
      loading.value = false
    }
  }

  async function register(fullName: string, email: string, password: string) {
    loading.value = true
    errorMessage.value = ''
    try {
      const result = await api.register({ full_name: fullName, email, password })
      applySession(result)
      initialized.value = true
      return true
    } catch (error) {
      errorMessage.value = readableError(error)
      return false
    } finally {
      loading.value = false
    }
  }

  async function loginDemo() {
    loading.value = true
    errorMessage.value = ''
    try {
      const result = await api.demo()
      applySession(result)
      initialized.value = true
      return true
    } catch (error) {
      errorMessage.value = readableError(error)
      return false
    } finally {
      loading.value = false
    }
  }

  async function logout() {
    clearSession()
    await navigateTo('/login')
  }

  return {
    token,
    user,
    initialized,
    loading,
    errorMessage,
    isAuthenticated,
    restoreSession,
    login,
    loginDemo,
    register,
    logout,
  }
})
