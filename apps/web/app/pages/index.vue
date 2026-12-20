<script setup lang="ts">
import { budgetUsagePercent, buildMonthlyReportPdf } from '@cloudbudget/shared'

const store = useBudgetStore()
const authStore = useAuthStore()
const loading = ref(true)
const errorMessage = ref('')

const activeUserName = computed(() =>
  authStore.user?.full_name ?? 'Usuario CloudBudget',
)

const recentTransactions = computed(() => store.transactions.slice(0, 5))

const chartBars = computed(() => {
  const budgets = store.report?.budgets ?? []
  if (budgets.length > 0) {
    return budgets.slice(0, 6).map((b) => {
      const pct = Math.min(100, Math.max(8, budgetUsagePercent(b.spent_amount, b.limit_amount)))
      return {
        id: b.id,
        label: b.category_name.length > 9 ? `${b.category_name.slice(0, 9)}…` : b.category_name,
        fullLabel: b.category_name,
        spentPct: pct,
        overLimit: b.spent_amount > b.limit_amount,
        amount: b.spent_amount,
      }
    })
  }
  const income = store.report?.total_income ?? 0
  const expense = store.report?.total_expense ?? 0
  const maxVal = Math.max(income, expense, 1)
  return [
    {
      id: 'income',
      label: 'Ingresos',
      fullLabel: 'Ingresos del mes',
      spentPct: Math.max(12, Math.round((income / maxVal) * 100)),
      overLimit: false,
      amount: income,
    },
    {
      id: 'expense',
      label: 'Gastos',
      fullLabel: 'Gastos del mes',
      spentPct: Math.max(12, Math.round((expense / maxVal) * 100)),
      overLimit: expense > income,
      amount: expense,
    },
  ]
})

async function load() {
  loading.value = true
  errorMessage.value = ''
  try {
    await Promise.all([
      store.loadMonthlyReport(),
      store.loadHistoryReport(),
      store.loadTransactions(),
    ])
  } catch (error) {
    errorMessage.value = readableError(error)
  } finally {
    loading.value = false
  }
}

function exportMonthlyPdf() {
  if (!store.report) return
  const bytes = buildMonthlyReportPdf(
    store.report,
    store.history?.categories ?? [],
    activeUserName.value,
  )
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `cloudbudget-reporte-${store.selectedMonth}.pdf`
  link.click()
  URL.revokeObjectURL(url)
}

onMounted(load)
</script>

<template>
  <div class="space-y-7">
    <!-- Encabezado -->
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="text-xs font-semibold uppercase tracking-wider text-[#3629B7]">
          Resumen financiero · {{ store.selectedMonth }}
        </p>
        <h1 class="mt-1 text-2xl font-bold tracking-tight text-[#343434] sm:text-3xl">
          Dashboard mensual
        </h1>
        <p class="mt-1.5 text-sm text-[#6E6E80]">
          Totales y saldo calculados en tiempo real a partir de tus movimientos.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          class="btn-secondary"
          :disabled="!store.report"
          @click="exportMonthlyPdf"
        >
          Exportar PDF
        </button>
        <button class="btn-primary" type="button" :disabled="loading" @click="load">
          <svg
            class="h-4 w-4"
            :class="loading ? 'animate-spin' : ''"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
          >
            <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 0 0 4.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 0 1-15.357-2m15.357 2H15" />
          </svg>
          {{ loading ? 'Actualizando...' : 'Actualizar cifras' }}
        </button>
      </div>
    </div>

    <BudgetAlertsBanner :budgets="store.report?.budgets ?? []" />

    <p v-if="errorMessage" role="alert" class="rounded-[18px] border border-[#FFD6DF] bg-[#FFF0F3] p-4 text-sm font-medium text-[#FF4267]">
      {{ errorMessage }}
    </p>

    <!-- Sección Hero iBank: Tarjeta de Saldo + Accesos rápidos -->
    <section class="grid items-stretch gap-6 lg:grid-cols-[380px_1fr]">
      <BalanceCard
        class="min-w-0"
        :user-name="activeUserName"
        :user-id="store.activeUserId"
        :month="store.selectedMonth"
        :balance="store.report?.balance ?? 0"
        :total-income="store.report?.total_income ?? 0"
        :total-expense="store.report?.total_expense ?? 0"
      />

      <div class="card flex min-w-0 flex-col justify-between gap-4">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h2 class="text-base font-bold text-[#343434]">
              Accesos rápidos
            </h2>
            <p class="text-xs text-[#6E6E80]">
              Navegación directa a las operaciones principales de CloudBudget
            </p>
          </div>
          <span class="rounded-full bg-[#F2F1F9] px-3 py-1 text-xs font-semibold text-[#3629B7]">
            {{ store.transactions.length }} movimientos
          </span>
        </div>

        <div class="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <NuxtLink
            to="/transactions"
            class="card-interactive flex flex-col items-center justify-center gap-2.5 rounded-[20px] border border-[#F2F1F9] bg-[#F7F7FC] p-4 text-center"
          >
            <span class="grid h-12 w-12 place-items-center rounded-[16px] bg-[#3629B7] text-white shadow-[0_6px_16px_rgba(54,41,183,0.22)]">
              <svg class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M7 16V4m0 0-3 3m3-3 3 3M17 8v12m0 0-3-3m3 3 3-3" />
              </svg>
            </span>
            <span class="text-xs font-semibold text-[#343434]">Nuevo movimiento</span>
          </NuxtLink>

          <NuxtLink
            to="/budgets"
            class="card-interactive flex flex-col items-center justify-center gap-2.5 rounded-[20px] border border-[#F2F1F9] bg-[#F7F7FC] p-4 text-center"
          >
            <span class="grid h-12 w-12 place-items-center rounded-[16px] bg-[#FF4267] text-white shadow-[0_6px_16px_rgba(255,66,103,0.22)]">
              <svg class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v18M16.5 7.5a4.5 4.5 0 0 0-9 0c0 2.485 2 3.5 4.5 4.25S16.5 13.5 16.5 16a4.5 4.5 0 0 1-9 0" />
              </svg>
            </span>
            <span class="text-xs font-semibold text-[#343434]">Presupuestos</span>
          </NuxtLink>

          <NuxtLink
            to="/categories"
            class="card-interactive flex flex-col items-center justify-center gap-2.5 rounded-[20px] border border-[#F2F1F9] bg-[#F7F7FC] p-4 text-center"
          >
            <span class="grid h-12 w-12 place-items-center rounded-[16px] bg-[#0890FE] text-white shadow-[0_6px_16px_rgba(8,144,254,0.22)]">
              <svg class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M4 6a2 2 0 0 1 2-2h4.5a2 2 0 0 1 1.414.586l7.5 7.5a2 2 0 0 1 0 2.828l-4.5 4.5a2 2 0 0 1-2.828 0l-7.5-7.5A2 2 0 0 1 4 10.5V6Z" />
              </svg>
            </span>
            <span class="text-xs font-semibold text-[#343434]">Categorías</span>
          </NuxtLink>
        </div>
      </div>
    </section>

    <!-- Estado de carga inicial -->
    <section v-if="loading && !store.report" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Cargando resumen">
      <div v-for="i in 4" :key="i" class="card animate-pulse space-y-4">
        <div class="h-3 w-28 rounded bg-[#E8E6F6]" />
        <div class="h-7 w-32 rounded bg-[#E8E6F6]" />
      </div>
    </section>

    <!-- 4 Tarjetas KPI -->
    <SummaryCards
      v-else
      :total-income="store.report?.total_income ?? 0"
      :total-expense="store.report?.total_expense ?? 0"
      :balance="store.report?.balance ?? 0"
      :budgets-count="store.report?.budgets.length ?? 0"
    />

    <!-- Gráficas SVG accesibles (HU-05) -->
    <DashboardCharts
      :months="store.history?.months ?? []"
      :categories="store.history?.categories ?? []"
      :active-month="store.selectedMonth"
    />

    <!-- Presupuestos + Movimientos recientes estilo Transaction Report de Figma -->
    <div class="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
      <section class="card min-w-0 space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-lg font-bold text-[#343434]">
              Ejecución de presupuestos en {{ store.selectedMonth }}
            </h2>
            <p class="text-xs text-[#6E6E80]">
              Comparativa entre el tope mensual configurado y los gastos reales
            </p>
          </div>
          <NuxtLink to="/budgets" class="text-xs font-semibold text-[#3629B7] hover:underline">
            Configurar topes →
          </NuxtLink>
        </div>

        <!-- Mini gráfico de barras verticales estilo iBank Transaction Report -->
        <div class="rounded-[18px] border border-[#F2F1F9] bg-[#F7F7FC] p-4">
          <div class="mb-3 flex items-center justify-between text-xs font-medium text-[#6E6E80]">
            <span>Pulso visual del mes</span>
            <span class="flex items-center gap-3">
              <span class="inline-flex items-center gap-1">
                <span class="h-2 w-2 rounded-full bg-[#3629B7]" aria-hidden="true" /> En rango
              </span>
              <span class="inline-flex items-center gap-1">
                <span class="h-2 w-2 rounded-full bg-[#FF4267]" aria-hidden="true" /> Excedido
              </span>
            </span>
          </div>
          <div class="flex h-28 items-end justify-around gap-3 pt-2">
            <div
              v-for="bar in chartBars"
              :key="bar.id"
              class="flex flex-1 flex-col items-center gap-1.5"
              :title="`${bar.fullLabel}: ${formatCurrency(bar.amount)}`"
            >
              <div class="flex h-20 w-full max-w-[34px] items-end justify-center rounded-full bg-[#E8E6F6] p-1">
                <div
                  class="w-full rounded-full transition-all duration-300"
                  :class="bar.overLimit ? 'bg-[#FF4267]' : 'bg-gradient-to-t from-[#3629B7] to-[#52D5BA]'"
                  :style="{ height: `${bar.spentPct}%` }"
                />
              </div>
              <span class="max-w-full truncate text-[11px] font-medium text-[#6E6E80]">
                {{ bar.label }}
              </span>
            </div>
          </div>
        </div>

        <div v-if="!store.report?.budgets.length" class="rounded-[18px] bg-[#F7F7FC] p-5 text-sm text-[#6E6E80]">
          Todavía no hay presupuestos para este mes. Ve a la sección <NuxtLink to="/budgets" class="font-semibold text-[#3629B7] underline">Presupuestos</NuxtLink> para definir uno.
        </div>

        <div v-else class="space-y-3">
          <BudgetProgressRow
            v-for="b in store.report?.budgets ?? []"
            :key="b.id"
            :budget="b"
          />
        </div>
      </section>

      <!-- Lista de Movimientos recientes estilo iBank -->
      <section class="card flex min-w-0 flex-col justify-between gap-4">
        <div>
          <div class="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 class="text-lg font-bold text-[#343434]">
                Movimientos recientes
              </h2>
              <p class="text-xs text-[#6E6E80]">
                Últimos registros del usuario activo
              </p>
            </div>
            <NuxtLink to="/transactions" class="text-xs font-semibold text-[#3629B7] hover:underline">
              Ver todos →
            </NuxtLink>
          </div>

          <div v-if="recentTransactions.length === 0" class="rounded-[18px] bg-[#F7F7FC] p-5 text-sm text-[#6E6E80]">
            No hay movimientos registrados para este usuario.
          </div>

          <ul v-else class="divide-y divide-[#F2F1F9]">
            <li
              v-for="tx in recentTransactions"
              :key="tx.id"
              class="flex items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-1"
            >
              <div class="flex min-w-0 items-center gap-3">
                <span
                  class="grid h-10 w-10 shrink-0 place-items-center rounded-[12px]"
                  :class="tx.type === 'income' ? 'bg-[#3629B7] text-white' : 'bg-[#FF4267] text-white'"
                  aria-hidden="true"
                >
                  <svg v-if="tx.type === 'income'" class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M7 17 17 7m0 0H8m9 0v9" />
                  </svg>
                  <svg v-else class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M7 7l10 10m0 0V8m0 9H8" />
                  </svg>
                </span>
                <div class="min-w-0">
                  <p class="truncate text-sm font-semibold text-[#343434]">
                    {{ tx.description }}
                  </p>
                  <p class="truncate text-xs text-[#6E6E80]">
                    {{ tx.category_name }} · {{ tx.occurred_on }}
                  </p>
                </div>
              </div>
              <span
                class="amount-num shrink-0 text-sm font-bold"
                :class="tx.type === 'income' ? 'text-[#3629B7]' : 'text-[#FF4267]'"
              >
                {{ tx.type === 'income' ? '+' : '-' }}{{ formatCurrency(tx.amount) }}
              </span>
            </li>
          </ul>
        </div>
      </section>
    </div>
  </div>
</template>
