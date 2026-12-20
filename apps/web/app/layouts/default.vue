<script setup lang="ts">
const route = useRoute()
const store = useBudgetStore()
const authStore = useAuthStore()

const navigation = [
  { to: '/', title: 'Dashboard', key: 'home' },
  { to: '/transactions', title: 'Movimientos', key: 'transactions' },
  { to: '/categories', title: 'Categorías', key: 'categories' },
  { to: '/budgets', title: 'Presupuestos', key: 'budgets' },
  { to: '/goals', title: 'Metas', key: 'goals' },
  { to: '/recurring', title: 'Recurrentes', key: 'recurring' },
] as const

const isDark = ref(false)

onMounted(() => {
  isDark.value = document.documentElement.classList.contains('dark')
})

function toggleTheme() {
  isDark.value = !isDark.value
  document.documentElement.classList.toggle('dark', isDark.value)
  localStorage.setItem('cloudbudget_theme', isDark.value ? 'dark' : 'light')
}

const activeUserName = computed(() =>
  authStore.user?.full_name ?? 'Usuario CloudBudget',
)

const activeUserEmail = computed(() =>
  authStore.user?.email ?? '',
)

const userInitials = computed(() => {
  const parts = activeUserName.value.trim().split(/\s+/)
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'CB'
})

async function onMonthChange() {
  await store.refreshAll()
  if (route.path === '/' || route.path === '/budgets') {
    try {
      await Promise.all([
        store.loadMonthlyReport(),
        route.path === '/' ? store.loadHistoryReport() : Promise.resolve(),
      ])
    } catch {
      // Mantiene compatibilidad si el reporte mensual aún no está disponible
    }
  }
}
</script>

<template>
  <div class="min-h-screen bg-[#F7F7FC] text-[#343434] lg:flex">
    <!-- Sidebar Desktop estilo iBank -->
    <aside class="hidden bg-gradient-to-b from-[#3629B7] to-[#281C9D] p-6 text-white lg:flex lg:min-h-screen lg:w-72 lg:shrink-0 lg:flex-col">
      <div>
        <NuxtLink to="/" class="mb-8 flex items-center gap-3.5 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
          <span class="grid h-11 w-11 place-items-center rounded-[14px] bg-white/15 text-white ring-1 ring-white/25 backdrop-blur-xs">
            <svg class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M3 7.5A2.5 2.5 0 0 1 5.5 5h12A2.5 2.5 0 0 1 20 7.5v1.5H5.5A2.5 2.5 0 0 0 3 11.5v-4Z" />
              <path stroke-linecap="round" stroke-linejoin="round" d="M3 9.5A2.5 2.5 0 0 1 5.5 7H19a2 2 0 0 1 2 2v8.5A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5v-8Z" />
              <circle cx="16.5" cy="13.5" r="1.25" fill="currentColor" stroke="none" />
            </svg>
          </span>
          <span>
            <strong class="block text-xl font-bold tracking-tight text-white">
              CloudBudget
            </strong>
            <small class="text-xs font-normal text-white/75">
              Finanzas personales · Nube
            </small>
          </span>
        </NuxtLink>

        <!-- Tarjeta del usuario autenticado -->
        <div class="mb-7 rounded-[20px] border border-white/15 bg-white/10 p-4 backdrop-blur-xs">
          <div class="flex items-center gap-3">
            <span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-xs font-bold text-[#3629B7] shadow-sm">
              {{ userInitials }}
            </span>
            <div class="min-w-0">
              <p class="truncate text-sm font-semibold text-white">
                {{ activeUserName }}
              </p>
              <p class="truncate text-[11px] text-white/75">
                {{ activeUserEmail }}
              </p>
            </div>
          </div>

          <button
            type="button"
            class="mt-3.5 flex w-full items-center justify-center gap-2 rounded-[12px] border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
            @click="authStore.logout()"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />
            </svg>
            Cerrar sesión
          </button>
        </div>

        <nav class="flex flex-col gap-1.5" aria-label="Navegación principal">
          <NuxtLink
            v-for="item in navigation"
            :key="item.to"
            :to="item.to"
            class="flex items-center gap-3 rounded-[16px] px-4 py-3 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            :class="route.path === item.to
              ? 'bg-white text-[#3629B7] shadow-[0_8px_24px_rgba(0,0,0,0.16)]'
              : 'text-white/80 hover:bg-white/12 hover:text-white'"
          >
            <svg v-if="item.key === 'home'" class="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1v-9.5Z" />
            </svg>
            <svg v-else-if="item.key === 'transactions'" class="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M7 16V4m0 0-3 3m3-3 3 3M17 8v12m0 0-3-3m3 3 3-3" />
            </svg>
            <svg v-else-if="item.key === 'categories'" class="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M4 6a2 2 0 0 1 2-2h4.5a2 2 0 0 1 1.414.586l7.5 7.5a2 2 0 0 1 0 2.828l-4.5 4.5a2 2 0 0 1-2.828 0l-7.5-7.5A2 2 0 0 1 4 10.5V6Z" />
              <circle cx="8.5" cy="8.5" r="1.25" fill="currentColor" stroke="none" />
            </svg>
            <svg v-else-if="item.key === 'goals'" class="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <circle cx="12" cy="12" r="4" />
            </svg>
            <svg v-else-if="item.key === 'recurring'" class="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v6h6M20 20v-6h-6M5.5 14A7 7 0 0 0 18 17l2-3M18.5 10A7 7 0 0 0 6 7L4 10" />
            </svg>
            <svg v-else class="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v18M16.5 7.5a4.5 4.5 0 0 0-9 0c0 2.485 2 3.5 4.5 4.25S16.5 13.5 16.5 16a4.5 4.5 0 0 1-9 0" />
            </svg>
            <span>{{ item.title }}</span>
          </NuxtLink>
        </nav>
      </div>
    </aside>

    <!-- Contenido principal -->
    <main class="min-w-0 flex-1 pb-24 lg:pb-8">
      <!-- Top Header estilo iBank -->
      <header class="sticky top-0 z-20 border-b border-[#F2F1F9] bg-white/95 px-4 py-3.5 backdrop-blur-md sm:px-6 lg:px-8">
        <div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <span class="grid h-10 w-10 place-items-center rounded-full bg-[#3629B7] text-xs font-bold text-white lg:hidden">
              {{ userInitials }}
            </span>
            <div>
              <p class="text-xs font-semibold text-[#3629B7]">
                Hola, {{ activeUserName }}
              </p>
              <p class="text-xs text-[#6E6E80] sm:text-sm">
                Control financiero mensual de tus ingresos, gastos y presupuestos
              </p>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2.5">
            <label class="inline-flex min-h-[44px] items-center gap-2 rounded-[14px] bg-[#F2F1F9] px-3 py-1.5 text-xs font-semibold text-[#3629B7] sm:min-h-[38px]">
              <span class="hidden sm:inline">Mes activo:</span>
              <input
                id="active-month"
                v-model="store.selectedMonth"
                name="active-month"
                type="month"
                class="bg-transparent font-semibold text-[#281C9D] outline-none"
                @change="onMonthChange"
              >
            </label>

            <span class="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#ECFBF7] px-3 py-1.5 text-xs font-semibold text-[#0A7A63]">
              <span class="h-2 w-2 rounded-full bg-[#52D5BA]" aria-hidden="true" />
              En línea
            </span>

            <button
              type="button"
              class="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[#D8D8E6] bg-white px-3 py-1.5 text-xs font-semibold text-[#343434] transition hover:bg-[#F2F1F9] sm:min-h-[38px]"
              :aria-pressed="isDark"
              :aria-label="isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
              @click="toggleTheme"
            >
              {{ isDark ? 'Modo claro' : 'Modo oscuro' }}
            </button>

            <button
              type="button"
              class="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] bg-[#FFF0F3] px-3.5 py-1.5 text-xs font-semibold text-[#B81940] transition hover:bg-[#FFE0E7] lg:hidden"
              @click="authStore.logout()"
            >
              Salir
            </button>
          </div>
        </div>
      </header>

      <div class="mx-auto max-w-6xl p-4 sm:p-6 md:p-8">
        <slot />
      </div>
    </main>

    <!-- Tab Bar móvil fija inspirada en Home / Tab Bar de Figma -->
    <nav
      class="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-[#F2F1F9] bg-white px-2 py-2.5 shadow-[0_-5px_30px_rgba(54,41,183,0.08)] lg:hidden"
      aria-label="Navegación inferior móvil"
    >
      <NuxtLink
        v-for="item in navigation"
        :key="item.to"
        :to="item.to"
        :aria-label="item.title"
        class="flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition"
        :class="route.path === item.to ? 'bg-[#3629B7] text-white shadow-sm' : 'text-[#6E6E80] hover:text-[#3629B7]'"
      >
        <svg v-if="item.key === 'home'" class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1v-9.5Z" />
        </svg>
        <svg v-else-if="item.key === 'transactions'" class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M7 16V4m0 0-3 3m3-3 3 3M17 8v12m0 0-3-3m3 3 3-3" />
        </svg>
        <svg v-else-if="item.key === 'categories'" class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M4 6a2 2 0 0 1 2-2h4.5a2 2 0 0 1 1.414.586l7.5 7.5a2 2 0 0 1 0 2.828l-4.5 4.5a2 2 0 0 1-2.828 0l-7.5-7.5A2 2 0 0 1 4 10.5V6Z" />
          <circle cx="8.5" cy="8.5" r="1.25" fill="currentColor" stroke="none" />
        </svg>
        <svg v-else-if="item.key === 'goals'" class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="4" />
        </svg>
        <svg v-else-if="item.key === 'recurring'" class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v6h6M20 20v-6h-6M5.5 14A7 7 0 0 0 18 17l2-3M18.5 10A7 7 0 0 0 6 7L4 10" />
        </svg>
        <svg v-else class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v18M16.5 7.5a4.5 4.5 0 0 0-9 0c0 2.485 2 3.5 4.5 4.25S16.5 13.5 16.5 16a4.5 4.5 0 0 1-9 0" />
        </svg>
        <span :class="route.path === item.to ? 'inline' : 'hidden sm:inline'">{{ item.title }}</span>
      </NuxtLink>
    </nav>

    <ConfirmDialog />
  </div>
</template>
