<script setup lang="ts">
definePageMeta({
  layout: 'auth',
})

const authStore = useAuthStore()

const email = ref('')
const password = ref('')
const showPassword = ref(false)
const touched = reactive({ email: false, password: false })
const errorBannerRef = ref<HTMLElement | null>(null)

const emailError = computed(() => {
  if (!touched.email) return ''
  const v = email.value.trim()
  if (!v) return 'Ingresa tu correo electrónico.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return 'Ingresa un correo electrónico válido.'
  return ''
})

const passwordError = computed(() => {
  if (!touched.password) return ''
  if (!password.value) return 'Ingresa tu contraseña.'
  if (password.value.length < 8) return 'La contraseña debe tener al menos 8 caracteres.'
  return ''
})

async function startDemo() {
  const ok = await authStore.loginDemo()
  if (ok) {
    await navigateTo('/')
    return
  }
  await nextTick()
  errorBannerRef.value?.focus()
}

async function submit() {
  touched.email = true
  touched.password = true
  if (emailError.value || passwordError.value) {
    await nextTick()
    errorBannerRef.value?.focus()
    return
  }

  const ok = await authStore.login(email.value.trim(), password.value)
  if (ok) {
    await navigateTo('/')
    return
  }
  await nextTick()
  errorBannerRef.value?.focus()
}
</script>

<template>
  <div class="space-y-6">
    <!-- Pestañas superiores tipo iBank -->
    <div class="grid grid-cols-2 rounded-[16px] bg-[#F2F1F9] p-1" role="tablist" aria-label="Modo de acceso">
      <NuxtLink
        to="/login"
        role="tab"
        aria-selected="true"
        class="rounded-[13px] bg-[#3629B7] py-2.5 text-center text-xs font-semibold text-white shadow-sm"
      >
        Iniciar sesión
      </NuxtLink>
      <NuxtLink
        to="/register"
        role="tab"
        aria-selected="false"
        class="rounded-[13px] py-2.5 text-center text-xs font-semibold text-[#6E6E80] transition hover:text-[#3629B7]"
      >
        Crear cuenta
      </NuxtLink>
    </div>

    <!-- Encabezado e ilustración circular Figma (Sign in) -->
    <div class="text-center">
      <div class="relative mx-auto mb-5 grid h-28 w-28 place-items-center" aria-hidden="true">
        <div class="h-24 w-24 rounded-full bg-[#F2F1F9]" />
        <span class="absolute -top-0.5 left-10 h-2.5 w-2.5 rounded-full bg-[#281C9D]" />
        <span class="absolute top-3 -right-1 h-4 w-4 rounded-full bg-[#FF4267]" />
        <span class="absolute top-11 -left-2 h-2 w-2 rounded-full bg-[#52D5BA]" />
        <span class="absolute bottom-2 left-2 h-3.5 w-3.5 rounded-full bg-[#FFAF2A]" />
        <span class="absolute right-2 bottom-4 h-2 w-2 rounded-full bg-[#0890FE]" />
        <span class="absolute grid h-14 w-14 place-items-center rounded-[18px] bg-[#5655B9] text-white shadow-[0_8px_20px_rgba(54,41,183,0.25)]">
          <svg class="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="5" y="11" width="14" height="10" rx="3" />
            <path stroke-linecap="round" d="M8 11V7a4 4 0 0 1 8 0v4" />
            <circle cx="12" cy="16" r="1.25" fill="currentColor" stroke="none" />
          </svg>
        </span>
      </div>

      <h1 class="text-2xl font-bold tracking-tight text-[#281C9D]">
        Bienvenido de vuelta
      </h1>
      <p class="mt-1 text-sm text-[#6E6E80]">
        Inicia sesión para consultar tus finanzas en la nube
      </p>
    </div>

    <!-- Resumen de error enfocable (WCAG) -->
    <div
      v-if="authStore.errorMessage"
      ref="errorBannerRef"
      role="alert"
      tabindex="-1"
      class="rounded-[16px] border border-[#FFD6DF] bg-[#FFF0F3] p-3.5 text-sm font-medium text-[#FF4267] outline-none"
    >
      {{ authStore.errorMessage }}
    </div>

    <form class="space-y-4" novalidate @submit.prevent="submit">
      <div>
        <label for="login-email" class="block text-xs font-semibold uppercase tracking-wide text-[#6E6E80]">
          Correo electrónico
        </label>
        <input
          id="login-email"
          v-model="email"
          type="email"
          autocomplete="email"
          required
          class="form-control mt-1.5"
          :class="emailError ? 'border-[#FF4267]' : ''"
          :aria-invalid="Boolean(emailError)"
          :aria-describedby="emailError ? 'login-email-error' : undefined"
          placeholder="usuario@cloudbudget.test"
          @blur="touched.email = true"
        >
        <p v-if="emailError" id="login-email-error" class="mt-1.5 text-xs font-medium text-[#FF4267]">
          {{ emailError }}
        </p>
      </div>

      <div>
        <label for="login-password" class="block text-xs font-semibold uppercase tracking-wide text-[#6E6E80]">
          Contraseña
        </label>
        <div class="relative mt-1.5">
          <input
            id="login-password"
            v-model="password"
            :type="showPassword ? 'text' : 'password'"
            autocomplete="current-password"
            required
            class="form-control pr-11"
            :class="passwordError ? 'border-[#FF4267]' : ''"
            :aria-invalid="Boolean(passwordError)"
            :aria-describedby="passwordError ? 'login-password-error' : undefined"
            placeholder="••••••••"
            @blur="touched.password = true"
          >
          <button
            type="button"
            class="absolute inset-y-0 right-1 my-auto grid h-11 w-11 place-items-center rounded-[10px] text-[#6E6E80] transition hover:bg-[#F2F1F9] hover:text-[#3629B7]"
            :aria-label="showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'"
            @click="showPassword = !showPassword"
          >
            <svg v-if="showPassword" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M3 3l18 18M10.58 10.58a2 2 0 1 0 2.83 2.83M9.88 5.09A9.77 9.77 0 0 1 12 4.8c5.2 0 9.27 3.7 10.5 7.2a10.6 10.6 0 0 1-3.11 4.44M6.61 6.61A10.7 10.7 0 0 0 1.5 12c1.23 3.5 5.3 7.2 10.5 7.2 1.65 0 3.2-.37 4.58-1.02" />
            </svg>
            <svg v-else class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M1.5 12C2.73 8.5 6.8 4.8 12 4.8S21.27 8.5 22.5 12c-1.23 3.5-5.3 7.2-10.5 7.2S2.73 15.5 1.5 12Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </button>
        </div>
        <p v-if="passwordError" id="login-password-error" class="mt-1.5 text-xs font-medium text-[#FF4267]">
          {{ passwordError }}
        </p>
      </div>

      <button type="submit" class="btn-primary w-full py-3" :disabled="authStore.loading">
        <svg
          v-if="authStore.loading"
          class="h-4 w-4 animate-spin"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          aria-hidden="true"
        >
          <path stroke-linecap="round" d="M12 3a9 9 0 1 0 9 9" />
        </svg>
        {{ authStore.loading ? 'Iniciando sesión...' : 'Iniciar sesión' }}
      </button>
    </form>

    <!-- Acceso demo aislado sin credenciales fijas en el frontend -->
    <div class="rounded-[18px] border border-[#F2F1F9] bg-[#F7F7FC] p-4">
      <p class="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E80]">
        Explorar con datos de ejemplo
      </p>
      <p class="mt-1 text-xs text-[#6E6E80]">
        Inicia sesión en una cuenta demo aislada sin necesidad de registrarte.
      </p>
      <button
        type="button"
        class="mt-3 min-h-[44px] w-full rounded-[12px] border border-[#D8D8E6] bg-white px-3 py-2 text-xs font-semibold text-[#3629B7] transition hover:border-[#3629B7] hover:bg-[#F2F1F9]"
        :disabled="authStore.loading"
        @click="startDemo"
      >
        Probar demo
      </button>
    </div>

    <p class="text-center text-xs text-[#6E6E80]">
      ¿No tienes cuenta todavía?
      <NuxtLink to="/register" class="font-semibold text-[#3629B7] hover:underline">
        Crear cuenta gratis
      </NuxtLink>
    </p>
  </div>
</template>
