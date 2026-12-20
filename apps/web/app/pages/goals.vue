<script setup lang="ts">
const store = useBudgetStore()
const api = useCloudBudgetApi()
const { confirmAction } = useConfirmDialog()

const form = reactive({
  name: '',
  target_amount: '',
  saved_amount: '',
  target_date: '',
})
const contributions = reactive<Record<number, string>>({})
const saving = ref(false)
const notice = ref('')
const errorMessage = ref('')

onMounted(() => {
  store.loadGoals().catch((err) => {
    errorMessage.value = readableError(err)
  })
})

function progress(saved: number, target: number): number {
  if (!target || target <= 0) return 0
  return Math.min(100, Math.round((saved / target) * 100))
}

async function create() {
  saving.value = true
  notice.value = ''
  errorMessage.value = ''
  try {
    await api.createGoal({
      name: form.name.trim(),
      target_amount: Number(form.target_amount),
      saved_amount: form.saved_amount ? Number(form.saved_amount) : 0,
      target_date: form.target_date || null,
    })
    form.name = ''
    form.target_amount = ''
    form.saved_amount = ''
    form.target_date = ''
    notice.value = 'Meta de ahorro creada.'
    await store.loadGoals()
  } catch (error) {
    errorMessage.value = readableError(error)
  } finally {
    saving.value = false
  }
}

async function contribute(goalId: number) {
  const raw = contributions[goalId]
  const amount = Number(raw)
  if (!Number.isFinite(amount) || amount <= 0) {
    errorMessage.value = 'Ingresa una aportación mayor a 0.'
    return
  }
  notice.value = ''
  errorMessage.value = ''
  try {
    await api.contributeGoal(goalId, amount)
    contributions[goalId] = ''
    notice.value = 'Aportación registrada.'
    await store.loadGoals()
  } catch (error) {
    errorMessage.value = readableError(error)
  }
}

async function remove(goalId: number, name: string) {
  const confirmed = await confirmAction({
    title: 'Eliminar meta',
    message: `¿Eliminar la meta "${name}"?`,
    confirmLabel: 'Eliminar',
  })
  if (!confirmed) return
  notice.value = ''
  errorMessage.value = ''
  try {
    await api.deleteGoal(goalId)
    notice.value = 'Meta eliminada.'
    await store.loadGoals()
  } catch (error) {
    errorMessage.value = readableError(error)
  }
}
</script>

<template>
  <div class="space-y-6">
    <div>
      <p class="text-xs font-semibold uppercase tracking-wider text-[#3629B7]">
        Ahorro planificado
      </p>
      <h1 class="mt-1 text-2xl font-bold tracking-tight text-[#343434] sm:text-3xl">
        Metas de ahorro
      </h1>
      <p class="mt-1.5 text-sm text-[#6E6E80]">
        Define objetivos con monto meta, fecha opcional y registra tus aportaciones.
      </p>
    </div>

    <p v-if="errorMessage" role="alert" class="rounded-[18px] border border-[#FFD6DF] bg-[#FFF0F3] p-4 text-sm font-medium text-[#A61C3B]">
      {{ errorMessage }}
    </p>
    <p v-if="notice" role="status" class="rounded-[18px] border border-[#C6F4E9] bg-[#ECFBF7] p-4 text-sm font-medium text-[#0F8F74]">
      {{ notice }}
    </p>

    <section class="card space-y-4">
      <h2 class="text-lg font-bold text-[#343434]">
        Nueva meta
      </h2>
      <form class="grid gap-4 md:grid-cols-2 lg:grid-cols-5 md:items-end" @submit.prevent="create">
        <label class="block text-xs font-semibold uppercase tracking-wide text-[#6E6E80]">
          Nombre
          <input v-model="form.name" class="form-control mt-2" required minlength="2" maxlength="100" placeholder="Ej. Fondo de emergencia">
        </label>
        <label class="block text-xs font-semibold uppercase tracking-wide text-[#6E6E80]">
          Objetivo (MXN)
          <input v-model="form.target_amount" type="number" step="0.01" min="1" class="form-control amount-num mt-2" required placeholder="15000.00">
        </label>
        <label class="block text-xs font-semibold uppercase tracking-wide text-[#6E6E80]">
          Ahorro inicial
          <input v-model="form.saved_amount" type="number" step="0.01" min="0" class="form-control amount-num mt-2" placeholder="0.00">
        </label>
        <label class="block text-xs font-semibold uppercase tracking-wide text-[#6E6E80]">
          Fecha límite
          <input v-model="form.target_date" type="date" class="form-control mt-2">
        </label>
        <button class="btn-primary" type="submit" :disabled="saving">
          {{ saving ? 'Guardando...' : 'Crear meta' }}
        </button>
      </form>
    </section>

    <section class="space-y-3">
      <p v-if="store.goals.length === 0" class="card text-sm text-[#6E6E80]">
        Aún no tienes metas registradas. Crea tu primera meta arriba.
      </p>

      <article v-for="goal in store.goals" :key="goal.id" class="card space-y-3">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <h3 class="text-base font-bold text-[#343434]">{{ goal.name }}</h3>
              <span class="rounded-full bg-[#F2F1F9] px-2.5 py-0.5 text-xs font-semibold text-[#3629B7]">
                {{ progress(goal.saved_amount, goal.target_amount) }}%
              </span>
            </div>
            <p class="amount-num mt-1 text-xs text-[#6E6E80]">
              Ahorrado: <strong class="text-[#343434]">{{ formatCurrency(goal.saved_amount) }}</strong>
              de {{ formatCurrency(goal.target_amount) }}
              <span v-if="goal.target_date"> · Fecha límite: {{ goal.target_date }}</span>
            </p>
          </div>
          <button
            type="button"
            class="min-h-[44px] rounded-[12px] bg-[#FFF0F3] px-3.5 py-2 text-xs font-semibold text-[#B81940] transition hover:bg-[#FFE0E7] sm:min-h-[36px]"
            @click="remove(goal.id, goal.name)"
          >
            Eliminar
          </button>
        </div>

        <div class="h-2.5 overflow-hidden rounded-full bg-[#E8E6F6]" role="progressbar" :aria-valuenow="progress(goal.saved_amount, goal.target_amount)" aria-valuemin="0" aria-valuemax="100">
          <div
            class="h-full rounded-full transition-all duration-300"
            :class="progress(goal.saved_amount, goal.target_amount) >= 100 ? 'bg-[#52D5BA]' : 'bg-[#3629B7]'"
            :style="{ width: `${progress(goal.saved_amount, goal.target_amount)}%` }"
          />
        </div>

        <form class="flex flex-wrap items-center gap-2 pt-1" @submit.prevent="contribute(goal.id)">
          <input
            v-model="contributions[goal.id]"
            type="number"
            step="0.01"
            min="0.01"
            class="form-control amount-num max-w-[180px]"
            :aria-label="`Aportación para ${goal.name}`"
            placeholder="Monto a aportar"
          >
          <button type="submit" class="btn-secondary text-xs">
            + Aportar
          </button>
        </form>
      </article>
    </section>
  </div>
</template>
