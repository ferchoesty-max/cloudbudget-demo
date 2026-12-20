import { defineStore } from 'pinia'
import {
  currentMonth,
  type Category,
  type HistoryReport,
  type MonthlyReport,
  type PaginationMeta,
  type RecurringTransaction,
  type SavingsGoal,
  type TransactionItem,
} from '@cloudbudget/shared'

export const useBudgetStore = defineStore('budget', () => {
  const api = useCloudBudgetApi()

  const activeUserId = ref<number>(0)
  const selectedMonth = ref<string>(currentMonth())
  const categories = ref<Category[]>([])
  const transactions = ref<TransactionItem[]>([])
  const txPagination = ref<PaginationMeta>({ page: 1, page_size: 20, total: 0, total_pages: 1 })
  const report = ref<MonthlyReport | null>(null)
  const history = ref<HistoryReport | null>(null)
  const goals = ref<SavingsGoal[]>([])
  const recurring = ref<RecurringTransaction[]>([])
  const loading = ref<boolean>(false)
  const errorMessage = ref<string>('')

  async function loadCategories() {
    categories.value = await api.getCategories()
  }

  async function loadTransactions(filters?: {
    category_id?: string
    type?: string
    from?: string
    to?: string
    search?: string
    page?: number
    page_size?: number
  }) {
    const res = await api.getTransactionsPaginated(filters)
    transactions.value = res.data
    txPagination.value = res.pagination
  }

  async function loadMonthlyReport() {
    report.value = await api.getMonthlyReport(selectedMonth.value)
  }

  async function loadHistoryReport() {
    history.value = await api.getHistoryReport(selectedMonth.value, 6)
  }

  async function loadGoals() {
    goals.value = await api.getGoals()
  }

  async function loadRecurring() {
    recurring.value = await api.getRecurring()
  }

  async function refreshAll() {
    loading.value = true
    errorMessage.value = ''
    try {
      await Promise.all([loadCategories(), loadTransactions()])
    } catch (error) {
      errorMessage.value = readableError(error)
    } finally {
      loading.value = false
    }
  }

  return {
    activeUserId,
    selectedMonth,
    categories,
    transactions,
    txPagination,
    report,
    history,
    goals,
    recurring,
    loading,
    errorMessage,
    loadCategories,
    loadTransactions,
    loadMonthlyReport,
    loadHistoryReport,
    loadGoals,
    loadRecurring,
    refreshAll,
  }
})
