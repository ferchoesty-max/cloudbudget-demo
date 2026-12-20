import { defineStore } from 'pinia'
import { currentMonth, type Category, type MonthlyReport, type TransactionItem } from '@cloudbudget/shared'

export const useBudgetStore = defineStore('budget', () => {
  const api = useCloudBudgetApi()

  const activeUserId = ref<number>(0)
  const selectedMonth = ref<string>(currentMonth())
  const categories = ref<Category[]>([])
  const transactions = ref<TransactionItem[]>([])
  const report = ref<MonthlyReport | null>(null)
  const loading = ref<boolean>(false)
  const errorMessage = ref<string>('')

  async function loadCategories() {
    categories.value = await api.getCategories()
  }

  async function loadTransactions(filters?: { category_id?: string; type?: string; from?: string; to?: string }) {
    transactions.value = await api.getTransactions(filters)
  }

  async function loadMonthlyReport() {
    report.value = await api.getMonthlyReport(selectedMonth.value)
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
    report,
    loading,
    errorMessage,
    loadCategories,
    loadTransactions,
    loadMonthlyReport,
    refreshAll,
  }
})
