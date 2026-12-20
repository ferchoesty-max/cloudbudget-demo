<script setup lang="ts">
definePageMeta({
  layout: 'auth',
})

const authStore = useAuthStore()

const fullName = ref('')
const email = ref('')
const password = ref('')
const confirmPassword = ref('')
const acceptTerms = ref(true)
const showPassword = ref(false)
const touched = reactive({
  fullName: false,
  email: false,
  password: false,
  confirmPassword: false,
})
const errorBannerRef = ref<HTMLElement | null>(null)

const fullNameError = computed(() => {
  if (!touched.fullName) return ''
  if (fullName.value.trim().length < 2) return 'Ingresa tu nombre completo (mínimo 2 caracteres).'
  return ''
})

const emailError = computed(() => {
  if (!touched.email) return ''
  const v = email.value.trim()
  if (!v) return 'Ingresa un correo electrónico.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return 'Ingresa un correo electrónico válido.'
  return ''
})

const passwordError = computed(() => {
  if (!touched.password) return ''
  if (password.value.length < 8) return 'La contraseña debe tener al menos 8 caracteres.'
  return ''
})

const confirmError = computed(() => {
  if (!touched.confirmPassword) return ''
  if (confirmPassword.value !== password.value) return 'Las contraseñas no coinciden.'
  return ''
})

const passwordStrength = computed(() => {
  const val = password.value
  if (!val) return { label: '', barClass: 'w-0 bg-transparent', textClass: 'text-[#6E6E80]' }
  let score = 0
  if (val.length >= 8) score += 1
  if (val.length >= 10) score += 1
  if (/[A-Z]/.test(val) && /\d/.test(val)) score += 1
  if (/[^A-Za-z0-9]/.test(val)) score += 1

  if (score <= 1) return { label: 'Débil', barClass: 'w-1/3 bg-[#FF4267]', textClass: 'text-[#FF4267]' }
  if (score <= 2) return { label: 'Media', barClass: 'w-2/3 bg-[#FFAF2A]', textClass: 'text-[#B96B00]' }
  return { label: 'Fuerte', barClass: 'w-full bg-[#52D5BA]', textClass: 'text-[#0F8F74]' }
})

async function submit() {
  touched.fullName = true
  touched.email = true
  touched.password = true
  touched.confirmPassword = true

  if (fullNameError.value || emailError.value || passwordError.value || confirmError.value || !acceptTerms.value) {
    if (!acceptTerms.value) {
      authStore.errorMessage = 'Acepta los términos de uso para crear tu cuenta.'
    }
    await nextTick()
    errorBannerRef.value?.focus()
    return
  }

  const ok = await authStore.register(fullName.value.trim(), email.value.trim(), password.value)
  if (ok) {
    await navigateTo('/')
    return
  }
  await nextTick()
  errorBannerRef.value?.focus()
}
</script>

<template>
  <div class="space-y-5">
    <div class="grid grid-cols-2 rounded-[16px] bg-[#F2F1F9] p-1" role="tablist" aria-label="Modo de acceso">
      <NuxtLink
        to="/login"
        role="tab"
        aria-selected="false"
        class="rounded-[13px] py-2.5 text-center text-xs font-semibold text-[#6E6E80] transition hover:text-[#3629B7]"
      >
        Iniciar sesión
      </NuxtLink>
      <NuxtLink
        to="/register"
        role="tab"
        aria-selected="true"
        class="rounded-[13px] bg-[#3629B7] py-2.5 text-center text-xs font-semibold text-white shadow-sm"
      >
        Crear cuenta
      </NuxtLink>
    </div>

    <!-- Ilustración Figma Sign up -->
    <div class="text-center">
      <div class="relative mx-auto mb-4 grid h-24 w-24 place-items-center" aria-hidden="true">
        <div class="h-20 w-20 rounded-full bg-[#F2F1F9]" />
        <span class="absolute top-0 left-9 h-2.5 w-2.5 rounded-full bg-[#281C9D]" />
        <span class="absolute top-2 -right-1 h-4 w-4 rounded-full bg-[#FF4267]" />
        <span class="absolute top-9 -left-2 h-2 w-2 rounded-full bg-[#52D5BA]" />
        <span class="absolute bottom-1 left-1 h-3.5 w-3.5 rounded-full bg-[#FFAF2A]" />
        <span class="absolute right-1 bottom-3 h-2 w-2 rounded-full bg-[#0890FE]" />
        <span class="absolute grid h-12 w-12 place-items-center rounded-[16px] bg-[#3629B7] text-white shadow-[0_8px_20px_rgba(54,41,183,0.25)]">
          <svg class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="10" cy="8" r="3.5" />
            <path stroke-linecap="round" d="M3.5 19a6.5 6.5 0 0 1 13 0M19 8v6M16 11h6" />
          </svg>
        </span>
      </div>

      <h1 class="text-2xl font-bold tracking-tight text-[#281C9D]">
        Crea tu cuenta
      </h1>
      <p class="mt-1 text-sm text-[#6E6E80]">
        Empieza con tus categorías listas automáticamente
      </p>
    </div>

    <div
      v-if="authStore.errorMessage"
      ref="errorBannerRef"
      role="alert"
      tabindex="-1"
      class="rounded-[16px] border border-[#FFD6DF] bg-[#FFF0F3] p-3.5 text-sm font-medium text-[#FF4267] outline-none"
    >
      {{ authStore.errorMessage }}
    </div>

    <form class="space-y-3.5" novalidate @submit.prevent="submit">
      <div>
        <label for="reg-name" class="block text-xs font-semibold uppercase tracking-wide text-[#6E6E80]">
          Nombre completo
        </label>
        <input
          id="reg-name"
          v-model="fullName"
          type="text"
          autocomplete="name"
          required
          class="form-control mt-1.5"
          :class="fullNameError ? 'border-[#FF4267]' : ''"
          :aria-invalid="Boolean(fullNameError)"
          :aria-describedby="fullNameError ? 'reg-name-error' : undefined"
          placeholder="Ej. Puga Integrante"
          @blur="touched.fullName = true"
        >
        <p v-if="fullNameError" id="reg-name-error" class="mt-1 text-xs font-medium text-[#FF4267]">
          {{ fullNameError }}
        </p>
      </div>

      <div>
        <label for="reg-email" class="block text-xs font-semibold uppercase tracking-wide text-[#6E6E80]">
          Correo electrónico
        </label>
        <input
          id="reg-email"
          v-model="email"
          type="email"
          autocomplete="email"
          required
          class="form-control mt-1.5"
          :class="emailError ? 'border-[#FF4267]' : ''"
          :aria-invalid="Boolean(emailError)"
          :aria-describedby="emailError ? 'reg-email-error' : undefined"
          placeholder="correo@ejemplo.com"
          @blur="touched.email = true"
        >
        <p v-if="emailError" id="reg-email-error" class="mt-1 text-xs font-medium text-[#FF4267]">
          {{ emailError }}
        </p>
      </div>

      <div>
        <label for="reg-password" class="block text-xs font-semibold uppercase tracking-wide text-[#6E6E80]">
          Contraseña
        </label>
        <div class="relative mt-1.5">
          <input
            id="reg-password"
            v-model="password"
            :type="showPassword ? 'text' : 'password'"
            autocomplete="new-password"
            required
            class="form-control pr-11"
            :class="passwordError ? 'border-[#FF4267]' : ''"
            :aria-invalid="Boolean(passwordError)"
            :aria-describedby="passwordError ? 'reg-password-error' : undefined"
            placeholder="Mínimo 8 caracteres"
            @blur="touched.password = true"
          >
          <button
            type="button"
            class="absolute inset-y-0 right-1.5 my-auto grid h-9 w-9 place-items-center rounded-[10px] text-[#6E6E80] transition hover:bg-[#F2F1F9] hover:text-[#3629B7]"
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

        <div v-if="password" class="mt-2 flex items-center gap-2">
          <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-[#F2F1F9]">
            <div class="h-full rounded-full transition-all duration-200" :class="passwordStrength.barClass" />
          </div>
          <span class="text-[11px] font-semibold" :class="passwordStrength.textClass">
            {{ passwordStrength.label }}
          </span>
        </div>

        <p v-if="passwordError" id="reg-password-error" class="mt-1 text-xs font-medium text-[#FF4267]">
          {{ passwordError }}
        </p>
      </div>

      <div>
        <label for="reg-confirm" class="block text-xs font-semibold uppercase tracking-wide text-[#6E6E80]">
          Confirmar contraseña
        </label>
        <input
          id="reg-confirm"
          v-model="confirmPassword"
          :type="showPassword ? 'text' : 'password'"
          autocomplete="new-password"
          required
          class="form-control mt-1.5"
          :class="confirmError ? 'border-[#FF4267]' : ''"
          :aria-invalid="Boolean(confirmError)"
          :aria-describedby="confirmError ? 'reg-confirm-error' : undefined"
          placeholder="Repite tu contraseña"
          @blur="touched.confirmPassword = true"
        >
        <p v-if="confirmError" id="reg-confirm-error" class="mt-1 text-xs font-medium text-[#FF4267]">
          {{ confirmError }}
        </p>
      </div>

      <label class="flex items-start gap-2.5 pt-1 text-xs text-[#6E6E80]">
        <input
          v-model="acceptTerms"
          type="checkbox"
          class="mt-0.5 h-4 w-4 rounded border-[#CACACA] accent-[#3629B7]"
        >
        <span>
          Acepto los términos de uso y privacidad de CloudBudget.
        </span>
      </label>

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
        {{ authStore.loading ? 'Creando cuenta...' : 'Crear cuenta' }}
      </button>
    </form>

    <p class="text-center text-xs text-[#6E6E80]">
      ¿Ya tienes cuenta?
      <NuxtLink to="/login" class="font-semibold text-[#3629B7] hover:underline">
        Inicia sesión
      </NuxtLink>
    </p>
  </div>
</template>
