<script setup lang="ts">
import type { CategoryBreakdownItem, MonthlyHistoryPoint } from '@cloudbudget/shared'

interface Props {
  months: MonthlyHistoryPoint[]
  categories: CategoryBreakdownItem[]
  activeMonth: string
}

const props = defineProps<Props>()

const chartW = 540
const chartH = 220
const padL = 52
const padR = 16
const padT = 18
const padB = 34
const plotW = chartW - padL - padR
const plotH = chartH - padT - padB

const maxSeriesValue = computed(() => {
  const vals = props.months.flatMap((m) => [m.total_income, m.total_expense])
  return Math.max(...vals, 100)
})

const yTicks = computed(() => {
  const max = maxSeriesValue.value
  return [0, 0.5, 1].map((ratio) => ({
    ratio,
    value: Math.round(max * ratio),
    y: padT + plotH - ratio * plotH,
  }))
})

const barGroups = computed(() => {
  const count = Math.max(props.months.length, 1)
  const groupW = plotW / count
  const barW = Math.min(20, Math.max(10, groupW * 0.28))
  return props.months.map((m, idx) => {
    const cx = padL + idx * groupW + groupW / 2
    const incH = Math.max(2, (m.total_income / maxSeriesValue.value) * plotH)
    const expH = Math.max(2, (m.total_expense / maxSeriesValue.value) * plotH)
    return {
      month: m.month,
      shortMonth: m.month.slice(2),
      income: m.total_income,
      expense: m.total_expense,
      balance: m.balance,
      cx,
      barW,
      incX: cx - barW - 2,
      incY: padT + plotH - incH,
      incH,
      expX: cx + 2,
      expY: padT + plotH - expH,
      expH,
    }
  })
})

const totalExpense = computed(() =>
  props.categories.reduce((acc, c) => acc + c.total, 0),
)

const palette = ['#5648D8', '#F24C6F', '#1B96FF', '#F5A524', '#2EC4A7', '#9F7AEA']

const donutSlices = computed(() => {
  const total = totalExpense.value
  if (total <= 0) return []
  const radius = 58
  const circumference = 2 * Math.PI * radius
  let offset = 0
  return props.categories.map((cat, idx) => {
    const fraction = cat.total / total
    const dash = fraction * circumference
    const slice = {
      ...cat,
      percent: Math.round(fraction * 100),
      color: palette[idx % palette.length]!,
      dashArray: `${dash} ${circumference - dash}`,
      dashOffset: -offset,
    }
    offset += dash
    return slice
  })
})
</script>

<template>
  <section class="grid gap-6 lg:grid-cols-[1.4fr_1fr]" aria-label="Gráficas financieras">
    <!-- Gráfica 1: Barras ingresos vs gastos últimos 6 meses -->
    <div class="card min-w-0 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-lg font-bold text-[#343434]">
            Ingresos vs gastos (6 meses)
          </h2>
          <p class="text-xs text-[#6E6E80]">
            Comparativo mensual histórico en MXN
          </p>
        </div>
        <div class="flex items-center gap-3 text-xs font-medium text-[#6E6E80]">
          <span class="inline-flex items-center gap-1.5">
            <span class="h-2.5 w-2.5 rounded-full" style="background-color: var(--cb-chart-income)" aria-hidden="true" /> Ingresos
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="h-2.5 w-2.5 rounded-full" style="background-color: var(--cb-chart-expense)" aria-hidden="true" /> Gastos
          </span>
        </div>
      </div>

      <div v-if="months.length === 0" class="rounded-[16px] bg-[#F7F7FC] p-5 text-sm text-[#6E6E80]">
        Sin histórico disponible todavía.
      </div>

      <div v-else class="w-full overflow-x-auto">
        <svg
          :viewBox="`0 0 ${chartW} ${chartH}`"
          class="h-auto w-full min-w-[290px]"
          role="img"
          :aria-label="`Gráfica de barras de ingresos contra gastos de los últimos ${months.length} meses hasta ${activeMonth}`"
        >
          <title>Ingresos vs gastos en los últimos 6 meses</title>
          <g v-for="tick in yTicks" :key="tick.ratio">
            <line
              :x1="padL"
              :y1="tick.y"
              :x2="chartW - padR"
              :y2="tick.y"
              stroke="currentColor"
              stroke-opacity="0.12"
              stroke-dasharray="3 3"
            />
            <text
              :x="padL - 8"
              :y="tick.y + 4"
              text-anchor="end"
              fill="currentColor"
              font-size="10"
              opacity="0.68"
            >
              {{ tick.value >= 1000 ? `${Math.round(tick.value / 1000)}k` : tick.value }}
            </text>
          </g>

          <g v-for="group in barGroups" :key="group.month">
            <rect
              :x="group.incX"
              :y="group.incY"
              :width="group.barW"
              :height="group.incH"
              rx="4"
              fill="var(--cb-chart-income)"
            >
              <title>{{ group.month }} ingresos: {{ formatCurrency(group.income) }}</title>
            </rect>
            <rect
              :x="group.expX"
              :y="group.expY"
              :width="group.barW"
              :height="group.expH"
              rx="4"
              fill="var(--cb-chart-expense)"
            >
              <title>{{ group.month }} gastos: {{ formatCurrency(group.expense) }}</title>
            </rect>
            <text
              :x="group.cx"
              :y="chartH - 12"
              text-anchor="middle"
              fill="currentColor"
              font-size="10"
              opacity="0.78"
            >
              {{ group.shortMonth }}
            </text>
          </g>
        </svg>
      </div>

      <details class="rounded-[14px] border border-[#F2F1F9] bg-[#F7F7FC] px-3.5 py-2 text-xs">
        <summary class="cursor-pointer font-semibold text-[#3629B7]">
          Ver tabla accesible del histórico
        </summary>
        <div class="mt-2 overflow-x-auto">
          <table class="w-full text-left">
            <thead>
              <tr class="border-b border-[#E0E0E0] text-[#6E6E80]">
                <th class="py-1.5 pr-3">Mes</th>
                <th class="py-1.5 pr-3 text-right">Ingresos</th>
                <th class="py-1.5 pr-3 text-right">Gastos</th>
                <th class="py-1.5 text-right">Balance</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="m in months" :key="m.month" class="border-b border-[#F2F1F9] last:border-0">
                <td class="py-1.5 pr-3 font-mono">{{ m.month }}</td>
                <td class="amount-num py-1.5 pr-3 text-right">{{ formatCurrency(m.total_income) }}</td>
                <td class="amount-num py-1.5 pr-3 text-right">{{ formatCurrency(m.total_expense) }}</td>
                <td class="amount-num py-1.5 text-right font-semibold">{{ formatCurrency(m.balance) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>
    </div>

    <!-- Gráfica 2: Dona de gastos por categoría -->
    <div class="card min-w-0 space-y-4">
      <div>
        <h2 class="text-lg font-bold text-[#343434]">
          Gastos por categoría
        </h2>
        <p class="text-xs text-[#6E6E80]">
          Distribución del mes {{ activeMonth }}
        </p>
      </div>

      <div v-if="donutSlices.length === 0" class="rounded-[16px] bg-[#F7F7FC] p-5 text-sm text-[#6E6E80]">
        Sin gastos registrados en {{ activeMonth }}.
      </div>

      <div v-else class="flex flex-col items-center gap-4 sm:flex-row lg:flex-col xl:flex-row">
        <svg
          viewBox="0 0 160 160"
          class="h-40 w-40 shrink-0"
          role="img"
          :aria-label="`Gráfica de dona con ${donutSlices.length} categorías de gasto en ${activeMonth}, total ${formatCurrency(totalExpense)}`"
        >
          <title>Distribución de gastos por categoría en {{ activeMonth }}</title>
          <circle cx="80" cy="80" r="58" fill="none" stroke="currentColor" stroke-opacity="0.1" stroke-width="22" />
          <g transform="rotate(-90 80 80)">
            <circle
              v-for="slice in donutSlices"
              :key="slice.category_id"
              cx="80"
              cy="80"
              r="58"
              fill="none"
              :stroke="slice.color"
              stroke-width="22"
              :stroke-dasharray="slice.dashArray"
              :stroke-dashoffset="slice.dashOffset"
            >
              <title>{{ slice.category_name }}: {{ formatCurrency(slice.total) }} ({{ slice.percent }}%)</title>
            </circle>
          </g>
          <text x="80" y="76" text-anchor="middle" fill="currentColor" font-size="10" opacity="0.65">
            Total gasto
          </text>
          <text x="80" y="94" text-anchor="middle" fill="currentColor" font-size="12" font-weight="700">
            {{ formatCurrency(totalExpense) }}
          </text>
        </svg>

        <ul class="w-full space-y-2 text-xs">
          <li v-for="slice in donutSlices" :key="slice.category_id" class="flex items-center justify-between gap-2">
            <span class="flex min-w-0 items-center gap-2">
              <span class="h-2.5 w-2.5 shrink-0 rounded-full" :style="{ backgroundColor: slice.color }" aria-hidden="true" />
              <span class="truncate font-medium text-[#343434]">{{ slice.category_name }}</span>
            </span>
            <span class="amount-num shrink-0 font-semibold text-[#6E6E80]">
              {{ slice.percent }}% · {{ formatCurrency(slice.total) }}
            </span>
          </li>
        </ul>
      </div>

      <details class="rounded-[14px] border border-[#F2F1F9] bg-[#F7F7FC] px-3.5 py-2 text-xs">
        <summary class="cursor-pointer font-semibold text-[#3629B7]">
          Ver tabla accesible por categoría
        </summary>
        <div class="mt-2 overflow-x-auto">
          <table class="w-full text-left">
            <thead>
              <tr class="border-b border-[#E0E0E0] text-[#6E6E80]">
                <th class="py-1.5 pr-3">Categoría</th>
                <th class="py-1.5 pr-3 text-right">Monto</th>
                <th class="py-1.5 text-right">%</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="slice in donutSlices" :key="slice.category_id" class="border-b border-[#F2F1F9] last:border-0">
                <td class="py-1.5 pr-3">{{ slice.category_name }}</td>
                <td class="amount-num py-1.5 pr-3 text-right">{{ formatCurrency(slice.total) }}</td>
                <td class="amount-num py-1.5 text-right">{{ slice.percent }}%</td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>
    </div>
  </section>
</template>
