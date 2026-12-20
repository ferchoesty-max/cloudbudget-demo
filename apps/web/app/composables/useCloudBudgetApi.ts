import type {
  AuthResponse,
  BudgetItem,
  Category,
  CategoryType,
  CsvImportResult,
  HistoryReport,
  MonthlyReport,
  PaginationMeta,
  RecurringFrequency,
  RecurringGenerationResult,
  RecurringTransaction,
  SavingsGoal,
  TransactionItem,
  User,
} from '@cloudbudget/shared'

interface ApiResponse<T> {
  data: T
}

interface PaginatedResponse<T> {
  data: T[]
  pagination: PaginationMeta
}

type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE'

const TOKEN_STORAGE_KEY = 'cloudbudget_token'

export function readStoredToken(): string | null {
  if (!import.meta.client) return null
  return localStorage.getItem(TOKEN_STORAGE_KEY)
}

export function writeStoredToken(token: string | null) {
  if (!import.meta.client) return
  if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token)
  else localStorage.removeItem(TOKEN_STORAGE_KEY)
}

export function useCloudBudgetApi() {
  const config = useRuntimeConfig()
  const apiBase = String(config.public.apiBase).replace(/\/$/, '')

  function buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {}
    const token = readStoredToken()
    if (token) headers.Authorization = `Bearer ${token}`
    return headers
  }

  async function handleUnauthorized(path: string, error: unknown): Promise<never> {
    const status = (error as { statusCode?: number; response?: { status?: number } })?.statusCode
      ?? (error as { response?: { status?: number } })?.response?.status
    const isAuthEntry = path === '/auth/login' || path === '/auth/register' || path === '/auth/demo'
    if (status === 401 && !isAuthEntry && import.meta.client) {
      writeStoredToken(null)
      await navigateTo('/login')
    }
    throw error
  }

  async function call<T>(path: string, method: HttpMethod = 'GET', body?: Record<string, unknown>) {
    try {
      const response = await $fetch<ApiResponse<T>>(`${apiBase}/api${path}`, {
        method,
        body,
        headers: buildHeaders(),
      })
      return response.data
    } catch (error) {
      return await handleUnauthorized(path, error)
    }
  }

  async function callPaginated<T>(path: string) {
    try {
      return await $fetch<PaginatedResponse<T>>(`${apiBase}/api${path}`, {
        method: 'GET',
        headers: buildHeaders(),
      })
    } catch (error) {
      return await handleUnauthorized(path, error)
    }
  }

  async function callVoid(path: string, method: HttpMethod) {
    try {
      await $fetch<void>(`${apiBase}/api${path}`, {
        method,
        headers: buildHeaders(),
      })
    } catch (error) {
      await handleUnauthorized(path, error)
    }
  }

  function txQueryString(filters?: {
    category_id?: string
    type?: string
    from?: string
    to?: string
    search?: string
    page?: number
    page_size?: number
  }): string {
    const params = new URLSearchParams()
    if (filters?.category_id) params.set('category_id', filters.category_id)
    if (filters?.type) params.set('type', filters.type)
    if (filters?.from) params.set('from', filters.from)
    if (filters?.to) params.set('to', filters.to)
    if (filters?.search?.trim()) params.set('search', filters.search.trim())
    if (filters?.page) params.set('page', String(filters.page))
    if (filters?.page_size) params.set('page_size', String(filters.page_size))
    const query = params.toString()
    return query ? `/transactions?${query}` : '/transactions'
  }

  return {
    login: (data: { email: string; password: string }) =>
      call<AuthResponse>('/auth/login', 'POST', data),
    register: (data: { full_name: string; email: string; password: string }) =>
      call<AuthResponse>('/auth/register', 'POST', data),
    demo: () => call<AuthResponse>('/auth/demo', 'POST'),
    getMe: () => call<User>('/auth/me'),
    getCategories: () => call<Category[]>('/categories'),
    createCategory: (data: { name: string; type: CategoryType }) =>
      call<Category>('/categories', 'POST', data),
    deleteCategory: (id: number) => callVoid(`/categories/${id}`, 'DELETE'),
    getTransactions: (filters?: {
      category_id?: string
      type?: string
      from?: string
      to?: string
      search?: string
      page?: number
      page_size?: number
    }) => call<TransactionItem[]>(txQueryString(filters)),
    getTransactionsPaginated: (filters?: {
      category_id?: string
      type?: string
      from?: string
      to?: string
      search?: string
      page?: number
      page_size?: number
    }) => callPaginated<TransactionItem>(txQueryString(filters)),
    createTransaction: (
      data: {
        category_id: number
        type: CategoryType
        amount: number
        description: string
        occurred_on: string
      },
    ) => call<TransactionItem>('/transactions', 'POST', data),
    importTransactionsCsv: (csv: string) =>
      call<CsvImportResult>('/transactions/import', 'POST', { csv }),
    deleteTransaction: (id: number) => callVoid(`/transactions/${id}`, 'DELETE'),
    getBudgets: (month: string) =>
      call<BudgetItem[]>(`/budgets?month=${encodeURIComponent(month)}`),
    saveBudget: (
      data: { category_id: number; month: string; limit_amount: number },
    ) => call<BudgetItem>('/budgets', 'POST', data),
    deleteBudget: (id: number) => callVoid(`/budgets/${id}`, 'DELETE'),
    getMonthlyReport: (month: string) =>
      call<MonthlyReport>(`/reports/monthly?month=${encodeURIComponent(month)}`),
    getHistoryReport: (month: string, months = 6) =>
      call<HistoryReport>(`/reports/history?month=${encodeURIComponent(month)}&months=${months}`),
    getGoals: () => call<SavingsGoal[]>('/goals'),
    createGoal: (data: { name: string; target_amount: number; saved_amount?: number; target_date?: string | null }) =>
      call<SavingsGoal>('/goals', 'POST', data),
    updateGoal: (id: number, data: { name?: string; target_amount?: number; saved_amount?: number; target_date?: string | null }) =>
      call<SavingsGoal>(`/goals/${id}`, 'PATCH', data),
    contributeGoal: (id: number, amount: number) =>
      call<SavingsGoal>(`/goals/${id}/contribute`, 'POST', { amount }),
    deleteGoal: (id: number) => callVoid(`/goals/${id}`, 'DELETE'),
    getRecurring: () => call<RecurringTransaction[]>('/recurring'),
    createRecurring: (data: {
      category_id: number
      type: CategoryType
      amount: number
      description: string
      frequency: RecurringFrequency
      day_of_period: number
    }) => call<RecurringTransaction>('/recurring', 'POST', data),
    deleteRecurring: (id: number) => callVoid(`/recurring/${id}`, 'DELETE'),
    generateRecurring: (month: string) =>
      call<RecurringGenerationResult>('/recurring/generate', 'POST', { month }),
  }
}

export function readableError(error: unknown) {
  if (typeof error === 'object' && error !== null && 'data' in error) {
    const data = (error as { data?: { error?: { message?: string } } }).data
    if (data?.error?.message) return data.error.message
  }
  return error instanceof Error ? error.message : 'No fue posible comunicarse con la API'
}

export function formatCurrency(value: number) {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 2,
  }).format(value ?? 0)
}
