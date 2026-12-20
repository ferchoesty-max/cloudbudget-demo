<script setup lang="ts">
import { budgetUsagePercent, getBudgetStatus, type BudgetItem } from '@cloudbudget/shared'

interface Props {
  budget: BudgetItem
  showActions?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  showActions: false,
})

const emit = defineEmits<{
  edit: [categoryId: number, currentLimit: number]
  delete: [budgetId: number, categoryName: string]
}>()

const percent = computed(() =>
  budgetUsagePercent(props.budget.spent_amount, props.budget.limit_amount),
)

const status = computed(() =>
  getBudgetStatus(props.budget.spent_amount, props.budget.limit_amount),
)

const statusStyle = computed(() => {
  if (status.value === 'exceeded') {
    return {
      bar: 'bg-[#FF4267]',
      badge: 'bg-[#FFF0F3] text-[#B81940]',
      iconBg: 'bg-[#FFF0F3] text-[#B81940]',
      label: 'Excedido',
    }
  }
  if (status.value === 'warning') {
    return {
      bar: 'bg-[#FFAF2A]',
      badge: 'bg-[#FFF8EB] text-[#854D00]',
      iconBg: 'bg-[#FFF8EB] text-[#854D00]',
      label: 'Cerca del tope',
    }
  }
  return {
    bar: 'bg-[#52D5BA]',
    badge: 'bg-[#ECFBF7] text-[#0A7A63]',
    iconBg: 'bg-[#F2F1F9] text-[#3629B7]',
    label: 'En rango',
  }
})
</script>

<template>
  <div class="rounded-[18px] border border-[#F2F1F9] bg-[#F7F7FC]/65 p-4 transition hover:bg-white hover:shadow-[0_4px_20px_rgba(54,41,183,0.06)]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-3">
        <span
          class="grid h-10 w-10 shrink-0 place-items-center rounded-[12px]"
          :class="statusStyle.iconBg"
          aria-hidden="true"
        >
          <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v18M16.5 7.5a4.5 4.5 0 0 0-9 0c0 2.485 2 3.5 4.5 4.25S16.5 13.5 16.5 16a4.5 4.5 0 0 1-9 0" />
          </svg>
        </span>
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-sm font-semibold text-[#343434]">{{ budget.category_name }}</span>
            <span class="rounded-full px-2.5 py-0.5 text-[11px] font-semibold" :class="statusStyle.badge">
              {{ statusStyle.label }} ({{ percent }}%)
            </span>
          </div>
          <p class="amount-num mt-0.5 text-xs text-[#6E6E80]">
            Gastado: <strong class="text-[#343434]">{{ formatCurrency(budget.spent_amount) }}</strong>
            de {{ formatCurrency(budget.limit_amount) }}
            · Restante:
            <strong :class="budget.remaining_amount >= 0 ? 'text-[#0F8F74]' : 'text-[#FF4267]'">
              {{ formatCurrency(budget.remaining_amount) }}
            </strong>
          </p>
        </div>
      </div>

      <div v-if="showActions" class="flex items-center gap-2">
        <button
          type="button"
          class="min-h-[44px] rounded-[12px] bg-[#F2F1F9] px-3.5 py-2 text-xs font-semibold text-[#3629B7] transition hover:bg-[#E5E2F8] sm:min-h-[36px]"
          @click="emit('edit', budget.category_id, budget.limit_amount)"
        >
          Ajustar
        </button>
        <button
          type="button"
          class="min-h-[44px] rounded-[12px] bg-[#FFF0F3] px-3.5 py-2 text-xs font-semibold text-[#B81940] transition hover:bg-[#FFE0E7] sm:min-h-[36px]"
          @click="emit('delete', budget.id, budget.category_name)"
        >
          Eliminar
        </button>
      </div>
    </div>

    <div class="mt-3 h-2.5 overflow-hidden rounded-full bg-[#E8E6F6]">
      <div
        class="h-full rounded-full transition-all duration-300"
        :class="statusStyle.bar"
        :style="{ width: `${percent}%` }"
      />
    </div>
  </div>
</template>
