<script setup lang="ts">
import type { CategoryType, RecurringFrequency } from '@cloudbudget/shared'

const store = useBudgetStore()
const api = useCloudBudgetApi()
const { confirmAction } = useConfirmDialog()

const form = reactive<{
  type: CategoryType
  category_id: string
  amount: string
  description: string
  frequency: RecurringFrequency
  day_of_period: string
}>({
  type: 'expense',
  category_id: '',
  amount: '',
  description: '',
  frequency: 'monthly',
  day_of_period: '1',
})

const saving = ref(false)
const generating = ref(false)
const notice = ref('')
const errorMessage = ref('')

const filteredCategories = computed(() =>
  store.categories.filter((c) => c.type === form.type),
)

watch(() => form.type, () => {
  form.category_id = ''
})

onMounted(async () => {
  try {
    await Promise.all([store.loadCategories(), store.loadRecurring()])
  } catch (error) {
    errorMessage.value = readableError(error)
  }
})

async function create() {
  saving.value = true
  notice.value = ''
  errorMessage.value = ''
  try {
    await api.createRecurring({
      category_id: Number(form.category_id),
      type: form.type,
      amount: Number(form.amount),
      description: form.description.trim(),
      frequency: form.frequency,
      day_of_period: Number(form.day_of_period),
    })
    form.amount = ''
    form.description = ''
    notice.value = 'Plantilla recurrente guardada.'
    await store.loadRecurring()
  } catch (error) {
    errorMessage.value = readableError(error)
  } finally {
    saving.value = false
  }
}

async function generate() {
  generating.value = true
  notice.value = ''
  errorMessage.value = ''
  try {
    const res = await api.generateRecurring(store.selectedMonth)
    notice.value = `Periodo ${res.period}: ${res.generated} creados, ${res.skipped} omitidos (ya existían).`
    await store.loadTransactions()
  } catch (error) {
    errorMessage.value = readableError(error)
  } finally {
    generating.value = false
  }
}

async function remove(id: number) {
  const confirmed = await confirmAction({
    title: 'Eliminar plantilla',
    message: '¿Eliminar esta plantilla recurrente? Los movimientos ya generados se conservarán.',
    confirmLabel: 'Eliminar',
  })
  if (!confirmed) return
  notice.value = ''
  errorMessage.value = ''
  try {
    await api.deleteRecurring(id)
    notice.value = 'Plantilla eliminada.'
    await store.loadRecurring()
  } catch (error) {
    errorMessage.value = readableError(error)
  }
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="text-xs font-semibold uppercase tracking-wider text-[#3629B7]">
          Automatización · {{ store.selectedMonth }}
        </p>
        <h1 class="mt-1 text-2xl font-bold tracking-tight text-[#343434] sm:text-3xl">
          Movimientos recurrentes
        </h1>
        <p class="mt-1.5 text-sm text-[#6E6E80]">
          Plantillas mensuales o semanales con generación idempotente sin duplicados.
        </p>
      </div>
      <button type="button" class="btn-primary" :disabled="generating || store.recurring.length === 0" @click="generate">
        {{ generating ? 'Generando...' : `Generar pendientes de ${store.selectedMonth}` }}
      </button>
    </div>

    <p v-if="errorMessage" role="alert" class="rounded-[18px] border border-[#FFD6DF] bg-[#FFF0F3] p-4 text-sm font-medium text-[#A61C3B]">
      {{ errorMessage }}
    </p>
    <p v-if="notice" role="status" class="rounded-[18px] border border-[#C6F4E9] bg-[#ECFBF7] p-4 text-sm font-medium text-[#0F8F74]">
      {{ notice }}
    </p>

    <section class="card space-y-4">
      <h2 class="text-lg font-bold text-[#343434]">
        Nueva plantilla
      </h2>
      <form class="grid gap-4 md:grid-cols-2 lg:grid-cols-6 md:items-end" @submit.prevent="create">
        <label class="block text-xs font-semibold uppercase tracking-wide text-[#6E6E80]">
          Tipo
          <select v-model="form.type" class="form-control mt-2">
            <option value="expense">Gasto</option>
            <option value="income">Ingreso</option>
          </select>
        </label>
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
          Importe
          <input v-model="form.amount" type="number" step="0.01" min="0.01" class="form-control amount-num mt-2" required placeholder="599.00">
        </label>
        <label class="block text-xs font-semibold uppercase tracking-wide text-[#6E6E80]">
          Frecuencia
          <select v-model="form.frequency" class="form-control mt-2">
            <option value="monthly">Mensual</option>
            <option value="weekly">Semanal</option>
          </select>
        </label>
        <label class="block text-xs font-semibold uppercase tracking-wide text-[#6E6E80]">
          Día (1 a 31)
          <input v-model="form.day_of_period" type="number" min="1" max="31" class="form-control amount-num mt-2" required>
        </label>
        <label class="block text-xs font-semibold uppercase tracking-wide text-[#6E6E80] md:col-span-2 lg:col-span-5">
          Descripción
          <input v-model="form.description" class="form-control mt-2" required minlength="2" maxlength="200" placeholder="Ej. Renta departamento">
        </label>
        <button class="btn-primary" type="submit" :disabled="saving || filteredCategories.length === 0">
          {{ saving ? 'Guardando...' : 'Agregar' }}
        </button>
      </form>
    </section>

    <section class="card overflow-hidden p-0">
      <div class="border-b border-[#F2F1F9] p-6">
        <h2 class="text-lg font-bold text-[#343434]">
          Plantillas configuradas ({{ store.recurring.length }})
        </h2>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full">
          <thead class="table-head">
            <tr>
              <th class="table-cell">Descripción</th>
              <th class="table-cell">Categoría</th>
              <th class="table-cell">Frecuencia</th>
              <th class="table-cell text-right">Importe</th>
              <th class="table-cell text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in store.recurring" :key="item.id" class="border-t border-[#F2F1F9]">
              <td class="table-cell font-semibold text-[#343434]">{{ item.description }}</td>
              <td class="table-cell text-[#6E6E80]">{{ item.category_name }}</td>
              <td class="table-cell text-[#6E6E80]">
                {{ item.frequency === 'monthly' ? `Mensual (día ${item.day_of_period})` : `Semanal (día ${item.day_of_period})` }}
              </td>
              <td class="table-cell amount-num text-right font-bold" :class="item.type === 'income' ? 'text-[#3629B7]' : 'text-[#FF4267]'">
                {{ item.type === 'income' ? '+' : '-' }}{{ formatCurrency(item.amount) }}
              </td>
              <td class="table-cell text-right">
                <button
                  type="button"
                  class="min-h-[44px] rounded-[12px] bg-[#FFF0F3] px-3.5 py-2 text-xs font-semibold text-[#B81940] transition hover:bg-[#FFE0E7] sm:min-h-[36px]"
                  @click="remove(item.id)"
                >
                  Eliminar
                </button>
              </td>
            </tr>
          </tbody>
        </table>
        <p v-if="store.recurring.length === 0" class="p-6 text-sm text-[#6E6E80]">
          No hay plantillas recurrentes registradas.
        </p>
      </div>
    </section>
  </div>
</template>
