<script setup lang="ts">
import {
  summarizeTransactions,
  transactionsToCsv,
  type CategoryType,
  type CsvImportResult,
} from '@cloudbudget/shared'

const store = useBudgetStore()
const api = useCloudBudgetApi()
const { confirmAction } = useConfirmDialog()

const form = reactive<{
  type: CategoryType
  category_id: string
  amount: string
  description: string
  occurred_on: string
}>({
  type: 'expense',
  category_id: '',
  amount: '',
  description: '',
  occurred_on: new Date().toISOString().slice(0, 10),
})

const filters = reactive({
  category_id: '',
  type: '',
  from: '',
  to: '',
  search: '',
  page: 1,
  page_size: 10,
})

const saving = ref(false)
const importing = ref(false)
const importResult = ref<CsvImportResult | null>(null)
const notice = ref('')
const errorMessage = ref('')

const filteredCategories = computed(() =>
  store.categories.filter((c) => c.type === form.type),
)

const filteredSummary = computed(() =>
  summarizeTransactions(store.transactions),
)

watch(
  () => form.type,
  () => {
    form.category_id = ''
  },
)

onMounted(async () => {
  await store.loadCategories()
  await applyFilters(1)
})

async function applyFilters(page = 1) {
  filters.page = page
  errorMessage.value = ''
  try {
    await store.loadTransactions(filters)
  } catch (error) {
    errorMessage.value = readableError(error)
  }
}

async function clearFilters() {
  filters.category_id = ''
  filters.type = ''
  filters.from = ''
  filters.to = ''
  filters.search = ''
  await applyFilters(1)
}

async function handleCsvFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  importing.value = true
  importResult.value = null
  errorMessage.value = ''
  notice.value = ''
  try {
    const csv = await file.text()
    const result = await api.importTransactionsCsv(csv)
    importResult.value = result
    notice.value = `Importación completada: ${result.inserted} movimientos creados.`
    await applyFilters(1)
  } catch (error) {
    errorMessage.value = readableError(error)
  } finally {
    importing.value = false
    input.value = ''
  }
}

async function save() {
  saving.value = true
  notice.value = ''
  errorMessage.value = ''
  try {
    await api.createTransaction({
      category_id: Number(form.category_id),
      type: form.type,
      amount: Number(form.amount),
      description: form.description,
      occurred_on: form.occurred_on,
    })
    form.amount = ''
    form.description = ''
    notice.value = 'Movimiento registrado correctamente.'
    await applyFilters()
  } catch (error) {
    errorMessage.value = readableError(error)
  } finally {
    saving.value = false
  }
}

async function remove(id: number) {
  const confirmed = await confirmAction({
    title: 'Eliminar movimiento',
    message: '¿Eliminar este movimiento? Esta acción actualiza los totales y presupuestos del mes.',
    confirmLabel: 'Eliminar',
  })
  if (!confirmed) return
  errorMessage.value = ''
  notice.value = ''
  try {
    await api.deleteTransaction(id)
    notice.value = 'Movimiento eliminado.'
    await applyFilters()
  } catch (error) {
    errorMessage.value = readableError(error)
  }
}

function exportCsv() {
  const csv = transactionsToCsv(store.transactions)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `cloudbudget-movimientos-${store.selectedMonth}.csv`
  link.click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="text-xs font-semibold uppercase tracking-wider text-[#3629B7]">
          Registro financiero
        </p>
        <h1 class="mt-1 text-2xl font-bold tracking-tight text-[#343434] sm:text-3xl">
          Ingresos y gastos
        </h1>
        <p class="mt-1.5 text-sm text-[#6E6E80]">
          Captura cada movimiento con precisión decimal, filtra por fecha o categoría y exporta a CSV.
        </p>
      </div>
    </div>

    <p v-if="errorMessage" role="alert" class="rounded-[18px] border border-[#FFD6DF] bg-[#FFF0F3] p-4 text-sm font-medium text-[#FF4267]">
      {{ errorMessage }}
    </p>
    <p v-if="notice" role="status" class="rounded-[18px] border border-[#C6F4E9] bg-[#ECFBF7] p-4 text-sm font-medium text-[#0F8F74]">
      {{ notice }}
    </p>

    <!-- Formulario con selector segmentado estilo iBank Account/Card -->
    <section class="card space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 class="text-lg font-bold text-[#343434]">
          Registrar nuevo movimiento
        </h2>
        <div class="inline-flex rounded-[15px] bg-[#F2F1F9] p-1" role="group" aria-label="Tipo de movimiento">
          <button
            type="button"
            class="rounded-[12px] px-4 py-1.5 text-xs font-semibold transition"
            :class="form.type === 'expense' ? 'bg-[#FF4267] text-white shadow-sm' : 'text-[#6E6E80] hover:text-[#343434]'"
            @click="form.type = 'expense'"
          >
            Gasto
          </button>
          <button
            type="button"
            class="rounded-[12px] px-4 py-1.5 text-xs font-semibold transition"
            :class="form.type === 'income' ? 'bg-[#3629B7] text-white shadow-sm' : 'text-[#6E6E80] hover:text-[#343434]'"
            @click="form.type = 'income'"
          >
            Ingreso
          </button>
        </div>
      </div>

      <form class="grid gap-4 md:grid-cols-2 lg:grid-cols-5 md:items-end" @submit.prevent="save">
        <label class="block text-xs font-semibold uppercase tracking-wide text-[#6E6E80]">
          Categoría
          <select v-model="form.category_id" class="form-control mt-2" required>
            <option value="" disabled>Seleccionar...</option>
            <option v-for="cat in filteredCategories" :key="cat.id" :value="String(cat.id)">
              {{ cat.name }}
            </option>
          </select>
        </label>

        <label class="block text-xs font-semibold uppercase tracking-wide text-[#6E6E80]">
          Importe (MXN)
          <input
            v-model="form.amount"
            type="number"
            step="0.01"
            min="0.01"
            required
            class="form-control amount-num mt-2"
            placeholder="0.00"
          >
        </label>

        <label class="block text-xs font-semibold uppercase tracking-wide text-[#6E6E80]">
          Fecha
          <input v-model="form.occurred_on" type="date" required class="form-control mt-2">
        </label>

        <label class="block text-xs font-semibold uppercase tracking-wide text-[#6E6E80] lg:col-span-1">
          Descripción
          <input
            v-model="form.description"
            type="text"
            required
            minlength="2"
            maxlength="200"
            class="form-control mt-2"
            placeholder="Concepto..."
          >
        </label>

        <button class="btn-primary" type="submit" :disabled="saving || filteredCategories.length === 0">
          {{ saving ? 'Guardando...' : 'Guardar' }}
        </button>
      </form>
    </section>

    <!-- Filtros -->
    <section class="card">
      <div class="mb-4 flex items-center justify-between">
        <h2 class="text-xs font-bold uppercase tracking-wider text-[#6E6E80]">
          Filtrar movimientos
        </h2>
        <button type="button" class="text-xs font-semibold text-[#3629B7] hover:underline" @click="clearFilters">
          Limpiar filtros
        </button>
      </div>
      <form class="grid gap-3 sm:grid-cols-2 lg:grid-cols-6 sm:items-end" @submit.prevent="applyFilters(1)">
        <label class="block text-xs font-medium text-[#6E6E80] sm:col-span-2 lg:col-span-1">
          Buscar
          <input v-model="filters.search" type="search" class="form-control mt-1.5" placeholder="Concepto o categoría...">
        </label>
        <label class="block text-xs font-medium text-[#6E6E80]">
          Categoría
          <select v-model="filters.category_id" class="form-control mt-1.5">
            <option value="">Todas</option>
            <option v-for="cat in store.categories" :key="cat.id" :value="String(cat.id)">
              {{ cat.name }} ({{ cat.type === 'income' ? 'Ingreso' : 'Gasto' }})
            </option>
          </select>
        </label>
        <label class="block text-xs font-medium text-[#6E6E80]">
          Tipo
          <select v-model="filters.type" class="form-control mt-1.5">
            <option value="">Todos</option>
            <option value="income">Ingresos</option>
            <option value="expense">Gastos</option>
          </select>
        </label>
        <label class="block text-xs font-medium text-[#6E6E80]">
          Desde fecha
          <input v-model="filters.from" type="date" class="form-control mt-1.5">
        </label>
        <label class="block text-xs font-medium text-[#6E6E80]">
          Hasta fecha
          <input v-model="filters.to" type="date" class="form-control mt-1.5">
        </label>
        <button type="submit" class="btn-primary">
          Aplicar filtro
        </button>
      </form>
    </section>

    <!-- Importación CSV -->
    <section class="card space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-xs font-bold uppercase tracking-wider text-[#6E6E80]">
            Importar CSV
          </h2>
          <p class="mt-0.5 text-xs text-[#6E6E80]">
            Columnas: <code>fecha,categoria,tipo,importe,descripcion</code> (máximo 200 KB y 200 filas).
          </p>
        </div>
        <label class="btn-secondary cursor-pointer text-xs">
          <span>{{ importing ? 'Importando...' : 'Seleccionar CSV' }}</span>
          <input type="file" accept=".csv,text/csv" class="sr-only" :disabled="importing" @change="handleCsvFile">
        </label>
      </div>
      <div v-if="importResult && importResult.errors.length > 0" class="rounded-[14px] border border-[#FDE2B0] bg-[#FFF8EB] p-3 text-xs text-[#8F5300]">
        <p class="font-semibold">Filas con error ({{ importResult.errors.length }}):</p>
        <ul class="mt-1 list-disc pl-5">
          <li v-for="err in importResult.errors" :key="`${err.row}-${err.message}`">
            Fila {{ err.row }}: {{ err.message }}
          </li>
        </ul>
      </div>
    </section>

    <!-- Historial y subtotales -->
    <section class="card overflow-hidden p-0">
      <div class="flex flex-wrap items-center justify-between gap-4 border-b border-[#F2F1F9] p-6">
        <div>
          <h2 class="text-lg font-bold text-[#343434]">
            Historial de movimientos ({{ filteredSummary.count }})
          </h2>
          <div class="amount-num mt-2 flex flex-wrap gap-2 text-xs">
            <span class="rounded-full bg-[#ECFBF7] px-3 py-1 font-semibold text-[#0F8F74]">
              Ingresos: {{ formatCurrency(filteredSummary.income) }}
            </span>
            <span class="rounded-full bg-[#FFF0F3] px-3 py-1 font-semibold text-[#FF4267]">
              Gastos: {{ formatCurrency(filteredSummary.expense) }}
            </span>
            <span class="rounded-full bg-[#F2F1F9] px-3 py-1 font-semibold text-[#3629B7]">
              Neto: {{ formatCurrency(filteredSummary.balance) }}
            </span>
          </div>
        </div>
        <button
          type="button"
          class="btn-secondary"
          :disabled="store.transactions.length === 0"
          @click="exportCsv"
        >
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
          </svg>
          Exportar CSV
        </button>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full">
          <thead class="table-head">
            <tr>
              <th class="table-cell">Fecha</th>
              <th class="table-cell">Categoría</th>
              <th class="table-cell">Descripción</th>
              <th class="table-cell">Tipo</th>
              <th class="table-cell text-right">Importe</th>
              <th class="table-cell text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="tx in store.transactions" :key="tx.id" class="border-t border-[#F2F1F9] transition hover:bg-[#F7F7FC]/70">
              <td class="table-cell font-mono text-xs text-[#6E6E80]">{{ tx.occurred_on }}</td>
              <td class="table-cell font-semibold text-[#343434]">{{ tx.category_name }}</td>
              <td class="table-cell text-[#6E6E80]">{{ tx.description }}</td>
              <td class="table-cell">
                <span
                  class="rounded-full px-3 py-1 text-xs font-semibold"
                  :class="tx.type === 'income' ? 'bg-[#ECFBF7] text-[#0F8F74]' : 'bg-[#FFF0F3] text-[#FF4267]'"
                >
                  {{ tx.type === 'income' ? 'Ingreso' : 'Gasto' }}
                </span>
              </td>
              <td
                class="table-cell amount-num text-right font-bold"
                :class="tx.type === 'income' ? 'text-[#3629B7]' : 'text-[#FF4267]'"
              >
                {{ tx.type === 'income' ? '+' : '-' }}{{ formatCurrency(tx.amount) }}
              </td>
              <td class="table-cell text-right">
                <button
                  type="button"
                  class="min-h-[44px] rounded-[12px] bg-[#FFF0F3] px-3.5 py-2 text-xs font-semibold text-[#B81940] transition hover:bg-[#FFE0E7] sm:min-h-[36px]"
                  @click="remove(tx.id)"
                >
                  Eliminar
                </button>
              </td>
            </tr>
          </tbody>
        </table>
        <p v-if="store.transactions.length === 0" class="p-6 text-sm text-[#6E6E80]">
          No se encontraron movimientos con los criterios seleccionados.
        </p>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-3 border-t border-[#F2F1F9] px-6 py-4 text-xs text-[#6E6E80]">
        <span>
          Total: <strong class="text-[#343434]">{{ store.txPagination.total }}</strong> movimientos ·
          Página <strong class="text-[#343434]">{{ store.txPagination.page }}</strong> de <strong class="text-[#343434]">{{ store.txPagination.total_pages }}</strong>
        </span>
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="btn-secondary py-1.5 text-xs"
            :disabled="store.txPagination.page <= 1"
            @click="applyFilters(store.txPagination.page - 1)"
          >
            Anterior
          </button>
          <button
            type="button"
            class="btn-secondary py-1.5 text-xs"
            :disabled="store.txPagination.page >= store.txPagination.total_pages"
            @click="applyFilters(store.txPagination.page + 1)"
          >
            Siguiente
          </button>
        </div>
      </div>
    </section>
  </div>
</template>
