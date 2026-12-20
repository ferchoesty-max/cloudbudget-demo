<script setup lang="ts">
interface Props {
  totalIncome: number
  totalExpense: number
  balance: number
  budgetsCount: number
}

const props = defineProps<Props>()

const cards = computed(() => [
  {
    key: 'income',
    label: 'Ingresos del mes',
    value: formatCurrency(props.totalIncome),
    tone: 'text-[#0A7A63]',
    badgeBg: 'bg-[#ECFBF7] text-[#0A7A63]',
  },
  {
    key: 'expense',
    label: 'Gastos del mes',
    value: formatCurrency(props.totalExpense),
    tone: 'text-[#B81940]',
    badgeBg: 'bg-[#FFF0F3] text-[#B81940]',
  },
  {
    key: 'balance',
    label: 'Saldo disponible',
    value: formatCurrency(props.balance),
    tone: props.balance >= 0 ? 'text-[#281C9D]' : 'text-[#B81940]',
    badgeBg: props.balance >= 0 ? 'bg-[#F2F1F9] text-[#3629B7]' : 'bg-[#FFF0F3] text-[#B81940]',
  },
  {
    key: 'budgets',
    label: 'Presupuestos activos',
    value: String(props.budgetsCount),
    tone: 'text-[#0064BD]',
    badgeBg: 'bg-[#EDF7FF] text-[#0064BD]',
  },
] as const)
</script>

<template>
  <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
    <div v-for="card in cards" :key="card.label" class="card card-interactive">
      <div class="flex items-center justify-between gap-3">
        <span class="text-xs font-semibold uppercase tracking-wider text-[#6E6E80]">
          {{ card.label }}
        </span>
        <span
          class="grid h-11 w-11 shrink-0 place-items-center rounded-[14px]"
          :class="card.badgeBg"
          aria-hidden="true"
        >
          <svg v-if="card.key === 'income'" class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M7 17 17 7m0 0H8m9 0v9" />
          </svg>
          <svg v-else-if="card.key === 'expense'" class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M7 7l10 10m0 0V8m0 9H8" />
          </svg>
          <svg v-else-if="card.key === 'balance'" class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M3 7.5A2.5 2.5 0 0 1 5.5 5h12A2.5 2.5 0 0 1 20 7.5v1.5H5.5A2.5 2.5 0 0 0 3 11.5v-4Z" />
            <path stroke-linecap="round" stroke-linejoin="round" d="M3 9.5A2.5 2.5 0 0 1 5.5 7H19a2 2 0 0 1 2 2v8.5A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5v-8Z" />
          </svg>
          <svg v-else class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="8" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        </span>
      </div>
      <p class="amount-num mt-4 text-2xl font-bold tracking-tight" :class="card.tone">
        {{ card.value }}
      </p>
    </div>
  </div>
</template>
