<script setup lang="ts">
const store = useBudgetStore()
const api = useCloudBudgetApi()
const { confirmAction } = useConfirmDialog()

const form = reactive({
  category_id: '',
  limit_amount: '',
})

const saving = ref(false)
const notice = ref('')
const errorMessage = ref('')

const expenseCategories = computed(() =>
  store.categories.filter((c) => c.type === 'expense'),
)

const budgetTotals = computed(() => {
  const list = store.report?.budgets ?? []
  const totalLimit = list.reduce((acc, b) => acc + b.limit_amount, 0)
  const totalSpent = list.reduce((acc, b) => acc + b.spent_amount, 0)
  return {
    totalLimit,
    totalSpent,
    remaining: totalLimit - totalSpent,
  }
})

async function load() {
  errorMessage.value = ''
  try {
    await Promise.all([store.loadCategories(), store.loadMonthlyReport()])
  } catch (error) {
    errorMessage.value = readableError(error)
  }
}

onMounted(load)

async function save() {
  saving.value = true
  notice.value = ''
  errorMessage.value = ''
  try {
    await api.saveBudget({
      category_id: Number(form.category_id),
      month: store.selectedMonth,
      limit_amount: Number(form.limit_amount),
    })
    form.category_id = ''
    form.limit_amount = ''
    notice.value = 'Presupuesto mensual guardado y recalculado.'
    await store.loadMonthlyReport()
  } catch (error) {
    errorMessage.value = readableError(error)
  } finally {
    saving.value = false
  }
}

function editBudget(categoryId: number, currentLimit: number) {
  form.category_id = String(categoryId)
  form.limit_amount = String(currentLimit)
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function clearForm() {
  form.category_id = ''
  form.limit_amount = ''
}

async function removeBudget(budgetId: number, categoryName: string) {
  const confirmed = await confirmAction({
    title: 'Eliminar presupuesto',
    message: `¿Eliminar el presupuesto de "${categoryName}" (${store.selectedMonth})?`,
    confirmLabel: 'Eliminar',
  })
  if (!confirmed) return
  notice.value = ''
  errorMessage.value = ''
  try {
    await api.deleteBudget(budgetId)
    notice.value = 'Presupuesto eliminado.'
    await store.loadMonthlyReport()
  } catch (error) {
    errorMessage.value = readableError(error)
  }
}
</script>

<template>
  <div class="space-y-6">
    <div>
      <p class="text-xs font-semibold uppercase tracking-wider text-[#3629B7]">
        Planeación · {{ store.selectedMonth }}
      </p>
      <h1 class="mt-1 text-2xl font-bold tracking-tight text-[#343434] sm:text-3xl">
        Presupuestos por categoría
      </h1>
      <p class="mt-1.5 text-sm text-[#6E6E80]">
        Define cuánto planeas gastar como máximo en cada categoría durante el mes seleccionado.
      </p>
    </div>

    <p v-if="errorMessage" role="alert" class="rounded-[18px] border border-[#FFD6DF] bg-[#FFF0F3] p-4 text-sm font-medium text-[#FF4267]">
      {{ errorMessage }}
    </p>
    <p v-if="notice" role="status" class="rounded-[18px] border border-[#C6F4E9] bg-[#ECFBF7] p-4 text-sm font-medium text-[#0F8F74]">
      {{ notice }}
    </p>

    <BudgetAlertsBanner :budgets="store.report?.budgets ?? []" />

    <!-- Resumen de planeación mensual -->
    <section class="grid gap-4 sm:grid-cols-3">
      <div class="card card-interactive">
        <p class="text-xs font-semibold uppercase tracking-wider text-[#6E6E80]">
          Total presupuestado
        </p>
        <p class="amount-num mt-2 text-2xl font-bold text-[#3629B7]">
          {{ formatCurrency(budgetTotals.totalLimit) }}
        </p>
      </div>
      <div class="card card-interactive">
        <p class="text-xs font-semibold uppercase tracking-wider text-[#6E6E80]">
          Gastado en rubros
        </p>
        <p class="amount-num mt-2 text-2xl font-bold text-[#FF4267]">
          {{ formatCurrency(budgetTotals.totalSpent) }}
        </p>
      </div>
      <div class="card card-interactive">
        <p class="text-xs font-semibold uppercase tracking-wider text-[#6E6E80]">
          Margen restante
        </p>
        <p
          class="amount-num mt-2 text-2xl font-bold"
          :class="budgetTotals.remaining >= 0 ? 'text-[#0F8F74]' : 'text-[#FF4267]'"
        >
          {{ formatCurrency(budgetTotals.remaining) }}
        </p>
      </div>
    </section>

    <section class="card space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-lg font-bold text-[#343434]">
          Configurar presupuesto para {{ store.selectedMonth }}
        </h2>
        <button
          v-if="form.category_id || form.limit_amount"
          type="button"
          class="text-xs font-semibold text-[#3629B7] hover:underline"
          @click="clearForm"
        >
          Cancelar ajuste
        </button>
      </div>
      <form class="grid gap-4 md:grid-cols-[1fr_220px_auto] md:items-end" @submit.prevent="save">
        <label class="block text-xs font-semibold uppercase tracking-wide text-[#6E6E80]">
          Categoría de gasto
          <select v-model="form.category_id" class="form-control mt-2" required>
            <option value="" disabled>Selecciona una categoría...</option>
            <option v-for="cat in expenseCategories" :key="cat.id" :value="String(cat.id)">
              {{ cat.name }}
            </option>
          </select>
        </label>

        <label class="block text-xs font-semibold uppercase tracking-wide text-[#6E6E80]">
          Tope mensual (MXN)
          <input
            v-model="form.limit_amount"
            type="number"
            step="0.01"
            min="1"
            required
            class="form-control amount-num mt-2"
            placeholder="3000.00"
          >
        </label>

        <button class="btn-primary" type="submit" :disabled="saving || expenseCategories.length === 0">
          {{ saving ? 'Guardando...' : 'Guardar presupuesto' }}
        </button>
      </form>
    </section>

    <section class="card space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-lg font-bold text-[#343434]">
          Estado de presupuestos ({{ store.report?.budgets.length ?? 0 }})
        </h2>
        <span class="rounded-full bg-[#F2F1F9] px-3 py-1 text-xs font-semibold text-[#3629B7]">
          {{ store.selectedMonth }}
        </span>
      </div>
      <p v-if="!store.report?.budgets.length" class="rounded-[18px] bg-[#F7F7FC] p-5 text-sm text-[#6E6E80]">
        No hay presupuestos configurados para este mes.
      </p>
      <div v-else class="space-y-3">
        <BudgetProgressRow
          v-for="b in store.report?.budgets ?? []"
          :key="b.id"
          :budget="b"
          :show-actions="true"
          @edit="editBudget"
          @delete="removeBudget"
        />
      </div>
    </section>
  </div>
</template>
