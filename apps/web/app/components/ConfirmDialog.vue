<script setup lang="ts">
const { state, respond } = useConfirmDialog()
const cancelButtonRef = ref<HTMLButtonElement | null>(null)

watch(
  () => state.open,
  (isOpen) => {
    if (isOpen) {
      nextTick(() => cancelButtonRef.value?.focus())
    }
  },
)

function onKeydown(event: KeyboardEvent) {
  if (!state.open) return
  if (event.key === 'Escape') {
    event.preventDefault()
    respond(false)
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="state.open"
      class="confirm-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#0f1021]/60 p-4 backdrop-blur-xs"
      @click.self="respond(false)"
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-message"
        class="card w-full max-w-md space-y-5 p-6"
      >
        <div class="space-y-2">
          <h2 id="confirm-dialog-title" class="text-lg font-bold text-[#343434]">
            {{ state.title }}
          </h2>
          <p id="confirm-dialog-message" class="text-sm leading-relaxed text-[#6E6E80]">
            {{ state.message }}
          </p>
        </div>

        <div class="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            ref="cancelButtonRef"
            type="button"
            class="btn-secondary min-h-[44px] w-full sm:w-auto"
            @click="respond(false)"
          >
            {{ state.cancelLabel }}
          </button>
          <button
            type="button"
            class="confirm-danger-btn inline-flex min-h-[44px] w-full items-center justify-center rounded-[15px] bg-[#C21843] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#9F1239] sm:w-auto"
            @click="respond(true)"
          >
            {{ state.confirmLabel }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
