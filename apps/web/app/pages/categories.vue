<script setup lang="ts">
import type { CategoryType } from '@cloudbudget/shared'

const store = useBudgetStore()
const api = useCloudBudgetApi()
const { confirmAction } = useConfirmDialog()

const form = reactive<{ name: string; type: CategoryType }>({
  name: '',
  type: 'expense',
})
const saving = ref(false)
const notice = ref('')
const errorMessage = ref('')

onMounted(() => {
  store.loadCategories()
})

async function save() {
  saving.value = true
  notice.value = ''
  errorMessage.value = ''
  try {
    await api.createCategory({
      name: form.name,
      type: form.type,
    })
    form.name = ''
    notice.value = 'Categoría creada correctamente.'
    await store.loadCategories()
  } catch (error) {
    errorMessage.value = readableError(error)
  } finally {
    saving.value = false
  }
}

async function remove(id: number, name: string) {
  const confirmed = await confirmAction({
    title: 'Eliminar categoría',
    message: `¿Eliminar la categoría "${name}"? Solo se permite si no tiene movimientos asociados.`,
    confirmLabel: 'Eliminar',
  })
  if (!confirmed) return
  notice.value = ''
  errorMessage.value = ''
  try {
    await api.deleteCategory(id)
    notice.value = 'Categoría eliminada.'
    await store.loadCategories()
  } catch (error) {
    errorMessage.value = readableError(error)
  }
}
</script>

<template>
  <div class="space-y-6">
    <div>
      <p class="text-xs font-semibold uppercase tracking-wider text-[#3629B7]">
        Organización
      </p>
      <h1 class="mt-1 text-2xl font-bold tracking-tight text-[#343434] sm:text-3xl">
        Categorías personalizadas
      </h1>
      <p class="mt-1.5 text-sm text-[#6E6E80]">
        Clasifica tus fuentes de ingreso y tus rubros de gasto mensual.
      </p>
    </div>

    <p v-if="errorMessage" role="alert" class="rounded-[18px] border border-[#FFD6DF] bg-[#FFF0F3] p-4 text-sm font-medium text-[#FF4267]">
      {{ errorMessage }}
    </p>
    <p v-if="notice" role="status" class="rounded-[18px] border border-[#C6F4E9] bg-[#ECFBF7] p-4 text-sm font-medium text-[#0F8F74]">
      {{ notice }}
    </p>

    <section class="card space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 class="text-lg font-bold text-[#343434]">
          Nueva categoría
        </h2>
        <div class="inline-flex rounded-[15px] bg-[#F2F1F9] p-1" role="group" aria-label="Tipo de categoría">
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

      <form class="grid gap-4 md:grid-cols-[1fr_auto] md:items-end" @submit.prevent="save">
        <label class="block text-xs font-semibold uppercase tracking-wide text-[#6E6E80]">
          Nombre de la categoría
          <input
            v-model="form.name"
            class="form-control mt-2"
            required
            minlength="2"
            maxlength="80"
            placeholder="Ej. Comida, Renta, Beca..."
          >
        </label>
        <button class="btn-primary" type="submit" :disabled="saving">
          {{ saving ? 'Guardando...' : 'Agregar categoría' }}
        </button>
      </form>
    </section>

    <section class="card overflow-hidden p-0">
      <div class="flex items-center justify-between border-b border-[#F2F1F9] p-6">
        <h2 class="text-lg font-bold text-[#343434]">
          Categorías del usuario ({{ store.categories.length }})
        </h2>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full">
          <thead class="table-head">
            <tr>
              <th class="table-cell">ID</th>
              <th class="table-cell">Nombre</th>
              <th class="table-cell">Tipo</th>
              <th class="table-cell text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="cat in store.categories" :key="cat.id" class="border-t border-[#F2F1F9] transition hover:bg-[#F7F7FC]/70">
              <td class="table-cell font-mono text-xs text-[#6E6E80]">#{{ cat.id }}</td>
              <td class="table-cell">
                <div class="flex items-center gap-3">
                  <span
                    class="grid h-8 w-8 shrink-0 place-items-center rounded-[10px]"
                    :class="cat.type === 'income' ? 'bg-[#ECFBF7] text-[#0F8F74]' : 'bg-[#FFF2EB] text-[#FB6B18]'"
                    aria-hidden="true"
                  >
                    <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M4 6a2 2 0 0 1 2-2h4.5a2 2 0 0 1 1.414.586l7.5 7.5a2 2 0 0 1 0 2.828l-4.5 4.5a2 2 0 0 1-2.828 0l-7.5-7.5A2 2 0 0 1 4 10.5V6Z" />
                    </svg>
                  </span>
                  <span class="font-semibold text-[#343434]">{{ cat.name }}</span>
                </div>
              </td>
              <td class="table-cell">
                <span
                  class="rounded-full px-3 py-1 text-xs font-semibold"
                  :class="cat.type === 'income' ? 'bg-[#ECFBF7] text-[#0F8F74]' : 'bg-[#FFF0F3] text-[#FF4267]'"
                >
                  {{ cat.type === 'income' ? 'Ingreso' : 'Gasto' }}
                </span>
              </td>
              <td class="table-cell text-right">
                <button
                  type="button"
                  class="min-h-[44px] rounded-[12px] bg-[#FFF0F3] px-3.5 py-2 text-xs font-semibold text-[#B81940] transition hover:bg-[#FFE0E7] sm:min-h-[36px]"
                  @click="remove(cat.id, cat.name)"
                >
                  Eliminar
                </button>
              </td>
            </tr>
          </tbody>
        </table>
        <p v-if="store.categories.length === 0" class="p-6 text-sm text-[#6E6E80]">
          Aún no hay categorías registradas para este usuario.
        </p>
      </div>
    </section>
  </div>
</template>
