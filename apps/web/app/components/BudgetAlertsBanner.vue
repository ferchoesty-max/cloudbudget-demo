<script setup lang="ts">
import { getBudgetStatus, type BudgetItem } from '@cloudbudget/shared'

interface Props {
  budgets: BudgetItem[]
}

const props = defineProps<Props>()

const exceeded = computed(() =>
  props.budgets.filter((b) => getBudgetStatus(b.spent_amount, b.limit_amount) === 'exceeded'),
)

const warnings = computed(() =>
  props.budgets.filter((b) => getBudgetStatus(b.spent_amount, b.limit_amount) === 'warning'),
)
</script>

<template>
  <div v-if="exceeded.length > 0 || warnings.length > 0" class="space-y-2.5" role="status" aria-live="polite">
    <div
      v-if="exceeded.length > 0"
      class="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border border-[#FFD6DF] bg-[#FFF0F3] px-4 py-3 text-sm text-[#A61C3B]"
    >
      <p class="font-semibold">
        Alerta: {{ exceeded.length }} {{ exceeded.length === 1 ? 'presupuesto excedido' : 'presupuestos excedidos' }} (100% o más):
        <span class="font-normal">{{ exceeded.map((b) => b.category_name).join(', ') }}</span>
      </p>
      <NuxtLink to="/budgets" class="text-xs font-bold underline">
        Revisar
      </NuxtLink>
    </div>

    <div
      v-if="warnings.length > 0"
      class="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border border-[#FDE2B0] bg-[#FFF8EB] px-4 py-3 text-sm text-[#8F5300]"
    >
      <p class="font-semibold">
        Advertencia: {{ warnings.length }} {{ warnings.length === 1 ? 'presupuesto' : 'presupuestos' }} cerca del límite (80% o más):
        <span class="font-normal">{{ warnings.map((b) => b.category_name).join(', ') }}</span>
      </p>
      <NuxtLink to="/budgets" class="text-xs font-bold underline">
        Revisar
      </NuxtLink>
    </div>
  </div>
</template>
